import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
import { TenantConnectionService } from '../../database/tenant-connection/tenant-connection.service';
import { JwtPayload } from '../../common/interfaces/jwt-payload';
import { CreateCourseDto } from './dto/create-course.dto';

@Injectable()
export class CoursesService {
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

  async create(admin: JwtPayload, dto: CreateCourseDto) {
    const tenantClient = await this.getTenantClient(admin.schoolCode);

    if (dto.cohortId) {
      const cohort = await tenantClient.orm.public.Cohort.whereUnique({
        id: dto.cohortId,
      }).first();

      if (!cohort) {
        throw new NotFoundException('Cohort not found');
      }
    }

    return tenantClient.orm.public.Course.create({
      name: dto.name,
      description: dto.description,
      cohortId: dto.cohortId,
    });
  }

  async findAll(admin: JwtPayload) {
    const tenantClient = await this.getTenantClient(admin.schoolCode);

    const courses = await tenantClient.orm.public.Course.where({}).all();

    const sortedCourses = courses.sort((a, b) => a.name.localeCompare(b.name));

    return Promise.all(
      sortedCourses.map(async (course) => {
        const cohort = course.cohortId
          ? await tenantClient.orm.public.Cohort.whereUnique({
              id: course.cohortId,
            }).first()
          : null;

        return {
          ...course,
          cohort,
        };
      }),
    );
  }
}
