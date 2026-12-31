import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'pg';
import { spawn } from 'child_process';
import * as path from 'path';
import tenantContract from '../../../prisma/tenant/contract.json';

interface PrismaCommandResult {
  stdout: string;
  stderr: string;
}

@Injectable()
export class SchoolProvisionerService {
  private readonly logger = new Logger(SchoolProvisionerService.name);

  constructor(private readonly config: ConfigService) {}

  private assertSafeIdentifier(name: string): void {
    if (!/^[a-z0-9_]+$/.test(name)) {
      throw new Error(`Unsafe database identifier: ${name}`);
    }
  }

  async provisionDatabase(dbName: string): Promise<void> {
    this.assertSafeIdentifier(dbName);

    const adminClient = new Client({
      connectionString: this.config.getOrThrow<string>('POSTGRES_ADMIN_URL'),
    });

    let databaseCreated = false;

    await adminClient.connect();

    try {
      const result = await adminClient.query(
        'SELECT 1 FROM pg_database WHERE datname = $1',
        [dbName],
      );

      if (result.rowCount === 0) {
        await adminClient.query(`CREATE DATABASE "${dbName}"`);
        databaseCreated = true;

        this.logger.log(`Database "${dbName}" created.`);
      } else {
        this.logger.log(
          `Database "${dbName}" already exists. Checking migration status.`,
        );
      }
    } finally {
      await adminClient.end();
    }

    const tenantUrl = this.buildTenantUrl(dbName);

    if (databaseCreated) {
      await this.initializeNewDatabase(dbName, tenantUrl);
      return;
    }

    await this.verifyExistingDatabase(dbName, tenantUrl);
  }

  async verifyDatabaseExists(dbName: string): Promise<void> {
    this.assertSafeIdentifier(dbName);

    const adminClient = new Client({
      connectionString: this.config.getOrThrow<string>('POSTGRES_ADMIN_URL'),
    });

    await adminClient.connect();

    try {
      const result = await adminClient.query(
        'SELECT 1 FROM pg_database WHERE datname = $1',
        [dbName],
      );

      if (result.rowCount === 0) {
        throw new NotFoundException(
          `Tenant database "${dbName}" does not exist. Reactivation is blocked to protect school data.`,
        );
      }
    } finally {
      await adminClient.end();
    }

    const tenantUrl = this.buildTenantUrl(dbName);

    await this.verifyExistingDatabase(dbName, tenantUrl);

    this.logger.log(
      `Existing tenant database "${dbName}" verified for reactivation.`,
    );
  }

  private buildTenantUrl(dbName: string): string {
    const host = this.config.getOrThrow<string>('POSTGRES_HOST');
    const port = this.config.getOrThrow<string>('POSTGRES_PORT');
    const user = this.config.getOrThrow<string>('POSTGRES_USER');
    const password = this.config.getOrThrow<string>('POSTGRES_PASSWORD');

    return new URL(
      `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${dbName}`,
    ).toString();
  }

  private getPrismaCliPath(): string {
    return path.join(
      process.cwd(),
      'node_modules',
      'prisma',
      'dist',
      'prisma.js',
    );
  }

  private getPrismaConfigPath(): string {
    return path.join(process.cwd(), 'prisma.tenant.config.ts');
  }

  private async runPrismaCommand(
    args: string[],
    tenantUrl: string,
  ): Promise<PrismaCommandResult> {
    const result = await new Promise<PrismaCommandResult>((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [this.getPrismaCliPath(), ...args],
        {
          cwd: process.cwd(),
          env: {
            ...process.env,
            TENANT_DATABASE_URL: tenantUrl,
          },
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      );

      let stdout = '';
      let stderr = '';

      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');

      child.stdout.on('data', (chunk: string) => {
        stdout += chunk;
      });

      child.stderr.on('data', (chunk: string) => {
        stderr += chunk;
      });

      child.once('error', (error) => {
        reject(new Error(`Could not start Prisma CLI: ${error.message}`));
      });

      child.once('close', (code, signal) => {
        if (code === 0) {
          resolve({ stdout, stderr });
          return;
        }

        reject(
          new Error(
            [
              `Prisma command failed.`,
              `Exit code: ${code}.`,
              `Signal: ${signal}.`,
              stdout,
              stderr,
            ]
              .filter(Boolean)
              .join('\n'),
          ),
        );
      });
    });

    return result;
  }

