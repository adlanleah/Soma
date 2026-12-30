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
    private handleProvisioningFailure;
    create(dto: CreateSchoolDto): Promise<{
        id: string;
        name: string;
        schoolCode: string;
        plan: "STARTER" | "GROWTH" | "ENTERPRISE";
        status: "PENDING" | "ACTIVE" | "SUSPENDED" | "PAUSED";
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
    resendPrincipalInvitation(schoolId: string): Promise<{
        schoolId: string;
        schoolCode: string;
        principalEmail: string;
        invitation: {
            activationUrl: string;
            expiresAt: Date;
            status: string;
        };
    }>;
    pauseSchool(schoolId: string): Promise<{
        id: string;
        name: string;
        schoolCode: string;
        status: "PENDING" | "ACTIVE" | "SUSPENDED" | "PAUSED";
        message: string;
    }>;
    reactivateSchool(schoolId: string): Promise<{
        id: string;
        name: string;
        schoolCode: string;
        status: "PENDING" | "ACTIVE" | "SUSPENDED" | "PAUSED";
        message: string;
    }>;
    retryProvisioning(schoolId: string): Promise<{
        id: string;
        name: string;
        schoolCode: string;
        status: "PENDING" | "ACTIVE" | "SUSPENDED" | "PAUSED";
        plan: "STARTER" | "GROWTH" | "ENTERPRISE";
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
        id: string;
        address: string;
        city: string;
        country: string;
        name: string;
        phone: string;
        plan: "STARTER" | "GROWTH" | "ENTERPRISE";
        slug: string;
        status: "PENDING" | "ACTIVE" | "SUSPENDED" | "PAUSED";
        website: string | null;
        adminEmail: string;
        adminFirstName: string;
        adminLastName: string;
        adminPhone: string;
        createdAt: Date;
        dbName: string | null;
        emailPrefix: string;
        schemaName: string;
        schoolCode: string;
        tenancyMode: "SCHEMA" | "DATABASE";
        updatedAt: Date;
    }[]>;
    findByCode(schoolCode: string): Promise<{
        id: string;
        address: string;
        city: string;
        country: string;
        name: string;
        phone: string;
        plan: "STARTER" | "GROWTH" | "ENTERPRISE";
        slug: string;
        status: "PENDING" | "ACTIVE" | "SUSPENDED" | "PAUSED";
        website: string | null;
        adminEmail: string;
        adminFirstName: string;
        adminLastName: string;
        adminPhone: string;
        createdAt: Date;
        dbName: string | null;
        emailPrefix: string;
        schemaName: string;
        schoolCode: string;
        tenancyMode: "SCHEMA" | "DATABASE";
        updatedAt: Date;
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
        pausedSchools: number;
    }>;
}
