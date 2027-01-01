import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
import { TenantConnectionService } from '../../database/tenant-connection/tenant-connection.service';
import { SchoolProvisionerService } from '../schools/school-provisioner/school-provisioner.service';
import { CreateSchoolDto } from './dto/create-school.dto';
import { UpdateSchoolDto } from './dto/update-school.dto';
import { UpdateSchoolAdminDto } from './dto/update-school-admin.dto';
import { EmailService } from '../notifications/email/email.service';
import { RequestAdminEmailChangeDto } from './dto/request-admin-email-change.dto';
import { VerifyAdminEmailChangeDto } from './dto/verify-admin-email-change.dto';
import { JwtPayload } from '../../common/interfaces/jwt-payload';
export declare class SchoolsService {
    private readonly prisma;
    private readonly provisioner;
    private readonly tenantConnection;
    private readonly emailService;
    private readonly logger;
    constructor(prisma: MasterPrismaService, provisioner: SchoolProvisionerService, tenantConnection: TenantConnectionService, emailService: EmailService);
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
        createdAt: Date;
        schoolCode: string;
        adminEmail: string;
        adminFirstName: string;
        adminLastName: string;
        adminPhone: string;
        dbName: string | null;
        emailPrefix: string;
        schemaName: string;
        tenancyMode: "SCHEMA" | "DATABASE";
        updatedAt: Date;
    }[]>;
    update(schoolId: string, dto: UpdateSchoolDto): Promise<{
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
        createdAt: Date;
        schoolCode: string;
        adminEmail: string;
        adminFirstName: string;
        adminLastName: string;
        adminPhone: string;
        dbName: string | null;
        emailPrefix: string;
        schemaName: string;
        tenancyMode: "SCHEMA" | "DATABASE";
        updatedAt: Date;
    }>;
    findOne(schoolId: string): Promise<{
        school: {
            id: string;
            name: string;
            schoolCode: string;
            country: string;
            city: string;
            address: string;
            phone: string;
            website: string | null;
            plan: "STARTER" | "GROWTH" | "ENTERPRISE";
            status: "PENDING" | "ACTIVE" | "SUSPENDED" | "PAUSED";
            createdAt: Date;
        };
        principal: null;
        principalIssue: string;
        tenantDatabase: {
            available: boolean;
        };
        userCounts: null;
    } | {
        school: {
            id: string;
            name: string;
            schoolCode: string;
            country: string;
            city: string;
            address: string;
            phone: string;
            website: string | null;
            plan: "STARTER" | "GROWTH" | "ENTERPRISE";
            status: "PENDING" | "ACTIVE" | "SUSPENDED" | "PAUSED";
            createdAt: Date;
        };
        principal: {
            id: string;
            firstName: string;
            lastName: string;
            email: string;
            status: string;
            adminLevel: string;
            title: string | null;
        } | null;
        principalIssue: string | null;
        tenantDatabase: {
            available: boolean;
        };
        userCounts: {
            students: number;
            teachers: number;
            parents: number;
            admins: number;
            total: number;
        };
    }>;
    updateSchoolAdmin(schoolId: string, adminId: string, dto: UpdateSchoolAdminDto): Promise<{
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        status: string;
        adminLevel: "PRINCIPAL" | "STAFF" | "ACADEMIC";
        title: string | null;
        message: string;
    }>;
    findSchoolAdmins(schoolId: string): Promise<{
        schoolId: string;
        schoolName: string;
        schoolCode: string;
        administrators: {
            id: string;
            firstName: string;
            lastName: string;
            email: string;
            status: string;
            adminLevel: "PRINCIPAL" | "STAFF" | "ACADEMIC" | null;
            title: string | null;
        }[];
        total: number;
    }>;
    requestAdminEmailChange(schoolId: string, adminId: string, dto: RequestAdminEmailChangeDto, actor: JwtPayload): Promise<{
        message: string;
        currentEmail: string;
        newEmail: string;
        expiresAt: Date;
    }>;
    verifyAdminEmailChange(dto: VerifyAdminEmailChangeDto): Promise<{
        message: string;
        oldEmail: string;
        newEmail: string;
        schoolCode: string;
    }>;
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
        createdAt: Date;
        schoolCode: string;
        adminEmail: string;
        adminFirstName: string;
        adminLastName: string;
        adminPhone: string;
        dbName: string | null;
        emailPrefix: string;
        schemaName: string;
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
