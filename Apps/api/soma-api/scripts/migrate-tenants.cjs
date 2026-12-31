require('dotenv').config();

const { Client } = require('pg');
const { spawnSync } = require('child_process');
const path = require('path');

const APPLY = process.argv.includes('--apply');
const PRISMA_CLI = path.resolve(
  process.cwd(),
  'node_modules/prisma/dist/prisma.js',
);

function tenantConnectionUrl(masterUrl, dbName) {
  if (!/^[a-z0-9_]+$/.test(dbName)) {
    throw new Error('Invalid tenant database name: ' + dbName);
  }

  const url = new URL(masterUrl);
  url.pathname = '/' + dbName;
  return url.toString();
}

function runPrisma(args, connectionUrl) {
  const result = spawnSync(
    process.execPath,
    [PRISMA_CLI, ...args],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        TENANT_DATABASE_URL: connectionUrl,
      },
      encoding: 'utf8',
      shell: false,
      windowsHide: true,
    },
  );

  const output = (result.stdout || '') + '\n' + (result.stderr || '');

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);

  if (result.error) throw result.error;

  return {
    ok: result.status === 0,
    output,
  };
}

function detectMigrationState(output) {
  if (/CONTRACT\.SIGNATURE_MISSING|SIGNATURE_MISSING|Database not signed/i.test(output)) {
    return 'NEEDS_ADOPTION';
  }

  if (/Up to date/i.test(output)) {
    return 'UP_TO_DATE';
  }

  if (/pending/i.test(output)) {
    return 'PENDING';
  }

  return 'UNKNOWN';
}

function extractMigrationTarget(output) {
  const match = output.match(/prisma db migrate --to ([a-f0-9]+)/i);
  return match ? match[1] : null;
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing.');
  }

  if (!require('fs').existsSync(PRISMA_CLI)) {
    throw new Error('Prisma CLI not found: ' + PRISMA_CLI);
  }

  const master = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  const results = [];

  try {
    await master.connect();

    const { rows: schools } = await master.query(`
      SELECT name, school_code, db_name
      FROM schools
      WHERE status = 'ACTIVE'
        AND tenancy_mode = 'DATABASE'
        AND db_name IS NOT NULL
        AND school_code <> 'KISU-2712'
      ORDER BY name ASC
    `);

    console.log('\n========== SOMA TENANT MIGRATION RUNNER ==========');
    console.log('Mode: ' + (APPLY ? 'APPLY' : 'DRY RUN'));
    console.log('Eligible tenant databases: ' + schools.length);

    for (const school of schools) {
      console.log('\n----------------------------------------');
      console.log('School: ' + school.name);
      console.log('School code: ' + school.school_code);
      console.log('Database: ' + school.db_name);

      try {
        const connectionUrl = tenantConnectionUrl(
          process.env.DATABASE_URL,
          school.db_name,
        );

        console.log('\nChecking migration status...');

        const status = runPrisma(
          ['migration', 'status', '--config=prisma.tenant.config.ts'],
          connectionUrl,
        );

        if (!status.ok) {
          throw new Error('Migration status check failed.');
        }

        const state = detectMigrationState(status.output);
        console.log('\nDetected state: ' + state);

        if (state === 'UP_TO_DATE') {
          results.push({
            school: school.name,
            database: school.db_name,
            result: 'UP_TO_DATE',
          });
          continue;
        }

        if (state === 'NEEDS_ADOPTION' || state === 'UNKNOWN') {
          results.push({
            school: school.name,
            database: school.db_name,
            result: state,
          });
          continue;
        }

        if (!APPLY) {
          console.log('\nDRY RUN: Pending migration detected. No changes made.');

          results.push({
            school: school.name,
            database: school.db_name,
            result: 'PENDING',
          });
          continue;
        }

        const target = extractMigrationTarget(status.output);

        if (!target) {
          throw new Error('Could not extract the pending migration target from Prisma output.');
        }

        console.log('\nApplying pending migration to target: ' + target);

        const migration = runPrisma(
          [
            'db',
            'migrate',
            '--to',
            target,
            '--config=prisma.tenant.config.ts',
          ],
          connectionUrl,
        );

        if (!migration.ok) {
          throw new Error('Migration application failed.');
        }

        console.log('\nVerifying migration status...');

        const verification = runPrisma(
          ['migration', 'status', '--config=prisma.tenant.config.ts'],
          connectionUrl,
        );

        if (!verification.ok) {
          throw new Error('Post-migration status verification failed.');
        }

        const verifiedState = detectMigrationState(verification.output);

        if (verifiedState !== 'UP_TO_DATE') {
          throw new Error('Post-migration verification returned: ' + verifiedState);
        }

        results.push({
          school: school.name,
          database: school.db_name,
          result: 'SUCCESS',
        });
      } catch (error) {
        console.error('\nFAILED: ' + error.message);

        results.push({
          school: school.name,
          database: school.db_name,
          result: 'FAILED',
          error: error.message,
        });
      }
    }
  } finally {
    await master.end();
  }

  console.log('\n========== MIGRATION SUMMARY ==========');
  console.table(results);

  const count = result => results.filter(item => item.result === result).length;

  console.log('Total: ' + results.length);
  console.log('Up to date: ' + count('UP_TO_DATE'));
  console.log('Pending: ' + count('PENDING'));
  console.log('Successfully migrated: ' + count('SUCCESS'));
  console.log('Needs adoption: ' + count('NEEDS_ADOPTION'));
  console.log('Unknown: ' + count('UNKNOWN'));
  console.log('Failed: ' + count('FAILED'));

  if (
    count('FAILED') > 0 ||
    count('NEEDS_ADOPTION') > 0 ||
    count('UNKNOWN') > 0
  ) {
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error('\nMigration runner error:', error.message);
  process.exitCode = 1;
});
