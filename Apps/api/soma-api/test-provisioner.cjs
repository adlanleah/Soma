require('dotenv').config({ quiet: true });

const { ConfigService } = require('@nestjs/config');
const {
  SchoolProvisionerService,
} = require('./dist/src/modules/schools/school-provisioner/school-provisioner.service');

(async () => {
  const config = new ConfigService(process.env);
  const provisioner = new SchoolProvisionerService(config);

  await provisioner.provisionDatabase('soma_prisma8_provisioner_test');

  console.log('TEST PASSED: Existing database accepted.');
})().catch((error) => {
  console.error('TEST FAILED:', error.message);
  process.exitCode = 1;
});
