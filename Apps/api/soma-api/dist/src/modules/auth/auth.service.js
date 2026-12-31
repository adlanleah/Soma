"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const bcrypt = __importStar(require("bcrypt"));
const node_crypto_1 = require("node:crypto");
const master_prisma_service_1 = require("../../database/master-prisma/master-prisma.service");
const tenant_connection_service_1 = require("../../database/tenant-connection/tenant-connection.service");
const master_audit_service_1 = require("../audit/master-audit.service");
const tenant_audit_service_1 = require("../audit/tenant-audit.service");
let AuthService = class AuthService {
    masterPrisma;
    tenantConnection;
    jwtService;
    masterAudit;
    tenantAudit;
    constructor(masterPrisma, tenantConnection, jwtService, masterAudit, tenantAudit) {
        this.masterPrisma = masterPrisma;
        this.tenantConnection = tenantConnection;
        this.jwtService = jwtService;
        this.masterAudit = masterAudit;
        this.tenantAudit = tenantAudit;
    }
    async activateAccount(dto, context = {}) {
        const schoolCode = dto.schoolCode.trim().toUpperCase();
        const school = await this.masterPrisma.db.orm.public.School.where({
            schoolCode,
        }).first();
        if (!school || school.status !== 'ACTIVE' || !school.dbName) {
            throw new common_1.UnauthorizedException('Invalid or expired activation invitation.');
        }
        const tokenHash = (0, node_crypto_1.createHash)('sha256').update(dto.token).digest('hex');
        const tenant = await this.tenantConnection.getClient({
            dbName: school.dbName,
        });
        const invitation = await tenant.orm.public.UserInvitation.where({
            tokenHash,
        }).first();
        if (!invitation ||
            invitation.usedAt !== null ||
            new Date(invitation.expiresAt).getTime() <= Date.now()) {
            throw new common_1.UnauthorizedException('Invalid or expired activation invitation.');
        }
        const user = await tenant.orm.public.User.whereUnique({
            id: invitation.userId,
        }).first();
        if (!user || user.status !== 'pending' || user.role !== 'ADMIN') {
            throw new common_1.UnauthorizedException('Invalid or expired activation invitation.');
        }
        const adminProfile = await tenant.orm.public.AdminProfile.where({
            userId: user.id,
        }).first();
        if (!adminProfile || adminProfile.adminLevel !== 'PRINCIPAL') {
            throw new common_1.UnauthorizedException('Invalid or expired activation invitation.');
        }
        const passwordHash = await bcrypt.hash(dto.password, 12);
        const now = new Date();
        await tenant.transaction(async (tx) => {
            const consumedCount = await tx.orm.public.UserInvitation.where({
                id: invitation.id,
                usedAt: null,
            }).updateAndCount({ usedAt: now });
            if (consumedCount !== 1) {
                throw new common_1.UnauthorizedException('This activation invitation has already been used.');
            }
            const activatedUser = await tx.orm.public.User.where({
                id: user.id,
                status: 'pending',
                role: 'ADMIN',
            }).update({
                passwordHash,
                status: 'active',
            });
            if (!activatedUser) {
                throw new common_1.UnauthorizedException('This account cannot be activated.');
            }
        });
        await this.tenantAudit.record(school.dbName, {
            actorId: user.id,
            actorEmail: user.email,
            actorRole: user.role,
            action: 'ACCOUNT_ACTIVATED',
            resource: 'USER',
            resourceId: user.id,
            metadata: {
                adminLevel: adminProfile.adminLevel,
                schoolCode: school.schoolCode,
            },
            ipAddress: context.ipAddress,
            userAgent: context.userAgent,
        });
        return {
            message: 'Account activated successfully. You can now sign in.',
            user: {
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                role: user.role,
                adminLevel: adminProfile.adminLevel,
            },
            school: {
                name: school.name,
                schoolCode: school.schoolCode,
            },
        };
    }
    async login(dto, context = {}) {
        const normalizedEmail = dto.email.trim().toLowerCase();
        const schoolCode = dto.schoolCode.trim().toUpperCase();
        const school = await this.masterPrisma.db.orm.public.School.where({
            schoolCode,
        }).first();
        if (!school || school.status !== 'ACTIVE' || !school.dbName) {
            await this.masterAudit.record({
                actorId: 'unknown',
                actorEmail: normalizedEmail,
                actorRole: 'UNKNOWN',
                action: 'LOGIN_FAILED',
                resource: 'AUTH',
                metadata: {
                    reason: 'SCHOOL_NOT_FOUND_OR_INACTIVE',
                    schoolCode,
                },
                schoolCode,
                ipAddress: context.ipAddress,
                userAgent: context.userAgent,
            });
            throw new common_1.UnauthorizedException('Invalid school code or school is not active');
        }
        const tenantClient = await this.tenantConnection.getClient({
            dbName: school.dbName,
        });
        const user = await tenantClient.orm.public.User.where({
            email: normalizedEmail,
        }).first();
        if (!user) {
            await this.tenantAudit.record(school.dbName, {
                actorId: 'unknown',
                actorEmail: normalizedEmail,
                actorRole: 'UNKNOWN',
                action: 'LOGIN_FAILED',
                resource: 'AUTH',
                metadata: {
                    reason: 'USER_NOT_FOUND',
                    schoolCode: school.schoolCode,
                },
                ipAddress: context.ipAddress,
                userAgent: context.userAgent,
            });
            throw new common_1.UnauthorizedException('Invalid credentials');
        }
        const adminProfile = await tenantClient.orm.public.AdminProfile.where({
            userId: user.id,
        }).first();
        const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
        if (!passwordValid) {
            await this.tenantAudit.record(school.dbName, {
                actorId: user.id,
                actorEmail: user.email,
                actorRole: user.role,
                action: 'LOGIN_FAILED',
                resource: 'AUTH',
                resourceId: user.id,
                metadata: {
                    reason: 'INVALID_PASSWORD',
                    schoolCode: school.schoolCode,
                },
                ipAddress: context.ipAddress,
                userAgent: context.userAgent,
            });
            throw new common_1.UnauthorizedException('Invalid credentials');
        }
        if (user.status !== 'active') {
            await this.tenantAudit.record(school.dbName, {
                actorId: user.id,
                actorEmail: user.email,
                actorRole: user.role,
                action: 'LOGIN_FAILED',
                resource: 'AUTH',
                resourceId: user.id,
                metadata: {
                    reason: 'ACCOUNT_INACTIVE',
                    schoolCode: school.schoolCode,
                },
                ipAddress: context.ipAddress,
                userAgent: context.userAgent,
            });
            throw new common_1.UnauthorizedException('Account is not active yet');
        }
        const payload = {
            sub: user.id,
            email: user.email,
            role: user.role,
            adminLevel: adminProfile?.adminLevel,
            schoolCode: school.schoolCode,
            dbName: school.dbName,
            tokenVersion: user.tokenVersion,
        };
        const accessToken = this.jwtService.sign(payload, {
            expiresIn: '15m',
        });
        const refreshToken = this.jwtService.sign(payload, {
            expiresIn: '7d',
        });
        await this.tenantAudit.record(school.dbName, {
            actorId: user.id,
            actorEmail: user.email,
            actorRole: user.role,
            action: 'LOGIN_SUCCESS',
            resource: 'AUTH',
            resourceId: user.id,
            metadata: {
                schoolCode: school.schoolCode,
                adminLevel: adminProfile?.adminLevel ?? null,
            },
            ipAddress: context.ipAddress,
            userAgent: context.userAgent,
        });
        return {
            accessToken,
            refreshToken,
            user: {
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                role: user.role,
                adminLevel: adminProfile?.adminLevel ?? null,
            },
            school: {
                name: school.name,
                schoolCode: school.schoolCode,
            },
        };
    }
    async validateUserFromPayload(payload) {
        if (payload.role === 'SUPER_ADMIN') {
            const superAdmin = await this.masterPrisma.db.orm.public.SuperAdmin.whereUnique({
                id: payload.sub,
            }).first();
            if (!superAdmin ||
                superAdmin.status !== 'ACTIVE' ||
                superAdmin.email !== payload.email ||
                superAdmin.tokenVersion !== payload.tokenVersion) {
                throw new common_1.UnauthorizedException('User no longer valid');
            }
            return payload;
        }
        if (!payload.schoolCode) {
            throw new common_1.UnauthorizedException('Invalid token payload');
        }
        const school = await this.masterPrisma.db.orm.public.School.where({
            schoolCode: payload.schoolCode,
        }).first();
        if (!school || school.status !== 'ACTIVE' || !school.dbName) {
            throw new common_1.UnauthorizedException('School no longer valid');
        }
        const tenantClient = await this.tenantConnection.getClient({
            dbName: school.dbName,
        });
        const user = await tenantClient.orm.public.User.whereUnique({
            id: payload.sub,
        }).first();
        const adminProfile = user
            ? await tenantClient.orm.public.AdminProfile.where({
                userId: user.id,
            }).first()
            : null;
        if (!user ||
            user.status !== 'active' ||
            user.email !== payload.email ||
            user.role !== payload.role ||
            user.tokenVersion !== payload.tokenVersion ||
            adminProfile?.adminLevel !== payload.adminLevel) {
            throw new common_1.UnauthorizedException('User no longer valid');
        }
        return {
            ...payload,
            dbName: school.dbName,
        };
    }
    async getProfile(payload) {
        if (payload.role === 'SUPER_ADMIN') {
            const sa = await this.masterPrisma.db.orm.public.SuperAdmin.whereUnique({
                id: payload.sub,
            }).first();
            if (!sa || sa.status !== 'ACTIVE' || sa.email !== payload.email) {
                throw new common_1.UnauthorizedException('User no longer valid');
            }
            const [firstName, ...rest] = sa.name.split(' ');
            return {
                user: {
                    id: sa.id,
                    firstName,
                    lastName: rest.join(' '),
                    email: sa.email,
                    role: 'SUPER_ADMIN',
                    adminLevel: null,
                },
                school: null,
            };
        }
        if (!payload.schoolCode) {
            throw new common_1.UnauthorizedException('Invalid token payload');
        }
        const school = await this.masterPrisma.db.orm.public.School.where({
            schoolCode: payload.schoolCode,
        }).first();
        if (!school || school.status !== 'ACTIVE' || !school.dbName) {
            throw new common_1.UnauthorizedException('School no longer valid');
        }
        const tenantClient = await this.tenantConnection.getClient({
            dbName: school.dbName,
        });
        const user = await tenantClient.orm.public.User.whereUnique({
            id: payload.sub,
        }).first();
        const adminProfile = user
            ? await tenantClient.orm.public.AdminProfile.where({
                userId: user.id,
            }).first()
            : null;
        if (!user ||
            user.status !== 'active' ||
            user.email !== payload.email ||
            user.role !== payload.role ||
            adminProfile?.adminLevel !== payload.adminLevel) {
            throw new common_1.UnauthorizedException('User no longer valid');
        }
        return {
            user: {
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                role: user.role,
                adminLevel: adminProfile?.adminLevel ?? null,
            },
            school: {
                name: school.name,
                schoolCode: school.schoolCode,
            },
        };
    }
    async superAdminLogin(dto, context = {}) {
        const normalizedEmail = dto.email.trim().toLowerCase();
        const superAdmin = await this.masterPrisma.db.orm.public.SuperAdmin.where({
            email: normalizedEmail,
        }).first();
        if (!superAdmin) {
            await this.masterAudit.record({
                actorId: 'unknown',
                actorEmail: normalizedEmail,
                actorRole: 'UNKNOWN',
                action: 'LOGIN_FAILED',
                resource: 'AUTH',
                metadata: {
                    reason: 'SUPER_ADMIN_NOT_FOUND',
                },
                ipAddress: context.ipAddress,
                userAgent: context.userAgent,
            });
            throw new common_1.UnauthorizedException('Invalid credentials');
        }
        const passwordValid = await bcrypt.compare(dto.password, superAdmin.passwordHash);
        if (!passwordValid || superAdmin.status !== 'ACTIVE') {
            await this.masterAudit.record({
                actorId: superAdmin.id,
                actorEmail: superAdmin.email,
                actorRole: 'SUPER_ADMIN',
                action: 'LOGIN_FAILED',
                resource: 'AUTH',
                resourceId: superAdmin.id,
                metadata: {
                    reason: !passwordValid ? 'INVALID_PASSWORD' : 'ACCOUNT_INACTIVE',
                },
                ipAddress: context.ipAddress,
                userAgent: context.userAgent,
            });
            throw new common_1.UnauthorizedException('Invalid credentials');
        }
        const payload = {
            sub: superAdmin.id,
            email: superAdmin.email,
            role: 'SUPER_ADMIN',
            schoolCode: '',
            dbName: null,
            tokenVersion: superAdmin.tokenVersion,
        };
        const accessToken = this.jwtService.sign(payload, {
            expiresIn: '15m',
        });
        const refreshToken = this.jwtService.sign(payload, {
            expiresIn: '7d',
        });
        await this.masterAudit.record({
            actorId: superAdmin.id,
            actorEmail: superAdmin.email,
            actorRole: 'SUPER_ADMIN',
            action: 'LOGIN_SUCCESS',
            resource: 'AUTH',
            resourceId: superAdmin.id,
            metadata: {
                role: 'SUPER_ADMIN',
            },
            ipAddress: context.ipAddress,
            userAgent: context.userAgent,
        });
        return {
            accessToken,
            refreshToken,
            user: {
                id: superAdmin.id,
                name: superAdmin.name,
                email: superAdmin.email,
                role: 'SUPER_ADMIN',
            },
        };
    }
    async changePassword(dto, payload, context = {}) {
        if (dto.newPassword !== dto.confirmPassword) {
            throw new common_1.BadRequestException('Password confirmation does not match');
        }
        if (dto.currentPassword === dto.newPassword) {
            throw new common_1.BadRequestException('New password must be different from the current password');
        }
        const passwordHash = await bcrypt.hash(dto.newPassword, 12);
        if (payload.role === 'SUPER_ADMIN') {
            const superAdmin = await this.masterPrisma.db.orm.public.SuperAdmin.whereUnique({
                id: payload.sub,
            }).first();
            if (!superAdmin ||
                superAdmin.status !== 'ACTIVE' ||
                superAdmin.email !== payload.email ||
                superAdmin.tokenVersion !== payload.tokenVersion) {
                throw new common_1.UnauthorizedException('User no longer valid');
            }
            const passwordValid = await bcrypt.compare(dto.currentPassword, superAdmin.passwordHash);
            if (!passwordValid) {
                throw new common_1.UnauthorizedException('Current password is incorrect');
            }
            const updated = await this.masterPrisma.db.orm.public.SuperAdmin.where({
                id: superAdmin.id,
                tokenVersion: superAdmin.tokenVersion,
            }).update({
                passwordHash,
                tokenVersion: superAdmin.tokenVersion + 1,
            });
            if (!updated) {
                throw new common_1.UnauthorizedException('Account changed. Please sign in again.');
            }
            await this.masterAudit.record({
                actorId: superAdmin.id,
                actorEmail: superAdmin.email,
                actorRole: 'SUPER_ADMIN',
                action: 'PASSWORD_CHANGED',
                resource: 'AUTH',
                resourceId: superAdmin.id,
                metadata: {
                    method: 'SELF_SERVICE',
                },
                ipAddress: context.ipAddress,
                userAgent: context.userAgent,
            });
            return {
                message: 'Password changed successfully. Please sign in again.',
            };
        }
        if (!payload.schoolCode) {
            throw new common_1.UnauthorizedException('Invalid token payload');
        }
        const school = await this.masterPrisma.db.orm.public.School.where({
            schoolCode: payload.schoolCode,
        }).first();
        if (!school || school.status !== 'ACTIVE' || !school.dbName) {
            throw new common_1.UnauthorizedException('School no longer valid');
        }
        const tenantClient = await this.tenantConnection.getClient({
            dbName: school.dbName,
        });
        const user = await tenantClient.orm.public.User.whereUnique({
            id: payload.sub,
        }).first();
        if (!user ||
            user.status !== 'active' ||
            user.email !== payload.email ||
            user.role !== payload.role ||
            user.tokenVersion !== payload.tokenVersion) {
            throw new common_1.UnauthorizedException('User no longer valid');
        }
        const passwordValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
        if (!passwordValid) {
            throw new common_1.UnauthorizedException('Current password is incorrect');
        }
        const updated = await tenantClient.orm.public.User.where({
            id: user.id,
            tokenVersion: user.tokenVersion,
        }).update({
            passwordHash,
            tokenVersion: user.tokenVersion + 1,
        });
        if (!updated) {
            throw new common_1.UnauthorizedException('Account changed. Please sign in again.');
        }
        await this.tenantAudit.record(school.dbName, {
            actorId: user.id,
            actorEmail: user.email,
            actorRole: user.role,
            action: 'PASSWORD_CHANGED',
            resource: 'AUTH',
            resourceId: user.id,
            metadata: {
                method: 'SELF_SERVICE',
            },
            ipAddress: context.ipAddress,
            userAgent: context.userAgent,
        });
        return {
            message: 'Password changed successfully. Please sign in again.',
        };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [master_prisma_service_1.MasterPrismaService,
        tenant_connection_service_1.TenantConnectionService,
        jwt_1.JwtService,
        master_audit_service_1.MasterAuditService,
        tenant_audit_service_1.TenantAuditService])
], AuthService);
//# sourceMappingURL=auth.service.js.map