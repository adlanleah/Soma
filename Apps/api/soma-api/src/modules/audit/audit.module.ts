import { Module } from '@nestjs/common';

import { MasterAuditService } from './master-audit.service';
import { TenantAuditService } from './tenant-audit.service';

@Module({
  providers: [
    MasterAuditService,
    TenantAuditService,
  ],
  exports: [
    MasterAuditService,
    TenantAuditService,
  ],
})
export class AuditModule {}
