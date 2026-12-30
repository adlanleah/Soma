
require('dotenv').config({ quiet: true });

const { createPrismaRuntime } = require(
  './dist/src/database/prisma-runtime/prisma-runtime',
);

const contractJson = require('./src/prisma/tenant/contract.json');

const dbName = 'soma_prisma8_invitation_tx_test';
const userId = 'prisma8-invitation-test-user';
const originalTokenHash = 'initial-test-invitation-token-hash';

(async () => {
  const { POSTGRES_HOST, POSTGRES_PORT, POSTGRES_USER, POSTGRES_PASSWORD } =
    process.env;

  const connectionUrl = new URL(
    `postgresql://${encodeURIComponent(POSTGRES_USER)}:${encodeURIComponent(POSTGRES_PASSWORD)}@${POSTGRES_HOST}:${POSTGRES_PORT}/${dbName}`,
  ).toString();

  const tenant = await createPrismaRuntime(
    contractJson,
    connectionUrl,
  );

  try {
    const originalInvitation =
      await tenant.orm.public.UserInvitation.where({
        userId,
        tokenHash: originalTokenHash,
        usedAt: null,
      }).first();

    if (!originalInvitation) {
      throw new Error('Expected unused invitation was not found.');
    }

    let transactionFailed = false;

    try {
      await tenant.transaction(async (tx) => {
        await tx.orm.public.UserInvitation.where({
          id: originalInvitation.id,
        }).updateAll({
          usedAt: new Date(),
        });

        await tx.orm.public.UserInvitation.create({
          userId,
          tokenHash: originalTokenHash,
          expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        });
      });
    } catch (error) {
      transactionFailed = true;
      console.log('EXPECTED TRANSACTION ERROR:', error.message);
    }

    if (!transactionFailed) {
      throw new Error('The duplicate invitation unexpectedly succeeded.');
    }

    const restoredInvitation =
      await tenant.orm.public.UserInvitation.whereUnique({
        id: originalInvitation.id,
      }).first();

    if (!restoredInvitation || restoredInvitation.usedAt !== null) {
      throw new Error(
        'ROLLBACK FAILED: Original invitation was not restored.',
      );
    }

    console.log(
      'TEST PASSED: Transaction rolled back successfully.',
    );
    console.log(
      'Original invitation remains unused.',
    );
  } finally {
    await tenant.close();
  }
})().catch((error) => {
  console.error('TEST FAILED:', error.message);
  process.exitCode = 1;
});
