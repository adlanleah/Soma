import { JwtService } from '@nestjs/jwt';
import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
import { TenantConnectionService } from '../../database/tenant-connection/tenant-connection.service';
import { LoginDto } from './dto/login.dto';
import { SuperAdminLoginDto } from './dto/super-admin-login.dto';
import { ActivateAccountDto } from './dto/activate-account.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { JwtPayload } from '../../common/interfaces/jwt-payload';
import { MasterAuditService } from '../audit/master-audit.service';
import { TenantAuditService } from '../audit/tenant-audit.service';
interface AuthRequestContext {
    ipAddress?: string;
    userAgent?: string;
}
export declare class AuthService {
    private masterPrisma;
    private tenantConnection;
    private jwtService;
    private masterAudit;
    private tenantAudit;
    constructor(masterPrisma: MasterPrismaService, tenantConnection: TenantConnectionService, jwtService: JwtService, masterAudit: MasterAuditService, tenantAudit: TenantAuditService);
    activateAccount(dto: ActivateAccountDto, context?: AuthRequestContext): Promise<{
        message: string;
        user: {
            id: string;
            firstName: string;
            lastName: string;
            email: string;
            role: "ADMIN";
            adminLevel: "PRINCIPAL";
        };
        school: {
            name: string;
            schoolCode: string;
        };
    }>;
    login(dto: LoginDto, context?: AuthRequestContext): Promise<{
        accessToken: string;
        refreshToken: string;
        user: {
            id: string;
            firstName: string;
            lastName: string;
            email: string;
            role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
            adminLevel: "PRINCIPAL" | "STAFF" | "ACADEMIC" | null;
        };
        school: {
            name: string;
            schoolCode: string;
        };
    }>;
    validateUserFromPayload(payload: JwtPayload): Promise<JwtPayload>;
    getProfile(payload: JwtPayload): Promise<{
        user: {
            id: string;
            firstName: string;
            lastName: string;
            email: string;
            role: "SUPER_ADMIN";
            adminLevel: null;
        };
        school: null;
    } | {
        user: {
            id: string;
            firstName: string;
            lastName: string;
            email: string;
            role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
            adminLevel: "PRINCIPAL" | "STAFF" | "ACADEMIC" | null;
        };
        school: {
            name: string;
            schoolCode: string;
        };
    }>;
    superAdminLogin(dto: SuperAdminLoginDto, context?: AuthRequestContext): Promise<{
        accessToken: string;
        refreshToken: string;
        user: {
            id: string;
            name: string;
            email: string;
            role: string;
        };
    }>;
    changePassword(dto: ChangePasswordDto, payload: JwtPayload, context?: AuthRequestContext): Promise<{
        message: string;
    }>;
}
export {};
