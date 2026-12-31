import { Injectable, Logger } from '@nestjs/common';

import { TenantConnectionService } from '../../database/tenant-connection/tenant-connection.service';

import { AuditInput, sanitizeAuditMetadata } from './audit.types';

@Injectable()
export class TenantAuditService {
  private readonly logger = new Logger(TenantAuditService.name);

  constructor(private readonly tenantConnection: TenantConnectionService) {}

  async record(dbName: string, input: AuditInput): Promise<void> {
    try {
      const tenantClient = await this.tenantConnection.getClient({
        dbName,
      });

      const metadata = sanitizeAuditMetadata(input.metadata);

      const created = await tenantClient.orm.public.AuditLog.create({
        actorId: input.actorId,
        actorEmail: input.actorEmail,
        actorRole: input.actorRole,
        action: input.action,
        resource: input.resource ?? null,
        resourceId: input.resourceId ?? null,
        metadata: metadata ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });

      this.logger.log(
        `Audit insert succeeded. Database: ${dbName}, Record ID: ${created.id}`,
      );
    } catch (error) {
      this.logger.error(
        'Failed to record a tenant audit event.',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
