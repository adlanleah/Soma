require('dotenv').config({ quiet: true });

const { createPrismaRuntime } = require(
  './dist/src/database/prisma-runtime/prisma-runtime',
);

const contractJson = require('./src/prisma/tenant/contract.json');

const dbName = 'soma_prisma8_invitation_tx_test';

const userId = 'prisma8-invitation-test-user';
const testEmail = 'principal.transaction.test@soma.local';

(async () => {
  const host = process.env.POSTGRES_HOST;
  const port = process.env.POSTGRES_PORT;
  const user = process.env.POSTGRES_USER;
  const password = process.env.POSTGRES_PASSWORD;

  const connectionUrl = new URL(
    `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${dbName}`,
  ).toString();

  const tenant = await createPrismaRuntime(
    contractJson,
    connectionUrl,
  );

  try {
    const existingUser = await tenant.orm.public.User.where({
      email: testEmail,
    }).first();

    if (existingUser) {
      throw new Error(
        'Test user already exists. Stop rather than overwrite existing test data.',
      );
    }

    await tenant.orm.public.User.create({
      id: userId,
      firstName: 'Transaction',
      lastName: 'Test',
      email: testEmail,
      passwordHash: 'test-only-placeholder-hash',
      role: 'ADMIN',
      status: 'pending',
      adminProfile: (relation) =>
        relation.create({
          adminLevel: 'PRINCIPAL',
          title: 'Test Principal',
        }),
      invitations: (relation) =>
        relation.create({
          tokenHash: 'initial-test-invitation-token-hash',
          expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        }),
    });

    const invitation = await tenant.orm.public.UserInvitation.where({
      userId,
      usedAt: null,
    }).first();

    if (!invitation) {
      throw new Error('Initial test invitation was not created.');
    }

    console.log('TEST PASSED: Pending principal and unused invitation created.');
    console.log(`Test email: ${testEmail}`);
    console.log(`Test user ID: ${userId}`);
    console.log(`Initial invitation ID: ${invitation.id}`);
  } finally {
    await tenant.close();
  }
})().catch((error) => {
  console.error('SEED FAILED:', error.message);
  process.exitCode = 1;
});
