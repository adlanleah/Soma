import type { Request } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { SuperAdminLoginDto } from './dto/super-admin-login.dto';
import { ActivateAccountDto } from './dto/activate-account.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import * as jwtPayload from '../../common/interfaces/jwt-payload';
export declare class AuthController {
    private authService;
    constructor(authService: AuthService);
    activateAccount(dto: ActivateAccountDto, request: Request): Promise<{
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
    login(dto: LoginDto, request: Request): Promise<{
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
    superAdminLogin(dto: SuperAdminLoginDto, request: Request): Promise<{
        accessToken: string;
        refreshToken: string;
        user: {
            id: string;
            name: string;
            email: string;
            role: string;
        };
    }>;
    changePassword(dto: ChangePasswordDto, user: jwtPayload.JwtPayload, request: Request): Promise<{
        message: string;
    }>;
    me(user: jwtPayload.JwtPayload): Promise<{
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
}
