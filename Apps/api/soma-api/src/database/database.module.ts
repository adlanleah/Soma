import { Global, Module } from '@nestjs/common';

import { MasterPrismaService } from './master-prisma/master-prisma.service';
import { TenantConnectionService } from './tenant-connection/tenant-connection.service';

@Global()
@Module({
  providers: [MasterPrismaService, TenantConnectionService],
  exports: [MasterPrismaService, TenantConnectionService],
})
export class DatabaseModule {}
