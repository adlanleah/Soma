require('dotenv').config({ quiet: true });

const { ConfigService } = require('@nestjs/config');
const {
  SchoolProvisionerService,
} = require('./dist/src/modules/schools/school-provisioner/school-provisioner.service');

(async () => {
  const config = new ConfigService(process.env);
  const provisioner = new SchoolProvisionerService(config);

  await provisioner.provisionDatabase('soma_prisma8_unsigned_test');

  console.log('TEST PASSED: Database accepted.');
})().catch((error) => {
  console.log('EXPECTED RESULT: Database rejected.');
  console.log(error.message);
});
