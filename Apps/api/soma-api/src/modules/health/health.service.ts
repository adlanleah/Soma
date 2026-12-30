import { Injectable } from '@nestjs/common';
import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly masterPrisma: MasterPrismaService) {}

  async check() {
    await this.masterPrisma.db.orm.public.School.where({}).all();

    return {
      status: 'ok',
      service: 'soma-api',
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  }
}
