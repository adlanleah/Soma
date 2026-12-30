import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { randomBytes, createHash } from 'crypto';
import * as bcrypt from 'bcrypt';

import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
import { TenantConnectionService } from '../../database/tenant-connection/tenant-connection.service';
import { SchoolProvisionerService } from '../schools/school-provisioner/school-provisioner.service';
import { CreateSchoolDto } from './dto/create-school.dto';

@Injectable()
export class SchoolsService {
  private readonly logger = new Logger(SchoolsService.name);

  constructor(
    private readonly prisma: MasterPrismaService,
    private readonly provisioner: SchoolProvisionerService,
    private readonly tenantConnection: TenantConnectionService,
  ) {}

  private get masterPrisma(): MasterPrismaService {
    return this.prisma;
  }

  private slugify(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private generateDatabaseName(slug: string): string {
    const safeSlug = slug.replace(/-/g, '_').slice(0, 58);
    return `soma_${safeSlug}`;
  }

  private getFrontendUrl(): string {
    return (process.env.FRONTEND_URL || 'http://localhost:4200').replace(
      /\/+$/,
      '',
    );
  }

  private createActivationUrl(schoolCode: string, rawToken: string): string {
    return (
      `${this.getFrontendUrl()}/activate-account` +
      `?schoolCode=${encodeURIComponent(schoolCode)}` +
      `&token=${encodeURIComponent(rawToken)}`
    );
  }

  private async generateUniqueSchoolCode(name: string): Promise<string> {
    const prefix =
      name
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .slice(0, 4) || 'SOMA';

    for (let attempt = 0; attempt < 20; attempt++) {
      const number = Math.floor(1000 + Math.random() * 9000);
      const schoolCode = `${prefix}-${number}`;

      const existing = await this.masterPrisma.db.orm.public.School.where({
        schoolCode,
      }).first();

      if (!existing) {
        return schoolCode;
      }
    }

    throw new BadRequestException(
      'Unable to generate a unique school code. Please try again.',
    );
  }

  // PRINCIPAL INVITATION

  private async createPrincipalInvitation(
    dbName: string,
    schoolCode: string,
    adminFirstName: string,
    adminLastName: string,
    adminEmail: string,
  ) {
    const tenant = await this.tenantConnection.getClient({ dbName });

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

    const initialPassword = randomBytes(32).toString('hex');
    const passwordHash = await bcrypt.hash(initialPassword, 12);

    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    await tenant.orm.public.User.create({
      firstName: adminFirstName,
      lastName: adminLastName,
      email: adminEmail.trim().toLowerCase(),
      passwordHash,
      role: 'ADMIN',
      status: 'pending',
      adminProfile: (relation) =>
        relation.create({
          adminLevel: 'PRINCIPAL',
          title: 'Principal',
        }),
      invitations: (relation) =>
        relation.create({
          tokenHash,
          expiresAt,
        }),
    });

    return {
      activationUrl: this.createActivationUrl(schoolCode, rawToken),
      expiresAt,
    };
  }

  // ENSURE PRINCIPAL ACCOUNT EXISTS

  private async ensurePrincipalAccount(
    dbName: string,
    schoolCode: string,
    adminFirstName: string,
    adminLastName: string,
    adminEmail: string,
  ) {
    const tenant = await this.tenantConnection.getClient({ dbName });

    const normalizedEmail = adminEmail.trim().toLowerCase();

    const existingPrincipal = await tenant.orm.public.User.where({
      email: normalizedEmail,
    }).first();

    if (!existingPrincipal) {
      const invitation = await this.createPrincipalInvitation(
        dbName,
        schoolCode,
        adminFirstName,
        adminLastName,
        normalizedEmail,
      );

      return {
        accountStatus: 'pending',
        invitation,
      };
    }

    if (existingPrincipal.role !== 'ADMIN') {
      throw new ConflictException(
        'The principal email already belongs to a non-administrator account. Manual review is required.',
      );
    }

    const adminProfile = await tenant.orm.public.AdminProfile.where({
      userId: existingPrincipal.id,
    }).first();

    if (!adminProfile || adminProfile.adminLevel !== 'PRINCIPAL') {
      throw new ConflictException(
        'An administrator account exists for this email, but it is not configured as a principal. Manual review is required.',
      );
    }

    if (existingPrincipal.status === 'active') {
      return {
        accountStatus: 'active',
        invitation: null,
      };
    }

    if (existingPrincipal.status !== 'pending') {
      throw new ConflictException(
        `The existing principal account has status "${existingPrincipal.status}". Manual review is required.`,
      );
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    await tenant.transaction(async (tx) => {
      await tx.orm.public.UserInvitation.where({
        userId: existingPrincipal.id,
        usedAt: null,
      }).updateAll({
        usedAt: new Date(),
      });

      await tx.orm.public.UserInvitation.create({
        userId: existingPrincipal.id,
        tokenHash,
        expiresAt,
      });
    });

    return {
      accountStatus: 'pending',
      invitation: {
        activationUrl: this.createActivationUrl(schoolCode, rawToken),
        expiresAt,
      },
    };
  }

  // PROVISIONING FAILURE HANDLER

  private async handleProvisioningFailure(
    schoolId: string,
    schoolName: string,
    operation: 'creation' | 'recovery',
    error: unknown,
  ): Promise<void> {
    this.logger.error(
      `School ${operation} failed for ${schoolName}`,
      error instanceof Error ? error.stack : String(error),
    );

    try {
      const suspended = await this.masterPrisma.db.orm.public.School.where({
        id: schoolId,
      }).update({
        status: 'SUSPENDED',
      });

      if (!suspended) {
        throw new Error('School record could not be updated to SUSPENDED.');
      }
    } catch (statusError) {
      this.logger.error(
        `Failed to mark school ${schoolName} as SUSPENDED after ${operation} failure.`,
        statusError instanceof Error ? statusError.stack : String(statusError),
      );
    }
  }

  // CREATE SCHOOL

  async create(dto: CreateSchoolDto) {
    const name = dto.name.trim();
    const country = dto.country.trim();
    const city = dto.city.trim();
    const address = dto.address.trim();
    const phone = dto.phone.trim();

    const adminFirstName = dto.adminFirstName.trim();
    const adminLastName = dto.adminLastName.trim();
    const adminEmail = dto.adminEmail.trim().toLowerCase();
    const adminPhone = dto.adminPhone.trim();

    const slug = this.slugify(name);

    if (!slug) {
      throw new BadRequestException('Please provide a valid school name.');
    }

    const emailPrefix = slug.replace(/-/g, '').slice(0, 20);
    const dbName = this.generateDatabaseName(slug);

    const existingSchools = await this.masterPrisma.db.orm.public.School.where(
      {},
    ).all();

    const schoolAlreadyExists = existingSchools.some(
      (existingSchool) =>
        existingSchool.name.toLowerCase() === name.toLowerCase() ||
        existingSchool.slug === slug ||
        existingSchool.emailPrefix === emailPrefix ||
        existingSchool.dbName === dbName,
    );

    if (schoolAlreadyExists) {
      throw new BadRequestException(
        'A school with this name or identifier already exists.',
      );
    }

    const schoolCode = await this.generateUniqueSchoolCode(name);

    const school = await this.masterPrisma.db.orm.public.School.create({
      name,
      slug,
      schoolCode,
      emailPrefix,
      country,
      city,
      address,
      phone,
      website: dto.website?.trim() || null,
      plan: dto.plan,
      status: 'PENDING',
      tenancyMode: 'DATABASE',
      dbName,
      schemaName: 'public',
      adminFirstName,
      adminLastName,
      adminEmail,
      adminPhone,
    });

    try {
      await this.provisioner.provisionDatabase(dbName);

      this.logger.log(`Database provisioned for ${school.name}`);

      const principal = await this.ensurePrincipalAccount(
        dbName,
        schoolCode,
        adminFirstName,
        adminLastName,
        adminEmail,
      );

      const activated = await this.masterPrisma.db.orm.public.School.where({
        id: school.id,
      }).update({
        status: 'ACTIVE',
      });

      if (!activated) {
        throw new Error('School record could not be activated.');
      }

      this.logger.log(
        `School ${activated.name} successfully provisioned (${activated.schoolCode})`,
      );

      return {
        id: activated.id,
        name: activated.name,
        schoolCode: activated.schoolCode,
        plan: activated.plan,
        status: activated.status,
        admin: {
          firstName: activated.adminFirstName,
          lastName: activated.adminLastName,
          email: activated.adminEmail,
          role: 'ADMIN',
          adminLevel: 'PRINCIPAL',
          accountStatus: principal.accountStatus,
        },
        invitation: principal.invitation
          ? {
              activationUrl: principal.invitation.activationUrl,
              expiresAt: principal.invitation.expiresAt,
              status: 'PENDING',
            }
          : null,
      };
    } catch (error) {
      await this.handleProvisioningFailure(
        school.id,
        school.name,
        'creation',
        error,
      );

      if (error instanceof ConflictException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        'The school record was saved, but its database or principal account setup failed. Please retry provisioning.',
      );
    }
  }

  // RETRY SCHOOL PROVISIONING

  async resendPrincipalInvitation(schoolId: string) {
    const school = await this.masterPrisma.db.orm.public.School.whereUnique({
      id: schoolId,
    }).first();

    if (!school) {
      throw new NotFoundException('School not found.');
    }

    if (school.status !== 'ACTIVE' || !school.dbName || !school.adminEmail) {
      throw new BadRequestException(
        'The school must be active and have principal details configured.',
      );
    }

    const tenant = await this.tenantConnection.getClient({
      dbName: school.dbName,
    });

    const normalizedEmail = school.adminEmail.trim().toLowerCase();

    const principal = await tenant.orm.public.User.where({
      email: normalizedEmail,
    }).first();

    if (!principal || principal.role !== 'ADMIN') {
      throw new NotFoundException('Principal account not found.');
    }

    if (principal.status !== 'pending') {
      throw new ConflictException(
        'The principal account is not pending activation.',
      );
    }

    const adminProfile = await tenant.orm.public.AdminProfile.where({
      userId: principal.id,
    }).first();

    if (!adminProfile || adminProfile.adminLevel !== 'PRINCIPAL') {
      throw new ConflictException(
        'The account is not configured as the school principal.',
      );
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    await tenant.transaction(async (tx) => {
      await tx.orm.public.UserInvitation.where({
        userId: principal.id,
        usedAt: null,
      }).updateAll({
        usedAt: new Date(),
      });

      await tx.orm.public.UserInvitation.create({
        userId: principal.id,
        tokenHash,
        expiresAt,
      });
    });

    this.logger.log(
      `Principal invitation regenerated for school ${school.schoolCode}.`,
    );

    return {
      schoolId: school.id,
      schoolCode: school.schoolCode,
      principalEmail: normalizedEmail,
      invitation: {
        activationUrl: this.createActivationUrl(school.schoolCode, rawToken),
        expiresAt,
        status: 'PENDING',
      },
    };
  }

  async pauseSchool(schoolId: string) {
    const school = await this.masterPrisma.db.orm.public.School.whereUnique({
      id: schoolId,
    }).first();

    if (!school) {
      throw new NotFoundException('School not found.');
    }

    if (school.status !== 'ACTIVE') {
      throw new BadRequestException('Only active schools can be paused.');
    }

    const paused = await this.masterPrisma.db.orm.public.School.where({
      id: school.id,
    }).update({
      status: 'PAUSED',
    });

    if (!paused) {
      throw new BadRequestException('School could not be paused.');
    }

    this.logger.warn(`School paused by Super Admin: ${paused.name}`);

    return {
      id: paused.id,
      name: paused.name,
      schoolCode: paused.schoolCode,
      status: paused.status,
      message:
        'School paused successfully. Its database and data have been preserved.',
    };
  }

  async reactivateSchool(schoolId: string) {
    const school = await this.masterPrisma.db.orm.public.School.whereUnique({
      id: schoolId,
    }).first();

    if (!school) {
      throw new NotFoundException('School not found.');
    }

    if (school.status !== 'PAUSED') {
      throw new BadRequestException(
        'Only manually paused schools can be reactivated.',
      );
    }

    if (!school.dbName || !school.adminEmail) {
      throw new BadRequestException(
        'School database or principal details are missing.',
      );
    }

    try {
      await this.provisioner.verifyDatabaseExists(school.dbName);

      const reactivated = await this.masterPrisma.db.orm.public.School.where({
        id: school.id,
      }).update({
        status: 'ACTIVE',
      });

      if (!reactivated) {
        throw new Error('School record could not be reactivated.');
      }

      this.logger.log(`School reactivated: ${reactivated.name}`);

      return {
        id: reactivated.id,
        name: reactivated.name,
        schoolCode: reactivated.schoolCode,
        status: reactivated.status,
        message: 'School reactivated successfully.',
      };
    } catch (error) {
      this.logger.error(
        `Failed to reactivate school ${school.name}: ${String(error)}`,
      );

      throw new ServiceUnavailableException(
        'School reactivation failed. The school remains paused and its data has been preserved.',
      );
    }
  }

  async retryProvisioning(schoolId: string) {
    const school = await this.masterPrisma.db.orm.public.School.whereUnique({
      id: schoolId,
    }).first();

    if (!school) {
      throw new NotFoundException('School not found.');
    }

    if (school.status === 'ACTIVE') {
      throw new BadRequestException('This school is already active.');
    }

    if (school.status === 'PAUSED') {
      throw new BadRequestException(
        'This school is manually paused. Use the reactivate action instead of retrying provisioning.',
      );
    }

    if (!school.dbName || !school.adminEmail) {
      throw new BadRequestException(
        'School database or principal details are missing.',
      );
    }

    try {
      await this.provisioner.provisionDatabase(school.dbName);

      this.logger.log(`Database verified for ${school.name}`);

      const principal = await this.ensurePrincipalAccount(
        school.dbName,
        school.schoolCode,
        school.adminFirstName,
        school.adminLastName,
        school.adminEmail,
      );

      const activated = await this.masterPrisma.db.orm.public.School.where({
        id: school.id,
      }).update({
        status: 'ACTIVE',
      });

      if (!activated) {
        throw new Error('School record could not be activated.');
      }

      this.logger.log(`School recovery completed: ${activated.name}`);

      return {
        id: activated.id,
        name: activated.name,
        schoolCode: activated.schoolCode,
        status: activated.status,
        plan: activated.plan,
        admin: {
          firstName: activated.adminFirstName,
          lastName: activated.adminLastName,
          email: activated.adminEmail,
          role: 'ADMIN',
          adminLevel: 'PRINCIPAL',
          accountStatus: principal.accountStatus,
        },
        invitation: principal.invitation
          ? {
              activationUrl: principal.invitation.activationUrl,
              expiresAt: principal.invitation.expiresAt,
              status: 'PENDING',
            }
          : null,
      };
    } catch (error) {
      await this.handleProvisioningFailure(
        school.id,
        school.name,
        'recovery',
        error,
      );

      if (error instanceof ConflictException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        'School recovery failed. The existing school and tenant data have been preserved.',
      );
    }
  }

  // GET ALL SCHOOLS

  async findAll() {
    const schools = await this.masterPrisma.db.orm.public.School.where(
      {},
    ).all();

    schools.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return schools;
  }

  // FIND SCHOOL BY CODE

  async findByCode(schoolCode: string) {
    return this.masterPrisma.db.orm.public.School.where({
      schoolCode: schoolCode.trim().toUpperCase(),
    }).first();
  }

  // SUPER ADMIN DASHBOARD SUMMARY

  async getDashboardSummary() {
    const schools = await this.masterPrisma.db.orm.public.School.where(
      {},
    ).all();

    const provisionedSchools = schools.filter(
      (school): school is typeof school & { dbName: string } =>
        typeof school.dbName === 'string' && school.dbName.trim().length > 0,
    );

    const results = await Promise.allSettled(
      provisionedSchools.map(async (school) => {
        const tenant = await this.tenantConnection.getClient({
          dbName: school.dbName,
        });

        const [students, teachers, parents, admins] = await Promise.all([
          tenant.orm.public.User.where({ role: 'STUDENT' }).aggregate(
            (aggregate) => ({ total: aggregate.count() }),
          ),
          tenant.orm.public.User.where({ role: 'TEACHER' }).aggregate(
            (aggregate) => ({ total: aggregate.count() }),
          ),
          tenant.orm.public.User.where({ role: 'PARENT' }).aggregate(
            (aggregate) => ({ total: aggregate.count() }),
          ),
          tenant.orm.public.User.where({ role: 'ADMIN' }).aggregate(
            (aggregate) => ({ total: aggregate.count() }),
          ),
        ]);

        return {
          students: students.total,
          teachers: teachers.total,
          parents: parents.total,
          admins: admins.total,
        };
      }),
    );

    const totals = {
      students: 0,
      teachers: 0,
      parents: 0,
      admins: 0,
    };

    let successfulSchoolDatabases = 0;
    let unavailableSchoolDatabases = 0;

    for (const result of results) {
      if (result.status === 'fulfilled') {
        successfulSchoolDatabases++;

        totals.students += result.value.students;
        totals.teachers += result.value.teachers;
        totals.parents += result.value.parents;
        totals.admins += result.value.admins;
      } else {
        unavailableSchoolDatabases++;

        this.logger.error(
          'Unable to retrieve user counts from a school database.',
          result.reason instanceof Error
            ? result.reason.stack
            : String(result.reason),
        );
      }
    }

    const [activeSchools, pendingSchools, suspendedSchools, pausedSchools] =
      await Promise.all([
        this.masterPrisma.db.orm.public.School.where({
          status: 'ACTIVE',
        }).aggregate((aggregate) => ({ total: aggregate.count() })),

        this.masterPrisma.db.orm.public.School.where({
          status: 'PENDING',
        }).aggregate((aggregate) => ({ total: aggregate.count() })),

        this.masterPrisma.db.orm.public.School.where({
          status: 'SUSPENDED',
        }).aggregate((aggregate) => ({ total: aggregate.count() })),

        this.masterPrisma.db.orm.public.School.where({
          status: 'PAUSED',
        }).aggregate((aggregate) => ({ total: aggregate.count() })),
      ]);

    return {
      schoolsSigned: schools.length,
      activeSchools: activeSchools.total,
      pendingSchools: pendingSchools.total,
      suspendedSchools: suspendedSchools.total,
      pausedSchools: pausedSchools.total,

      ...totals,

      provisionedSchoolDatabases: provisionedSchools.length,
      successfulSchoolDatabases,
      unavailableSchoolDatabases,

      isUserCountComplete: unavailableSchoolDatabases === 0,
    };
  }
}
