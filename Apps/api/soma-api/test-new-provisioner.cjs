require('dotenv').config({ quiet: true });

const { ConfigService } = require('@nestjs/config');
const {
  SchoolProvisionerService,
} = require('./dist/src/modules/schools/school-provisioner/school-provisioner.service');

(async () => {
  const provisioner = new SchoolProvisionerService(
    new ConfigService(process.env),
  );

  await provisioner.provisionDatabase(
    'soma_prisma8_new_provisioner_test',
  );

  console.log('TEST PASSED: New database provisioned.');
})().catch((error) => {
  console.error('TEST FAILED:', error.message);
  process.exitCode = 1;
});
