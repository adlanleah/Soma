import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
import { TenantConnectionService } from '../../database/tenant-connection/tenant-connection.service';
import { EmailService } from '../../modules/notifications/email/email.service';
import { JwtPayload } from '../../common/interfaces/jwt-payload';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { CreateStudentDto } from './dto/create-student.dto';
import { CreateParentDto } from './dto/create-parent.dto';
import { BulkImportDto } from './dto/bulk-import.dto';

import {
  generateUserEmail,
  generateStudentCode,
  generateTempPassword,
} from '../../shared/utils/generate-email';

@Injectable()
export class UsersService {
  constructor(
    private readonly masterPrisma: MasterPrismaService,
    private readonly tenantConnection: TenantConnectionService,
    private readonly emailService: EmailService,
  ) {}

  private async getSchool(schoolCode: string) {
    if (!schoolCode) {
      throw new BadRequestException('School context is missing');
    }

    const school = await this.masterPrisma.db.orm.public.School.where({
      schoolCode,
    }).first();

    if (!school) {
      throw new NotFoundException('School not found');
    }

    if (school.status !== 'ACTIVE') {
      throw new BadRequestException('This school is not active');
    }

    if (!school.dbName) {
      throw new BadRequestException(
        'This school has no configured tenant database',
      );
    }

    return {
      ...school,
      dbName: school.dbName,
    };
  }

