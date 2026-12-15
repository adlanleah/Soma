import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { PostgresClient } from '@prisma/orm-postgres/runtime';
import type { Contract } from '../../prisma/tenant/contract';
import contractJson from '../../prisma/tenant/contract.json';

import { createPrismaRuntime } from '../prisma-runtime/prisma-runtime';

export interface TenantContext {
  dbName: string;
}

@Injectable()
export class TenantConnectionService implements OnModuleDestroy {
  private readonly logger = new Logger(TenantConnectionService.name);

  private readonly clients = new Map<
    string,
    Promise<PostgresClient<Contract>>
  >();

  constructor(private readonly config: ConfigService) {}

  async getClient(ctx: TenantContext): Promise<PostgresClient<Contract>> {
    const dbName = ctx.dbName.trim();

    if (!/^[a-z0-9_]+$/.test(dbName)) {
      throw new Error('Invalid tenant database name');
    }

    const existingClient = this.clients.get(dbName);

    if (existingClient) {
      return existingClient;
    }

    const host = this.config.getOrThrow<string>('POSTGRES_HOST');
    const port = this.config.getOrThrow<string>('POSTGRES_PORT');
    const user = this.config.getOrThrow<string>('POSTGRES_USER');
    const password = this.config.getOrThrow<string>('POSTGRES_PASSWORD');

    const connectionUrl = new URL(
      `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${dbName}`,
    ).toString();

    const clientPromise = createPrismaRuntime<Contract>(
      contractJson,
      connectionUrl,
    );

    this.clients.set(dbName, clientPromise);

    try {
      const client = await clientPromise;

      this.logger.log(`Tenant connection established: ${dbName}`);

      return client;
    } catch (error) {
      this.clients.delete(dbName);
      throw error;
    }
  }

  async disconnectTenant(dbName: string): Promise<void> {
    const clientPromise = this.clients.get(dbName);

    if (!clientPromise) {
      return;
    }

    const client = await clientPromise;

    await client.close();
    this.clients.delete(dbName);

    this.logger.log(`Tenant connection closed: ${dbName}`);
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(
      [...this.clients.entries()].map(async ([dbName, clientPromise]) => {
        try {
          const client = await clientPromise;

          await client.close();

          this.logger.log(`Disconnected tenant: ${dbName}`);
        } catch (error) {
          this.logger.error(
            `Failed to disconnect tenant: ${dbName}`,
            error instanceof Error ? error.stack : String(error),
          );
        }
      }),
    );

    this.clients.clear();
  }
}
