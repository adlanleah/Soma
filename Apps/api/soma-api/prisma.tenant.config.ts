import 'dotenv/config';

import { definePrismaConfig } from 'prisma/config';
import {
  defineConfig,
  postgres18,
  postgresDriver,
  prisma7Schema,
} from '@prisma/orm-postgres/config';

export default definePrismaConfig({
  orm: defineConfig({
    contract: prisma7Schema('prisma/tenant/schema.prisma', {
      requiredCapabilities: [...postgres18, ...postgresDriver],
    }),
    output: 'src/prisma/tenant',
    migrations: {
      dir: 'prisma/tenant/migrations-v8',
    },
    db: {
      connection: process.env['TENANT_DATABASE_URL'],
    },
  }),
});
