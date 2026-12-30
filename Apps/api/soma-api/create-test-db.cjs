require('dotenv').config({ quiet: true });

const { Client } = require('pg');

(async () => {
  const client = new Client({
    connectionString: process.env.POSTGRES_ADMIN_URL,
  });

  await client.connect();

  try {
    const result = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      ['soma_prisma8_provisioner_test'],
    );

    if (result.rowCount > 0) {
      throw new Error('Test database already exists. Nothing was changed.');
    }

    await client.query(
      'CREATE DATABASE "soma_prisma8_provisioner_test"',
    );

    console.log('Temporary database created successfully.');
  } finally {
    await client.end();
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
