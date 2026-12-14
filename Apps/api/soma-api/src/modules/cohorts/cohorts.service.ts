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
    private masterPrisma: MasterPrismaService,
    private tenantConnection: TenantConnectionService,
  ) {}

  private async getTenantClient(schoolCode: string) {
    if (!schoolCode) {
      throw new BadRequestException('School context is missing');
    }

    const school = await this.masterPrisma.school.findUnique({
      where: { schoolCode },
    });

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

    return tenantClient.cohort.create({
      data: {
        name: dto.name,
        endDate: new Date(dto.endDate),
      },
    });
  }

  async findAll(admin: JwtPayload) {
    const tenantClient = await this.getTenantClient(admin.schoolCode);

    return tenantClient.cohort.findMany({
      include: {
        students: true,
        courses: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(admin: JwtPayload, id: string) {
    const tenantClient = await this.getTenantClient(admin.schoolCode);

    const cohort = await tenantClient.cohort.findUnique({
      where: { id },
      include: {
        students: {
          include: {
            user: true,
          },
        },
        courses: true,
      },
    });

    if (!cohort) {
      throw new NotFoundException('Cohort not found');
    }

    return cohort;
  }
}