  async createTeacher(admin: JwtPayload, dto: CreateTeacherDto) {
    const school = await this.getSchool(admin.schoolCode);
    const tenantClient = await this.tenantConnection.getClient({
      dbName: school.dbName,
    });

    const email = generateUserEmail(
      dto.firstName,
      dto.lastName,
      school.emailPrefix,
    );

    const tempPassword = generateTempPassword();
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const existing = await tenantClient.orm.public.User.where({
      email,
    }).first();

    if (existing) {
      throw new BadRequestException(
        'A user with this generated email already exists',
      );
    }

    const user = await tenantClient.orm.public.User.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      email,
      passwordHash,
      role: 'TEACHER',
      status: 'pending',
      teacherProfile: (relation) => relation.create({}),
    });

    await this.emailService.sendWelcomeEmail({
      toEmail: email,
      firstName: dto.firstName,
      role: 'TEACHER',
      tempPassword,
      schoolName: school.name,
      schoolCode: school.schoolCode,
    });

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      status: user.status,
    };
  }

  async createStudent(admin: JwtPayload, dto: CreateStudentDto) {
    const school = await this.getSchool(admin.schoolCode);
    const tenantClient = await this.tenantConnection.getClient({
      dbName: school.dbName,
    });

    if (dto.classId) {
      const cohort = await tenantClient.orm.public.Cohort.whereUnique({
        id: dto.classId,
      }).first();

      if (!cohort) {
        throw new NotFoundException('Selected cohort not found');
      }
    }

    const email = generateUserEmail(
      dto.firstName,
      dto.lastName,
      school.emailPrefix,
    );

    const tempPassword = generateTempPassword();
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    const studentCode = generateStudentCode(school.emailPrefix);

    const existing = await tenantClient.orm.public.User.where({
      email,
    }).first();

    if (existing) {
      throw new BadRequestException(
        'A user with this generated email already exists',
      );
    }

    const user = await tenantClient.orm.public.User.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      email,
      passwordHash,
      role: 'STUDENT',
      status: 'pending',
      studentProfile: (relation) =>
        relation.create({
          grade: dto.grade,
          ageGroup: dto.ageGroup,
          studentCode,
          classId: dto.classId,
        }),
    });

    await this.emailService.sendWelcomeEmail({
      toEmail: email,
      firstName: dto.firstName,
      role: 'STUDENT',
      tempPassword,
      schoolName: school.name,
      schoolCode: school.schoolCode,
    });

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      status: user.status,
      studentCode,
    };
  }

  async createParent(admin: JwtPayload, dto: CreateParentDto) {
    const school = await this.getSchool(admin.schoolCode);
    const tenantClient = await this.tenantConnection.getClient({
      dbName: school.dbName,
    });

    const student = await tenantClient.orm.public.User.whereUnique({
      id: dto.studentId,
    }).first();

    if (!student || student.role !== 'STUDENT') {
      throw new BadRequestException('Linked student not found');
    }

    const studentProfile = await tenantClient.orm.public.StudentProfile.where({
      userId: student.id,
    }).first();

    if (!studentProfile) {
      throw new BadRequestException('Linked student not found');
    }

    const email = generateUserEmail(
      dto.firstName,
      dto.lastName,
      school.emailPrefix,
    );

    const tempPassword = generateTempPassword();
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const existing = await tenantClient.orm.public.User.where({
      email,
    }).first();

    if (existing) {
      throw new BadRequestException(
        'A user with this generated email already exists',
      );
    }

    const user = await tenantClient.orm.public.User.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      email,
      passwordHash,
      role: 'PARENT',
      status: 'pending',
      parentLinks: (relation) =>
        relation.create({
          studentId: dto.studentId,
        }),
    });

    await this.emailService.sendWelcomeEmail({
      toEmail: email,
      firstName: dto.firstName,
      role: 'PARENT',
      tempPassword,
      schoolName: school.name,
      schoolCode: school.schoolCode,
    });

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      status: user.status,
      linkedStudent: {
        id: student.id,
        name: `${student.firstName} ${student.lastName}`,
        studentCode: studentProfile.studentCode,
      },
    };
  }

  async bulkImport(admin: JwtPayload, dto: BulkImportDto) {
    const school = await this.getSchool(admin.schoolCode);
    const tenantClient = await this.tenantConnection.getClient({
      dbName: school.dbName,
    });

    const results: Array<{
      row: number;
      status: 'created' | 'failed';
      email?: string;
      error?: string;
    }> = [];

    const studentEmailToUserId = new Map<string, string>();

    for (let i = 0; i < dto.users.length; i++) {
      const row = dto.users[i];

      try {
        const email = generateUserEmail(
          row.firstName,
          row.lastName,
          school.emailPrefix,
        );

        const tempPassword = generateTempPassword();
        const passwordHash = await bcrypt.hash(tempPassword, 10);

        const existing = await tenantClient.orm.public.User.where({
          email,
        }).first();

        if (existing) {
          results.push({
            row: i,
            status: 'failed',
            email,
            error: 'Email already exists',
          });

          continue;
        }

        if (row.role === 'TEACHER') {
          await tenantClient.orm.public.User.create({
            firstName: row.firstName,
            lastName: row.lastName,
            email,
            passwordHash,
            role: 'TEACHER',
            status: 'pending',
            teacherProfile: (relation) => relation.create({}),
          });

          await this.emailService.sendWelcomeEmail({
            toEmail: email,
            firstName: row.firstName,
            role: 'TEACHER',
            tempPassword,
            schoolName: school.name,
            schoolCode: school.schoolCode,
          });

          results.push({
            row: i,
            status: 'created',
            email,
          });

          continue;
        }

        if (row.role === 'STUDENT') {
          if (!row.grade || !row.ageGroup) {
            results.push({
              row: i,
              status: 'failed',
              error: 'grade and ageGroup are required for students',
            });

            continue;
          }

          const studentCode = generateStudentCode(school.emailPrefix);

          const user = await tenantClient.orm.public.User.create({
            firstName: row.firstName,
            lastName: row.lastName,
            email,
            passwordHash,
            role: 'STUDENT',
            status: 'pending',
            studentProfile: (relation) =>
              relation.create({
                grade: row.grade!,
                ageGroup: row.ageGroup!,
                studentCode,
              }),
          });

          studentEmailToUserId.set(email.toLowerCase(), user.id);

          await this.emailService.sendWelcomeEmail({
            toEmail: email,
            firstName: row.firstName,
            role: 'STUDENT',
            tempPassword,
            schoolName: school.name,
            schoolCode: school.schoolCode,
          });

          results.push({
            row: i,
            status: 'created',
            email,
          });

          continue;
        }

        if (row.role === 'PARENT') {
          if (!row.linkedStudentEmail) {
            results.push({
              row: i,
              status: 'failed',
              error: 'linkedStudentEmail is required for parents',
            });

            continue;
          }

          const studentId = studentEmailToUserId.get(
            row.linkedStudentEmail.trim().toLowerCase(),
          );

          if (!studentId) {
            results.push({
              row: i,
              status: 'failed',
              error: `Student with email ${row.linkedStudentEmail} was not found in this import batch`,
            });

            continue;
          }

          await tenantClient.orm.public.User.create({
            firstName: row.firstName,
            lastName: row.lastName,
            email,
            passwordHash,
            role: 'PARENT',
            status: 'pending',
            parentLinks: (relation) =>
              relation.create({
                studentId,
              }),
          });

          await this.emailService.sendWelcomeEmail({
            toEmail: email,
            firstName: row.firstName,
            role: 'PARENT',
            tempPassword,
            schoolName: school.name,
            schoolCode: school.schoolCode,
          });

          results.push({
            row: i,
            status: 'created',
            email,
          });
        }
      } catch (err) {
        results.push({
          row: i,
          status: 'failed',
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }

    const created = results.filter(
      (result) => result.status === 'created',
    ).length;

    const failed = results.filter(
      (result) => result.status === 'failed',
    ).length;

    return {
      total: dto.users.length,
      created,
      failed,
      results,
    };
  }

  async findAll(admin: JwtPayload) {
    const school = await this.getSchool(admin.schoolCode);
    const tenantClient = await this.tenantConnection.getClient({
      dbName: school.dbName,
    });

    const users = await tenantClient.orm.public.User.where({}).all();

    users.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return Promise.all(
      users.map(async (user) => {
        const [studentProfile, teacherProfile, adminProfile] =
          await Promise.all([
            tenantClient.orm.public.StudentProfile.where({
              userId: user.id,
            }).first(),
            tenantClient.orm.public.TeacherProfile.where({
              userId: user.id,
            }).first(),
            tenantClient.orm.public.AdminProfile.where({
              userId: user.id,
            }).first(),
          ]);

        return {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role,
          status: user.status,
          createdAt: user.createdAt,
          studentProfile: studentProfile
            ? {
                grade: studentProfile.grade,
                ageGroup: studentProfile.ageGroup,
                studentCode: studentProfile.studentCode,
                classId: studentProfile.classId,
              }
            : null,
          teacherProfile: teacherProfile
            ? {
                id: teacherProfile.id,
              }
            : null,
          adminProfile: adminProfile
            ? {
                adminLevel: adminProfile.adminLevel,
                title: adminProfile.title,
              }
            : null,
        };
      }),
    );
  }
}
