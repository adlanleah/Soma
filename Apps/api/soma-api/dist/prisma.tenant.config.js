"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const config_1 = require("prisma/config");
const config_2 = require("@prisma/orm-postgres/config");
exports.default = (0, config_1.definePrismaConfig)({
    orm: (0, config_2.defineConfig)({
        contract: (0, config_2.prisma7Schema)('prisma/tenant/schema.prisma', {
            requiredCapabilities: [...config_2.postgres18, ...config_2.postgresDriver],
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
//# sourceMappingURL=prisma.tenant.config.js.map