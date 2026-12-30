require('dotenv').config({ quiet: true });
const { Client } = require('pg');

(async () => {
  const dbName = 'soma_prisma8_unsigned_test';
  const client = new Client({
    connectionString: process.env.POSTGRES_ADMIN_URL,
  });

  await client.connect();

  try {
    const result = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName],
    );

    if (result.rowCount > 0) {
      throw new Error('Test database already exists. Nothing changed.');
    }

    await client.query(`CREATE DATABASE "${dbName}"`);
    console.log('Unsigned test database created.');
  } finally {
    await client.end();
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
