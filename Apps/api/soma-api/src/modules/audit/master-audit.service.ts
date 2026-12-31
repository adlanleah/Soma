import { Injectable, Logger } from '@nestjs/common';

import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';

import { MasterAuditInput, sanitizeAuditMetadata } from './audit.types';

@Injectable()
export class MasterAuditService {
  private readonly logger = new Logger(MasterAuditService.name);

  constructor(private readonly masterPrisma: MasterPrismaService) {}

  async record(input: MasterAuditInput): Promise<void> {
    try {
      const metadata = sanitizeAuditMetadata(input.metadata);

      const created = await this.masterPrisma.db.orm.public.AuditLog.create({
        actorId: input.actorId,
        actorEmail: input.actorEmail,
        actorRole: input.actorRole,
        action: input.action,
        resource: input.resource ?? null,
        resourceId: input.resourceId ?? null,
        metadata: metadata ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        schoolCode: input.schoolCode ?? null,
      });

      this.logger.log(`Audit insert succeeded. Record ID: ${created.id}`);
    } catch (error) {
      this.logger.error(
        'Failed to record a master audit event.',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
