import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
import { TenantConnectionService } from '../../database/tenant-connection/tenant-connection.service';
import { SchoolProvisionerService } from '../schools/school-provisioner/school-provisioner.service';
import { CreateSchoolDto } from './dto/create-school.dto';
export declare class SchoolsService {
    private readonly prisma;
    private readonly provisioner;
    private readonly tenantConnection;
    private readonly logger;
    constructor(prisma: MasterPrismaService, provisioner: SchoolProvisionerService, tenantConnection: TenantConnectionService);
    private get masterPrisma();
    private slugify;
    private generateDatabaseName;
    private getFrontendUrl;
    private createActivationUrl;
    private generateUniqueSchoolCode;
    private createPrincipalInvitation;
    private ensurePrincipalAccount;
    create(dto: CreateSchoolDto): Promise<{
        id: string;
        name: string;
        schoolCode: string;
        plan: import(".prisma/master-client/client").$Enums.SchoolPlan;
        status: import(".prisma/master-client/client").$Enums.SchoolStatus;
        admin: {
            firstName: string;
            lastName: string;
            email: string;
            role: string;
            adminLevel: string;
            accountStatus: string;
        };
        invitation: {
            activationUrl: string;
            expiresAt: Date;
            status: string;
        } | null;
    }>;
    retryProvisioning(schoolId: string): Promise<{
        id: string;
        name: string;
        schoolCode: string;
        status: import(".prisma/master-client/client").$Enums.SchoolStatus;
        plan: import(".prisma/master-client/client").$Enums.SchoolPlan;
        admin: {
            firstName: string;
            lastName: string;
            email: string;
            role: string;
            adminLevel: string;
            accountStatus: string;
        };
        invitation: {
            activationUrl: string;
            expiresAt: Date;
            status: string;
        } | null;
    }>;
    findAll(): Promise<{
        name: string;
        id: string;
        status: import(".prisma/master-client/client").$Enums.SchoolStatus;
        createdAt: Date;
        updatedAt: Date;
        dbName: string | null;
        schoolCode: string;
        slug: string;
        emailPrefix: string;
        country: string;
        city: string;
        address: string;
        phone: string;
        website: string | null;
        plan: import(".prisma/master-client/client").$Enums.SchoolPlan;
        tenancyMode: import(".prisma/master-client/client").$Enums.TenancyMode;
        schemaName: string;
        adminFirstName: string;
        adminLastName: string;
        adminEmail: string;
        adminPhone: string;
    }[]>;
    findByCode(schoolCode: string): Promise<{
        name: string;
        id: string;
        status: import(".prisma/master-client/client").$Enums.SchoolStatus;
        createdAt: Date;
        updatedAt: Date;
        dbName: string | null;
        schoolCode: string;
        slug: string;
        emailPrefix: string;
        country: string;
        city: string;
        address: string;
        phone: string;
        website: string | null;
        plan: import(".prisma/master-client/client").$Enums.SchoolPlan;
        tenancyMode: import(".prisma/master-client/client").$Enums.TenancyMode;
        schemaName: string;
        adminFirstName: string;
        adminLastName: string;
        adminEmail: string;
        adminPhone: string;
    } | null>;
    getDashboardSummary(): Promise<{
        provisionedSchoolDatabases: number;
        successfulSchoolDatabases: number;
        unavailableSchoolDatabases: number;
        isUserCountComplete: boolean;
        students: number;
        teachers: number;
        parents: number;
        admins: number;
        schoolsSigned: number;
        activeSchools: number;
        pendingSchools: number;
        suspendedSchools: number;
    }>;
}
