import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { createHash } from 'node:crypto';

import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
import { TenantConnectionService } from '../../database/tenant-connection/tenant-connection.service';

import { LoginDto } from './dto/login.dto';
import { SuperAdminLoginDto } from './dto/super-admin-login.dto';
import { ActivateAccountDto } from './dto/activate-account.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

import { JwtPayload } from '../../common/interfaces/jwt-payload';

import { MasterAuditService } from '../audit/master-audit.service';
import { TenantAuditService } from '../audit/tenant-audit.service';

interface AuthRequestContext {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private masterPrisma: MasterPrismaService,
    private tenantConnection: TenantConnectionService,
    private jwtService: JwtService,
    private masterAudit: MasterAuditService,
    private tenantAudit: TenantAuditService,
  ) {}

  async activateAccount(
    dto: ActivateAccountDto,
    context: AuthRequestContext = {},
  ) {
    const schoolCode = dto.schoolCode.trim().toUpperCase();

    // 1. Confirm that the school exists and is active.
    const school = await this.masterPrisma.db.orm.public.School.where({
      schoolCode,
    }).first();

    if (!school || school.status !== 'ACTIVE' || !school.dbName) {
      throw new UnauthorizedException(
        'Invalid or expired activation invitation.',
      );
    }

    // 2. Hash the supplied token to match the stored invitation hash.
    const tokenHash = createHash('sha256').update(dto.token).digest('hex');

    const tenant = await this.tenantConnection.getClient({
      dbName: school.dbName,
    });

    // 3. Find and validate the invitation.
    const invitation = await tenant.orm.public.UserInvitation.where({
      tokenHash,
    }).first();

    if (
      !invitation ||
      invitation.usedAt !== null ||
      new Date(invitation.expiresAt).getTime() <= Date.now()
    ) {
      throw new UnauthorizedException(
        'Invalid or expired activation invitation.',
      );
    }

    // 4. Confirm that the invitation belongs to a pending principal.
    const user = await tenant.orm.public.User.whereUnique({
      id: invitation.userId,
    }).first();

    if (!user || user.status !== 'pending' || user.role !== 'ADMIN') {
      throw new UnauthorizedException(
        'Invalid or expired activation invitation.',
      );
    }

    const adminProfile = await tenant.orm.public.AdminProfile.where({
      userId: user.id,
    }).first();

    if (!adminProfile || adminProfile.adminLevel !== 'PRINCIPAL') {
      throw new UnauthorizedException(
        'Invalid or expired activation invitation.',
      );
    }

    // 5. Hash the new password.
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const now = new Date();

    // 6. Consume the invitation and activate the account atomically.
    await tenant.transaction(async (tx) => {
      const consumedCount = await tx.orm.public.UserInvitation.where({
        id: invitation.id,
        usedAt: null,
      }).updateAndCount({ usedAt: now });

      if (consumedCount !== 1) {
        throw new UnauthorizedException(
          'This activation invitation has already been used.',
        );
      }

      const activatedUser = await tx.orm.public.User.where({
        id: user.id,
        status: 'pending',
        role: 'ADMIN',
      }).update({
        passwordHash,
        status: 'active',
      });

      if (!activatedUser) {
        throw new UnauthorizedException('This account cannot be activated.');
      }
    });

    // 7. Record successful account activation.
    await this.tenantAudit.record(school.dbName, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'ACCOUNT_ACTIVATED',
      resource: 'USER',
      resourceId: user.id,
      metadata: {
        adminLevel: adminProfile.adminLevel,
        schoolCode: school.schoolCode,
      },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return {
      message: 'Account activated successfully. You can now sign in.',
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        adminLevel: adminProfile.adminLevel,
      },
      school: {
        name: school.name,
        schoolCode: school.schoolCode,
      },
    };
  }

  async login(dto: LoginDto, context: AuthRequestContext = {}) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const schoolCode = dto.schoolCode.trim().toUpperCase();

    // 1. Find the school in the master database.
    const school = await this.masterPrisma.db.orm.public.School.where({
      schoolCode,
    }).first();

    if (!school || school.status !== 'ACTIVE' || !school.dbName) {
      await this.masterAudit.record({
        actorId: 'unknown',
        actorEmail: normalizedEmail,
        actorRole: 'UNKNOWN',
        action: 'LOGIN_FAILED',
        resource: 'AUTH',
        metadata: {
          reason: 'SCHOOL_NOT_FOUND_OR_INACTIVE',
          schoolCode,
        },
        schoolCode,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });

      throw new UnauthorizedException(
        'Invalid school code or school is not active',
      );
    }

    // 2. Connect to the school's tenant database.
    const tenantClient = await this.tenantConnection.getClient({
      dbName: school.dbName,
    });

    // 3. Find the user inside that tenant.
    const user = await tenantClient.orm.public.User.where({
      email: normalizedEmail,
    }).first();

    if (!user) {
      await this.tenantAudit.record(school.dbName, {
        actorId: 'unknown',
        actorEmail: normalizedEmail,
        actorRole: 'UNKNOWN',
        action: 'LOGIN_FAILED',
        resource: 'AUTH',
        metadata: {
          reason: 'USER_NOT_FOUND',
          schoolCode: school.schoolCode,
        },
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });

      throw new UnauthorizedException('Invalid credentials');
    }

    // 4. Load the admin profile separately.
    const adminProfile = await tenantClient.orm.public.AdminProfile.where({
      userId: user.id,
    }).first();

    // 5. Verify password.
    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);

    if (!passwordValid) {
      await this.tenantAudit.record(school.dbName, {
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'LOGIN_FAILED',
        resource: 'AUTH',
        resourceId: user.id,
        metadata: {
          reason: 'INVALID_PASSWORD',
          schoolCode: school.schoolCode,
        },
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });

      throw new UnauthorizedException('Invalid credentials');
    }

    // 6. Check account status.
    if (user.status !== 'active') {
      await this.tenantAudit.record(school.dbName, {
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'LOGIN_FAILED',
        resource: 'AUTH',
        resourceId: user.id,
        metadata: {
          reason: 'ACCOUNT_INACTIVE',
          schoolCode: school.schoolCode,
        },
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });

      throw new UnauthorizedException('Account is not active yet');
    }

    // 7. Build JWT payload.
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      adminLevel: adminProfile?.adminLevel,
      schoolCode: school.schoolCode,
      dbName: school.dbName,
      tokenVersion: user.tokenVersion,
    };

    const accessToken = this.jwtService.sign(payload, {
      expiresIn: '15m',
    });

    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: '7d',
    });

    // 8. Record successful login.
    await this.tenantAudit.record(school.dbName, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'LOGIN_SUCCESS',
      resource: 'AUTH',
      resourceId: user.id,
      metadata: {
        schoolCode: school.schoolCode,
        adminLevel: adminProfile?.adminLevel ?? null,
      },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        adminLevel: adminProfile?.adminLevel ?? null,
      },
      school: {
        name: school.name,
        schoolCode: school.schoolCode,
      },
    };
  }

  async validateUserFromPayload(payload: JwtPayload) {
    // Super admins are authenticated against the master database.
    if (payload.role === 'SUPER_ADMIN') {
      const superAdmin =
        await this.masterPrisma.db.orm.public.SuperAdmin.whereUnique({
          id: payload.sub,
        }).first();

      if (
        !superAdmin ||
        superAdmin.status !== 'ACTIVE' ||
        superAdmin.email !== payload.email ||
        superAdmin.tokenVersion !== payload.tokenVersion
      ) {
        throw new UnauthorizedException('User no longer valid');
      }

      return payload;
    }

    // Resolve the school's current database from the master database.
    if (!payload.schoolCode) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const school = await this.masterPrisma.db.orm.public.School.where({
      schoolCode: payload.schoolCode,
    }).first();

    if (!school || school.status !== 'ACTIVE' || !school.dbName) {
      throw new UnauthorizedException('School no longer valid');
    }

    // Always use the current database name from the master record.
    const tenantClient = await this.tenantConnection.getClient({
      dbName: school.dbName,
    });

    const user = await tenantClient.orm.public.User.whereUnique({
      id: payload.sub,
    }).first();

    const adminProfile = user
      ? await tenantClient.orm.public.AdminProfile.where({
          userId: user.id,
        }).first()
      : null;

    // Reject deleted, inactive, or changed user accounts.
    if (
      !user ||
      user.status !== 'active' ||
      user.email !== payload.email ||
      user.role !== payload.role ||
      user.tokenVersion !== payload.tokenVersion ||
      adminProfile?.adminLevel !== payload.adminLevel
    ) {
      throw new UnauthorizedException('User no longer valid');
    }

    return {
      ...payload,
      dbName: school.dbName,
    };
  }

  async getProfile(payload: JwtPayload) {
    if (payload.role === 'SUPER_ADMIN') {
      const sa = await this.masterPrisma.db.orm.public.SuperAdmin.whereUnique({
        id: payload.sub,
      }).first();

      if (!sa || sa.status !== 'ACTIVE' || sa.email !== payload.email) {
        throw new UnauthorizedException('User no longer valid');
      }

      const [firstName, ...rest] = sa.name.split(' ');

      return {
        user: {
          id: sa.id,
          firstName,
          lastName: rest.join(' '),
          email: sa.email,
          role: 'SUPER_ADMIN' as const,
          adminLevel: null,
        },
        school: null,
      };
    }

    if (!payload.schoolCode) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const school = await this.masterPrisma.db.orm.public.School.where({
      schoolCode: payload.schoolCode,
    }).first();

    if (!school || school.status !== 'ACTIVE' || !school.dbName) {
      throw new UnauthorizedException('School no longer valid');
    }

    const tenantClient = await this.tenantConnection.getClient({
      dbName: school.dbName,
    });

    const user = await tenantClient.orm.public.User.whereUnique({
      id: payload.sub,
    }).first();

    const adminProfile = user
      ? await tenantClient.orm.public.AdminProfile.where({
          userId: user.id,
        }).first()
      : null;

    if (
      !user ||
      user.status !== 'active' ||
      user.email !== payload.email ||
      user.role !== payload.role ||
      adminProfile?.adminLevel !== payload.adminLevel
    ) {
      throw new UnauthorizedException('User no longer valid');
    }

    return {
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        adminLevel: adminProfile?.adminLevel ?? null,
      },
      school: {
        name: school.name,
        schoolCode: school.schoolCode,
      },
    };
  }

  // SUPER ADMIN LOGIN

  async superAdminLogin(
    dto: SuperAdminLoginDto,
    context: AuthRequestContext = {},
  ) {
    const normalizedEmail = dto.email.trim().toLowerCase();

    // 1. Find super admin in the master database.
    const superAdmin = await this.masterPrisma.db.orm.public.SuperAdmin.where({
      email: normalizedEmail,
    }).first();

    if (!superAdmin) {
      await this.masterAudit.record({
        actorId: 'unknown',
        actorEmail: normalizedEmail,
        actorRole: 'UNKNOWN',
        action: 'LOGIN_FAILED',
        resource: 'AUTH',
        metadata: {
          reason: 'SUPER_ADMIN_NOT_FOUND',
        },
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });

      throw new UnauthorizedException('Invalid credentials');
    }

    // 2. Verify password.
    const passwordValid = await bcrypt.compare(
      dto.password,
      superAdmin.passwordHash,
    );

    if (!passwordValid || superAdmin.status !== 'ACTIVE') {
      await this.masterAudit.record({
        actorId: superAdmin.id,
        actorEmail: superAdmin.email,
        actorRole: 'SUPER_ADMIN',
        action: 'LOGIN_FAILED',
        resource: 'AUTH',
        resourceId: superAdmin.id,
        metadata: {
          reason: !passwordValid ? 'INVALID_PASSWORD' : 'ACCOUNT_INACTIVE',
        },
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });

      throw new UnauthorizedException('Invalid credentials');
    }

    // 3. Build super admin JWT payload.
    const payload: JwtPayload = {
      sub: superAdmin.id,
      email: superAdmin.email,
      role: 'SUPER_ADMIN',
      schoolCode: '',
      dbName: null,
      tokenVersion: superAdmin.tokenVersion,
    };

    // 4. Generate tokens.
    const accessToken = this.jwtService.sign(payload, {
      expiresIn: '15m',
    });

    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: '7d',
    });

    // 5. Record successful Super Admin login.
    await this.masterAudit.record({
      actorId: superAdmin.id,
      actorEmail: superAdmin.email,
      actorRole: 'SUPER_ADMIN',
      action: 'LOGIN_SUCCESS',
      resource: 'AUTH',
      resourceId: superAdmin.id,
      metadata: {
        role: 'SUPER_ADMIN',
      },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    // 6. Return authenticated super admin.
    return {
      accessToken,
      refreshToken,
      user: {
        id: superAdmin.id,
        name: superAdmin.name,
        email: superAdmin.email,
        role: 'SUPER_ADMIN',
      },
    };
  }

  async changePassword(
    dto: ChangePasswordDto,
    payload: JwtPayload,
    context: AuthRequestContext = {},
  ) {
    // 1. Confirm that the new password matches its confirmation.
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Password confirmation does not match');
    }

    // 2. Prevent users from reusing their current password.
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must be different from the current password',
      );
    }

    // 3. Hash the new password.
    const passwordHash = await bcrypt.hash(dto.newPassword, 12);

    // 4. Handle Super Admin password changes in the master database.
    if (payload.role === 'SUPER_ADMIN') {
      const superAdmin =
        await this.masterPrisma.db.orm.public.SuperAdmin.whereUnique({
          id: payload.sub,
        }).first();

      if (
        !superAdmin ||
        superAdmin.status !== 'ACTIVE' ||
        superAdmin.email !== payload.email ||
        superAdmin.tokenVersion !== payload.tokenVersion
      ) {
        throw new UnauthorizedException('User no longer valid');
      }

      const passwordValid = await bcrypt.compare(
        dto.currentPassword,
        superAdmin.passwordHash,
      );

      if (!passwordValid) {
        throw new UnauthorizedException('Current password is incorrect');
      }

      const updated = await this.masterPrisma.db.orm.public.SuperAdmin.where({
        id: superAdmin.id,
        tokenVersion: superAdmin.tokenVersion,
      }).update({
        passwordHash,
        tokenVersion: superAdmin.tokenVersion + 1,
      });

      if (!updated) {
        throw new UnauthorizedException(
          'Account changed. Please sign in again.',
        );
      }

      await this.masterAudit.record({
        actorId: superAdmin.id,
        actorEmail: superAdmin.email,
        actorRole: 'SUPER_ADMIN',
        action: 'PASSWORD_CHANGED',
        resource: 'AUTH',
        resourceId: superAdmin.id,
        metadata: {
          method: 'SELF_SERVICE',
        },
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });

      return {
        message: 'Password changed successfully. Please sign in again.',
      };
    }

    // 5. Resolve the tenant database.
    if (!payload.schoolCode) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const school = await this.masterPrisma.db.orm.public.School.where({
      schoolCode: payload.schoolCode,
    }).first();

    if (!school || school.status !== 'ACTIVE' || !school.dbName) {
      throw new UnauthorizedException('School no longer valid');
    }

    const tenantClient = await this.tenantConnection.getClient({
      dbName: school.dbName,
    });

    // 6. Find the tenant user.
    const user = await tenantClient.orm.public.User.whereUnique({
      id: payload.sub,
    }).first();

    if (
      !user ||
      user.status !== 'active' ||
      user.email !== payload.email ||
      user.role !== payload.role ||
      user.tokenVersion !== payload.tokenVersion
    ) {
      throw new UnauthorizedException('User no longer valid');
    }

    // 7. Verify the current password.
    const passwordValid = await bcrypt.compare(
      dto.currentPassword,
      user.passwordHash,
    );

    if (!passwordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    // 8. Update the password and invalidate existing tokens.
    const updated = await tenantClient.orm.public.User.where({
      id: user.id,
      tokenVersion: user.tokenVersion,
    }).update({
      passwordHash,
      tokenVersion: user.tokenVersion + 1,
    });

    if (!updated) {
      throw new UnauthorizedException('Account changed. Please sign in again.');
    }

    // 9. Record the password change in the tenant audit log.
    await this.tenantAudit.record(school.dbName, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PASSWORD_CHANGED',
      resource: 'AUTH',
      resourceId: user.id,
      metadata: {
        method: 'SELF_SERVICE',
      },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return {
      message: 'Password changed successfully. Please sign in again.',
    };
  }
}