  private async getLatestMigrationTarget(tenantUrl: string): Promise<string> {
    const result = await this.runPrismaCommand(
      ['migration', 'list', '--config', this.getPrismaConfigPath()],
      tenantUrl,
    );

    const output = `${result.stdout}\n${result.stderr}`.replace(
      // eslint-disable-next-line no-control-regex
      /\u001b\[[0-9;]*m/g,
      '',
    );

    const expectedHash = (
      tenantContract as unknown as {
        storage: { storageHash: string };
      }
    ).storage.storageHash;

    const migrationRows = [
      ...output.matchAll(
        /\bapp\s+\S+\s+([a-f0-9]{64})(?:\s+([a-f0-9]{64}))?\s+\d+\b/gi,
      ),
    ];

    const migrationTargets = migrationRows.map((match) => match[2] ?? match[1]);

    const currentTarget = migrationTargets.find(
      (target) => target.toLowerCase() === expectedHash.toLowerCase(),
    );

    if (!currentTarget) {
      throw new Error(
        [
          'Could not verify the current tenant migration target.',
          `Expected contract hash: ${expectedHash}`,
          `Migration targets found: ${migrationTargets.join(', ') || 'none'}`,
          output,
        ].join('\n'),
      );
    }

    return currentTarget;
  }

  private async initializeNewDatabase(
    dbName: string,
    tenantUrl: string,
  ): Promise<void> {
    this.logger.log(`Initializing new tenant database "${dbName}".`);

    const target = await this.getLatestMigrationTarget(tenantUrl);

    await this.runPrismaCommand(
      [
        'db',
        'migrate',
        '--to',
        target,
        '--config',
        this.getPrismaConfigPath(),
        '--no-advance-ref',
      ],
      tenantUrl,
    );

    this.logger.log(`Tenant migrations successfully applied to "${dbName}".`);
  }

  private async verifyExistingDatabase(
    dbName: string,
    tenantUrl: string,
  ): Promise<void> {
    this.logger.log(`Checking existing tenant database "${dbName}".`);

    const result = await this.runPrismaCommand(
      ['migration', 'status', '--config', this.getPrismaConfigPath()],
      tenantUrl,
    );

    const output = `${result.stdout}\n${result.stderr}`.replace(
      // eslint-disable-next-line no-control-regex
      /\u001b\[[0-9;]*m/g,
      '',
    );

    const expectedHash = (
      tenantContract as unknown as {
        storage: { storageHash: string };
      }
    ).storage.storageHash;

    const signatureMatch = output.match(/\b([a-f0-9]{7})\s+@contract\s+@db\b/i);

    const hasMatchingSignature =
      signatureMatch?.[1] === expectedHash.slice(0, 7);

    const latestMigrationTarget =
      await this.getLatestMigrationTarget(tenantUrl);

    const hasExpectedMigrationTarget = latestMigrationTarget === expectedHash;

    const isUpToDate = output.includes('✔ Up to date');

    if (!hasMatchingSignature || !hasExpectedMigrationTarget || !isUpToDate) {
      throw new Error(
        [
          `Existing tenant database "${dbName}" was not modified.`,
          `Its migration status is not safe for automatic provisioning.`,
          `Expected contract hash: ${expectedHash}`,
          `Reported contract signature: ${signatureMatch?.[1] ?? 'missing'}`,
          `Latest migration target: ${latestMigrationTarget}`,
          'The database may be unsigned, have a different contract, or have pending migrations.',
          'Manual inspection and migration adoption are required.',
          output,
        ].join('\n'),
      );
    }

    this.logger.log(
      `Tenant database "${dbName}" has the expected contract and is up to date.`,
    );
  }
}
