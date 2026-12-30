import { SchoolsService } from './schools.service';
import { CreateSchoolDto } from './dto/create-school.dto';
export declare class SchoolsController {
    private readonly schoolsService;
    constructor(schoolsService: SchoolsService);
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
    retryProvisioning(id: string): Promise<{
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
    resendPrincipalInvitation(id: string): Promise<{
        schoolId: string;
        schoolCode: string;
        principalEmail: string;
        invitation: {
            activationUrl: string;
            expiresAt: Date;
            status: string;
        };
    }>;
    pauseSchool(id: string): Promise<{
        id: string;
        name: string;
        schoolCode: string;
        status: "PENDING" | "ACTIVE" | "SUSPENDED" | "PAUSED";
        message: string;
    }>;
    reactivateSchool(id: string): Promise<{
        id: string;
        name: string;
        schoolCode: string;
        status: "PENDING" | "ACTIVE" | "SUSPENDED" | "PAUSED";
        message: string;
    }>;
}
