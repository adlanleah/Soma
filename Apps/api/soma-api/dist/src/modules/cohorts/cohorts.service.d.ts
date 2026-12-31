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
            classId: string | null;
            grade: string;
            ageGroup: string;
            studentCode: string;
        }[];
        courses: {
            id: string;
            name: string;
            cohortId: string | null;
            description: string | null;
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
                tokenVersion: number;
                role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
                firstName: string;
                lastName: string;
            } | null;
            id: string;
            userId: string;
            classId: string | null;
            grade: string;
            ageGroup: string;
            studentCode: string;
        }[];
        courses: {
            id: string;
            name: string;
            cohortId: string | null;
            description: string | null;
        }[];
        id: string;
        name: string;
        createdAt: Date;
        endDate: Date;
    }>;
}
