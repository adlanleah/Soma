import * as jwtPayload from '../../common/interfaces/jwt-payload';
import { SuperAdminService } from './superadmin.service';
import { CreateSuperAdminDto } from './dto/create-super-admin.dto';
export declare class SuperAdminController {
    private readonly service;
    constructor(service: SuperAdminService);
    create(caller: jwtPayload.JwtPayload, dto: CreateSuperAdminDto): Promise<{
        id: string;
        name: string;
        email: string;
        tempPassword: string;
    }>;
    list(caller: jwtPayload.JwtPayload): Promise<{
        id: string;
        name: string;
        email: string;
        isPrimary: boolean;
        status: "ACTIVE" | "DEACTIVATED";
        mustChangePassword: boolean;
        createdAt: Date;
    }[]>;
    deactivate(caller: jwtPayload.JwtPayload, id: string): Promise<{
        id: string;
        action: "delete" | "deactivate" | "reactivate";
    }>;
    reactivate(caller: jwtPayload.JwtPayload, id: string): Promise<{
        id: string;
        action: "delete" | "deactivate" | "reactivate";
    }>;
    remove(caller: jwtPayload.JwtPayload, id: string): Promise<{
        id: string;
        action: "delete" | "deactivate" | "reactivate";
    }>;
}
