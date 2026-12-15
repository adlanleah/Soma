import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
import { TenantConnectionService } from '../../database/tenant-connection/tenant-connection.service';
import { JwtPayload } from '../../common/interfaces/jwt-payload';
import { CreateCohortDto } from './dto/create-cohort.dto';

@Injectable()
export class CohortsService {
  constructor(
    private readonly masterPrisma: MasterPrismaService,
    private readonly tenantConnection: TenantConnectionService,
  ) {}

  private async getTenantClient(schoolCode: string) {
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

    return this.tenantConnection.getClient({
      dbName: school.dbName,
    });
  }

  async create(admin: JwtPayload, dto: CreateCohortDto) {
    const tenantClient = await this.getTenantClient(admin.schoolCode);

    return tenantClient.orm.public.Cohort.create({
      name: dto.name,
      endDate: new Date(dto.endDate),
    });
  }

  async findAll(admin: JwtPayload) {
    const tenantClient = await this.getTenantClient(admin.schoolCode);

    const cohorts = await tenantClient.orm.public.Cohort.where({}).all();

    const sortedCohorts = cohorts.sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );

    return Promise.all(
      sortedCohorts.map(async (cohort) => {
        const [students, courses] = await Promise.all([
          tenantClient.orm.public.StudentProfile.where({
            classId: cohort.id,
          }).all(),
          tenantClient.orm.public.Course.where({ cohortId: cohort.id }).all(),
        ]);

        return {
          ...cohort,
          students,
          courses,
        };
      }),
    );
  }

  async findOne(admin: JwtPayload, id: string) {
    const tenantClient = await this.getTenantClient(admin.schoolCode);

    const cohort = await tenantClient.orm.public.Cohort.whereUnique({
      id,
    }).first();

    if (!cohort) {
      throw new NotFoundException('Cohort not found');
    }

    const [students, courses] = await Promise.all([
      tenantClient.orm.public.StudentProfile.where({
        classId: cohort.id,
      }).all(),
      tenantClient.orm.public.Course.where({ cohortId: cohort.id }).all(),
    ]);

    const studentsWithUsers = await Promise.all(
      students.map(async (student) => {
        const user = await tenantClient.orm.public.User.whereUnique({
          id: student.userId,
        }).first();

        return {
          ...student,
          user,
        };
      }),
    );

    return {
      ...cohort,
      students: studentsWithUsers,
      courses,
    };
  }
}
