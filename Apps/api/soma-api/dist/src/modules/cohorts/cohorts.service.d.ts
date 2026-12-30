import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
import { TenantConnectionService } from '../../database/tenant-connection/tenant-connection.service';
import { JwtPayload } from '../../common/interfaces/jwt-payload';
import { CreateCohortDto } from './dto/create-cohort.dto';
export declare class CohortsService {
    private readonly masterPrisma;
    private readonly tenantConnection;
    constructor(masterPrisma: MasterPrismaService, tenantConnection: TenantConnectionService);
    private getTenantClient;
    create(admin: JwtPayload, dto: CreateCohortDto): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        endDate: Date;
    }>;
    findAll(admin: JwtPayload): Promise<{
        students: {
            id: string;
            userId: string;
            ageGroup: string;
            classId: string | null;
            grade: string;
            studentCode: string;
        }[];
        courses: {
            id: string;
            name: string;
            description: string | null;
            cohortId: string | null;
        }[];
        id: string;
        name: string;
        createdAt: Date;
        endDate: Date;
    }[]>;
    findOne(admin: JwtPayload, id: string): Promise<{
        students: {
            user: {
                id: string;
                status: string;
                email: string;
                createdAt: Date;
                updatedAt: Date;
                passwordHash: string;
                firstName: string;
                lastName: string;
                role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
            } | null;
            id: string;
            userId: string;
            ageGroup: string;
            classId: string | null;
            grade: string;
            studentCode: string;
        }[];
        courses: {
            id: string;
            name: string;
            description: string | null;
            cohortId: string | null;
        }[];
        id: string;
        name: string;
        createdAt: Date;
        endDate: Date;
    }>;
}
