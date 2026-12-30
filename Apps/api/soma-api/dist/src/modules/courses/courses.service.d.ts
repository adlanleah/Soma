import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
import { TenantConnectionService } from '../../database/tenant-connection/tenant-connection.service';
import { JwtPayload } from '../../common/interfaces/jwt-payload';
import { CreateCourseDto } from './dto/create-course.dto';
export declare class CoursesService {
    private readonly masterPrisma;
    private readonly tenantConnection;
    constructor(masterPrisma: MasterPrismaService, tenantConnection: TenantConnectionService);
    private getTenantClient;
    create(admin: JwtPayload, dto: CreateCourseDto): Promise<{
        id: string;
        name: string;
        description: string | null;
        cohortId: string | null;
    }>;
    findAll(admin: JwtPayload): Promise<{
        cohort: {
            id: string;
            name: string;
            createdAt: Date;
            endDate: Date;
        } | null;
        id: string;
        name: string;
        description: string | null;
        cohortId: string | null;
    }[]>;
}
