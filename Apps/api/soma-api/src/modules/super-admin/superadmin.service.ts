import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
import { JwtPayload } from '../../common/interfaces/jwt-payload';
import { generateTempPassword } from '../../shared/utils/generate-email';
import { CreateSuperAdminDto } from './dto/create-super-admin.dto';

const MAX_SUPER_ADMINS = 5;

@Injectable()
export class SuperAdminService {
  private readonly logger = new Logger(SuperAdminService.name);

  constructor(private readonly prisma: MasterPrismaService) {}

  /**
   * Checks the database, never the token,
   * so a revoked primary loses power immediately.
   */
  private async requirePrimary(caller: JwtPayload) {
    const me = await this.prisma.db.orm.public.SuperAdmin.whereUnique({
      id: caller.sub,
    }).first();

    if (!me || me.status !== 'ACTIVE' || !me.isPrimary) {
      throw new ForbiddenException(
        'Only the primary super admin can manage other super admins',
      );
    }

    return me;
  }

  async create(caller: JwtPayload, dto: CreateSuperAdminDto) {
    const primary = await this.requirePrimary(caller);

    const countResult = await this.prisma.db.orm.public.SuperAdmin.where(
      {},
    ).aggregate((aggregate) => ({
      total: aggregate.count(),
    }));

    if (countResult.total >= MAX_SUPER_ADMINS) {
      throw new BadRequestException(
        `A maximum of ${MAX_SUPER_ADMINS} super admin accounts is allowed`,
      );
    }

    const email = dto.email.trim().toLowerCase();

    const existing = await this.prisma.db.orm.public.SuperAdmin.where({
      email,
    }).first();

    if (existing) {
      throw new ConflictException(
        'A super admin with that email already exists',
      );
    }

    const tempPassword = generateTempPassword(12);

    const created = await this.prisma.db.orm.public.SuperAdmin.create({
      name: dto.name,
      email,
      passwordHash: await bcrypt.hash(tempPassword, 12),
      mustChangePassword: true,
      createdBy: primary.id,
      status: 'ACTIVE',
    });

    this.logger.log(
      `AUDIT create-super-admin id=${created.id} by=${primary.id}`,
    );

    // Shown once, to the authenticated primary, to pass on privately.
    return {
      id: created.id,
      name: created.name,
      email,
      tempPassword,
    };
  }

  async list(caller: JwtPayload) {
    await this.requirePrimary(caller);

    const admins = await this.prisma.db.orm.public.SuperAdmin.where({}).all();

    admins.sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );

    return admins.map((admin) => ({
      id: admin.id,
      name: admin.name,
      email: admin.email,
      isPrimary: admin.isPrimary,
      status: admin.status,
      mustChangePassword: admin.mustChangePassword,
      createdAt: admin.createdAt,
    }));
  }

  async setStatus(
    caller: JwtPayload,
    id: string,
    action: 'deactivate' | 'reactivate' | 'delete',
  ) {
    const primary = await this.requirePrimary(caller);

    if (id === primary.id) {
      throw new BadRequestException('You cannot change your own account');
    }

    const target = await this.prisma.db.orm.public.SuperAdmin.whereUnique({
      id,
    }).first();

    if (!target) {
      throw new NotFoundException('Super admin not found');
    }

    if (target.isPrimary) {
      throw new ForbiddenException(
        'The primary account cannot be changed here',
      );
    }

    if (action === 'delete') {
      await this.prisma.db.orm.public.SuperAdmin.where({
        id,
      }).delete();
    } else {
      await this.prisma.db.orm.public.SuperAdmin.where({
        id,
      }).update({
        status: action === 'deactivate' ? 'DEACTIVATED' : 'ACTIVE',
      });
    }

    this.logger.log(`AUDIT super-admin-${action} id=${id} by=${primary.id}`);

    return { id, action };
  }
}
