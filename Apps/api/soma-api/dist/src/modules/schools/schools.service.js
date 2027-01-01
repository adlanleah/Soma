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
var SchoolsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SchoolsService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const bcrypt = __importStar(require("bcrypt"));
const master_prisma_service_1 = require("../../database/master-prisma/master-prisma.service");
const tenant_connection_service_1 = require("../../database/tenant-connection/tenant-connection.service");
const school_provisioner_service_1 = require("../schools/school-provisioner/school-provisioner.service");
const email_service_1 = require("../notifications/email/email.service");
let SchoolsService = SchoolsService_1 = class SchoolsService {
    prisma;
    provisioner;
    tenantConnection;
    emailService;
    logger = new common_1.Logger(SchoolsService_1.name);
    constructor(prisma, provisioner, tenantConnection, emailService) {
        this.prisma = prisma;
        this.provisioner = provisioner;
        this.tenantConnection = tenantConnection;
        this.emailService = emailService;
    }
    get masterPrisma() {
        return this.prisma;
    }
    slugify(name) {
        return name
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
    }
    generateDatabaseName(slug) {
        const safeSlug = slug.replace(/-/g, '_').slice(0, 58);
        return `soma_${safeSlug}`;
    }
    getFrontendUrl() {
        return (process.env.FRONTEND_URL || 'http://localhost:4200').replace(/\/+$/, '');
    }
    createActivationUrl(schoolCode, rawToken) {
        return (`${this.getFrontendUrl()}/activate-account` +
            `?schoolCode=${encodeURIComponent(schoolCode)}` +
            `&token=${encodeURIComponent(rawToken)}`);
    }
    async generateUniqueSchoolCode(name) {
        const prefix = name
            .toUpperCase()
            .replace(/[^A-Z]/g, '')
            .slice(0, 4) || 'SOMA';
        for (let attempt = 0; attempt < 20; attempt++) {
            const number = Math.floor(1000 + Math.random() * 9000);
            const schoolCode = `${prefix}-${number}`;
            const existing = await this.masterPrisma.db.orm.public.School.where({
                schoolCode,
            }).first();
            if (!existing) {
                return schoolCode;
            }
        }
        throw new common_1.BadRequestException('Unable to generate a unique school code. Please try again.');
    }
    async createPrincipalInvitation(dbName, schoolCode, adminFirstName, adminLastName, adminEmail) {
        const tenant = await this.tenantConnection.getClient({ dbName });
        const rawToken = (0, crypto_1.randomBytes)(32).toString('hex');
        const tokenHash = (0, crypto_1.createHash)('sha256').update(rawToken).digest('hex');
        const initialPassword = (0, crypto_1.randomBytes)(32).toString('hex');
        const passwordHash = await bcrypt.hash(initialPassword, 12);
        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
        await tenant.orm.public.User.create({
            firstName: adminFirstName,
            lastName: adminLastName,
            email: adminEmail.trim().toLowerCase(),
            passwordHash,
            role: 'ADMIN',
            status: 'pending',
            adminProfile: (relation) => relation.create({
                adminLevel: 'PRINCIPAL',
                title: 'Principal',
            }),
            invitations: (relation) => relation.create({
                tokenHash,
                expiresAt,
            }),
        });
        return {
            activationUrl: this.createActivationUrl(schoolCode, rawToken),
            expiresAt,
        };
    }
    async ensurePrincipalAccount(dbName, schoolCode, adminFirstName, adminLastName, adminEmail) {
        const tenant = await this.tenantConnection.getClient({ dbName });
        const normalizedEmail = adminEmail.trim().toLowerCase();
        const existingPrincipal = await tenant.orm.public.User.where({
            email: normalizedEmail,
        }).first();
        if (!existingPrincipal) {
            const invitation = await this.createPrincipalInvitation(dbName, schoolCode, adminFirstName, adminLastName, normalizedEmail);
            return {
                accountStatus: 'pending',
                invitation,
            };
        }
        if (existingPrincipal.role !== 'ADMIN') {
            throw new common_1.ConflictException('The principal email already belongs to a non-administrator account. Manual review is required.');
        }
        const adminProfile = await tenant.orm.public.AdminProfile.where({
            userId: existingPrincipal.id,
        }).first();
        if (!adminProfile || adminProfile.adminLevel !== 'PRINCIPAL') {
            throw new common_1.ConflictException('An administrator account exists for this email, but it is not configured as a principal. Manual review is required.');
        }
        if (existingPrincipal.status === 'active') {
            return {
                accountStatus: 'active',
                invitation: null,
            };
        }
        if (existingPrincipal.status !== 'pending') {
            throw new common_1.ConflictException(`The existing principal account has status "${existingPrincipal.status}". Manual review is required.`);
        }
        const rawToken = (0, crypto_1.randomBytes)(32).toString('hex');
        const tokenHash = (0, crypto_1.createHash)('sha256').update(rawToken).digest('hex');
        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
        await tenant.transaction(async (tx) => {
            await tx.orm.public.UserInvitation.where({
                userId: existingPrincipal.id,
                usedAt: null,
            }).updateAll({
                usedAt: new Date(),
            });
            await tx.orm.public.UserInvitation.create({
                userId: existingPrincipal.id,
                tokenHash,
                expiresAt,
            });
        });
        return {
            accountStatus: 'pending',
            invitation: {
                activationUrl: this.createActivationUrl(schoolCode, rawToken),
                expiresAt,
            },
        };
    }
    async handleProvisioningFailure(schoolId, schoolName, operation, error) {
        this.logger.error(`School ${operation} failed for ${schoolName}`, error instanceof Error ? error.stack : String(error));
        try {
            const suspended = await this.masterPrisma.db.orm.public.School.where({
                id: schoolId,
            }).update({
                status: 'SUSPENDED',
            });
            if (!suspended) {
                throw new Error('School record could not be updated to SUSPENDED.');
            }
        }
        catch (statusError) {
            this.logger.error(`Failed to mark school ${schoolName} as SUSPENDED after ${operation} failure.`, statusError instanceof Error ? statusError.stack : String(statusError));
        }
    }
    async create(dto) {
        const name = dto.name.trim();
        const country = dto.country.trim();
        const city = dto.city.trim();
        const address = dto.address.trim();
        const phone = dto.phone.trim();
        const adminFirstName = dto.adminFirstName.trim();
        const adminLastName = dto.adminLastName.trim();
        const adminEmail = dto.adminEmail.trim().toLowerCase();
        const adminPhone = dto.adminPhone.trim();
        const slug = this.slugify(name);
        if (!slug) {
            throw new common_1.BadRequestException('Please provide a valid school name.');
        }
        const emailPrefix = slug.replace(/-/g, '').slice(0, 20);
        const dbName = this.generateDatabaseName(slug);
        const existingSchools = await this.masterPrisma.db.orm.public.School.where({}).all();
        const schoolAlreadyExists = existingSchools.some((existingSchool) => existingSchool.name.toLowerCase() === name.toLowerCase() ||
            existingSchool.slug === slug ||
            existingSchool.emailPrefix === emailPrefix ||
            existingSchool.dbName === dbName);
        if (schoolAlreadyExists) {
            throw new common_1.BadRequestException('A school with this name or identifier already exists.');
        }
        const schoolCode = await this.generateUniqueSchoolCode(name);
        const school = await this.masterPrisma.db.orm.public.School.create({
            name,
            slug,
            schoolCode,
            emailPrefix,
            country,
            city,
            address,
            phone,
            website: dto.website?.trim() || null,
            plan: dto.plan,
            status: 'PENDING',
            tenancyMode: 'DATABASE',
            dbName,
            schemaName: 'public',
            adminFirstName,
            adminLastName,
            adminEmail,
            adminPhone,
        });
        try {
            await this.provisioner.provisionDatabase(dbName);
            this.logger.log(`Database provisioned for ${school.name}`);
            const principal = await this.ensurePrincipalAccount(dbName, schoolCode, adminFirstName, adminLastName, adminEmail);
            const activated = await this.masterPrisma.db.orm.public.School.where({
                id: school.id,
            }).update({
                status: 'ACTIVE',
            });
            if (!activated) {
                throw new Error('School record could not be activated.');
            }
            this.logger.log(`School ${activated.name} successfully provisioned (${activated.schoolCode})`);
            return {
                id: activated.id,
                name: activated.name,
                schoolCode: activated.schoolCode,
                plan: activated.plan,
                status: activated.status,
                admin: {
                    firstName: activated.adminFirstName,
                    lastName: activated.adminLastName,
                    email: activated.adminEmail,
                    role: 'ADMIN',
                    adminLevel: 'PRINCIPAL',
                    accountStatus: principal.accountStatus,
                },
                invitation: principal.invitation
                    ? {
                        activationUrl: principal.invitation.activationUrl,
                        expiresAt: principal.invitation.expiresAt,
                        status: 'PENDING',
                    }
                    : null,
            };
        }
        catch (error) {
            await this.handleProvisioningFailure(school.id, school.name, 'creation', error);
            if (error instanceof common_1.ConflictException) {
                throw error;
            }
            throw new common_1.ServiceUnavailableException('The school record was saved, but its database or principal account setup failed. Please retry provisioning.');
        }
    }
    async resendPrincipalInvitation(schoolId) {
        const school = await this.masterPrisma.db.orm.public.School.whereUnique({
            id: schoolId,
        }).first();
        if (!school) {
            throw new common_1.NotFoundException('School not found.');
        }
        if (school.status !== 'ACTIVE' || !school.dbName || !school.adminEmail) {
            throw new common_1.BadRequestException('The school must be active and have principal details configured.');
        }
        const tenant = await this.tenantConnection.getClient({
            dbName: school.dbName,
        });
        const normalizedEmail = school.adminEmail.trim().toLowerCase();
        const principal = await tenant.orm.public.User.where({
            email: normalizedEmail,
        }).first();
        if (!principal || principal.role !== 'ADMIN') {
            throw new common_1.NotFoundException('Principal account not found.');
        }
        if (principal.status !== 'pending') {
            throw new common_1.ConflictException('The principal account is not pending activation.');
        }
        const adminProfile = await tenant.orm.public.AdminProfile.where({
            userId: principal.id,
        }).first();
        if (!adminProfile || adminProfile.adminLevel !== 'PRINCIPAL') {
            throw new common_1.ConflictException('The account is not configured as the school principal.');
        }
        const rawToken = (0, crypto_1.randomBytes)(32).toString('hex');
        const tokenHash = (0, crypto_1.createHash)('sha256').update(rawToken).digest('hex');
        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
        await tenant.transaction(async (tx) => {
            await tx.orm.public.UserInvitation.where({
                userId: principal.id,
                usedAt: null,
            }).updateAll({
                usedAt: new Date(),
            });
            await tx.orm.public.UserInvitation.create({
                userId: principal.id,
                tokenHash,
                expiresAt,
            });
        });
        this.logger.log(`Principal invitation regenerated for school ${school.schoolCode}.`);
        return {
            schoolId: school.id,
            schoolCode: school.schoolCode,
            principalEmail: normalizedEmail,
            invitation: {
                activationUrl: this.createActivationUrl(school.schoolCode, rawToken),
                expiresAt,
                status: 'PENDING',
            },
        };
    }
    async pauseSchool(schoolId) {
        const school = await this.masterPrisma.db.orm.public.School.whereUnique({
            id: schoolId,
        }).first();
        if (!school) {
            throw new common_1.NotFoundException('School not found.');
        }
        if (school.status !== 'ACTIVE') {
            throw new common_1.BadRequestException('Only active schools can be paused.');
        }
        const paused = await this.masterPrisma.db.orm.public.School.where({
            id: school.id,
        }).update({
            status: 'PAUSED',
        });
        if (!paused) {
            throw new common_1.BadRequestException('School could not be paused.');
        }
        this.logger.warn(`School paused by Super Admin: ${paused.name}`);
        return {
            id: paused.id,
            name: paused.name,
            schoolCode: paused.schoolCode,
            status: paused.status,
            message: 'School paused successfully. Its database and data have been preserved.',
        };
    }
    async reactivateSchool(schoolId) {
        const school = await this.masterPrisma.db.orm.public.School.whereUnique({
            id: schoolId,
        }).first();
        if (!school) {
            throw new common_1.NotFoundException('School not found.');
        }
        if (school.status !== 'PAUSED') {
            throw new common_1.BadRequestException('Only manually paused schools can be reactivated.');
        }
        if (!school.dbName || !school.adminEmail) {
            throw new common_1.BadRequestException('School database or principal details are missing.');
        }
        try {
            await this.provisioner.verifyDatabaseExists(school.dbName);
            const reactivated = await this.masterPrisma.db.orm.public.School.where({
                id: school.id,
            }).update({
                status: 'ACTIVE',
            });
            if (!reactivated) {
                throw new Error('School record could not be reactivated.');
            }
            this.logger.log(`School reactivated: ${reactivated.name}`);
            return {
                id: reactivated.id,
                name: reactivated.name,
                schoolCode: reactivated.schoolCode,
                status: reactivated.status,
                message: 'School reactivated successfully.',
            };
        }
        catch (error) {
            this.logger.error(`Failed to reactivate school ${school.name}: ${String(error)}`);
            throw new common_1.ServiceUnavailableException('School reactivation failed. The school remains paused and its data has been preserved.');
        }
    }
    async retryProvisioning(schoolId) {
        const school = await this.masterPrisma.db.orm.public.School.whereUnique({
            id: schoolId,
        }).first();
        if (!school) {
            throw new common_1.NotFoundException('School not found.');
        }
        if (school.status === 'ACTIVE') {
            throw new common_1.BadRequestException('This school is already active.');
        }
        if (school.status === 'PAUSED') {
            throw new common_1.BadRequestException('This school is manually paused. Use the reactivate action instead of retrying provisioning.');
        }
        if (!school.dbName || !school.adminEmail) {
            throw new common_1.BadRequestException('School database or principal details are missing.');
        }
        try {
            await this.provisioner.provisionDatabase(school.dbName);
            this.logger.log(`Database verified for ${school.name}`);
            const principal = await this.ensurePrincipalAccount(school.dbName, school.schoolCode, school.adminFirstName, school.adminLastName, school.adminEmail);
            const activated = await this.masterPrisma.db.orm.public.School.where({
                id: school.id,
            }).update({
                status: 'ACTIVE',
            });
            if (!activated) {
                throw new Error('School record could not be activated.');
            }
            this.logger.log(`School recovery completed: ${activated.name}`);
            return {
                id: activated.id,
                name: activated.name,
                schoolCode: activated.schoolCode,
                status: activated.status,
                plan: activated.plan,
                admin: {
                    firstName: activated.adminFirstName,
                    lastName: activated.adminLastName,
                    email: activated.adminEmail,
                    role: 'ADMIN',
                    adminLevel: 'PRINCIPAL',
                    accountStatus: principal.accountStatus,
                },
                invitation: principal.invitation
                    ? {
                        activationUrl: principal.invitation.activationUrl,
                        expiresAt: principal.invitation.expiresAt,
                        status: 'PENDING',
                    }
                    : null,
            };
        }
        catch (error) {
            await this.handleProvisioningFailure(school.id, school.name, 'recovery', error);
            if (error instanceof common_1.ConflictException) {
                throw error;
            }
            throw new common_1.ServiceUnavailableException('School recovery failed. The existing school and tenant data have been preserved.');
        }
    }
    async findAll() {
        const schools = await this.masterPrisma.db.orm.public.School.where({}).all();
        schools.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return schools;
    }
    async update(schoolId, dto) {
        const school = await this.masterPrisma.db.orm.public.School.whereUnique({
            id: schoolId,
        }).first();
        if (!school) {
            throw new common_1.NotFoundException('School not found.');
        }
        const updates = {};
        if (dto.name !== undefined) {
            const name = dto.name.trim();
            const existingSchools = await this.masterPrisma.db.orm.public.School.where({}).all();
            const duplicate = existingSchools.some((existing) => existing.id !== schoolId &&
                existing.name.toLowerCase() === name.toLowerCase());
            if (duplicate) {
                throw new common_1.ConflictException('Another school already uses this name.');
            }
            updates.name = name;
        }
        if (dto.country !== undefined)
            updates.country = dto.country.trim();
        if (dto.city !== undefined)
            updates.city = dto.city.trim();
        if (dto.address !== undefined)
            updates.address = dto.address.trim();
        if (dto.phone !== undefined)
            updates.phone = dto.phone.trim();
        if (dto.website !== undefined) {
            updates.website = dto.website.trim() || null;
        }
        if (dto.plan !== undefined) {
            updates.plan = dto.plan;
        }
        if (Object.keys(updates).length === 0) {
            throw new common_1.BadRequestException('No school changes were provided.');
        }
        const updated = await this.masterPrisma.db.orm.public.School.where({
            id: schoolId,
        }).update(updates);
        if (!updated) {
            throw new common_1.BadRequestException('School details could not be updated.');
        }
        this.logger.log(`School details updated: ${updated.name} (${updated.schoolCode})`);
        return updated;
    }
    async findOne(schoolId) {
        const school = await this.masterPrisma.db.orm.public.School.whereUnique({
            id: schoolId,
        }).first();
        if (!school) {
            throw new common_1.NotFoundException('School not found.');
        }
        const schoolDetails = {
            id: school.id,
            name: school.name,
            schoolCode: school.schoolCode,
            country: school.country,
            city: school.city,
            address: school.address,
            phone: school.phone,
            website: school.website,
            plan: school.plan,
            status: school.status,
            createdAt: school.createdAt,
        };
        if (!school.dbName) {
            return {
                school: schoolDetails,
                principal: null,
                principalIssue: 'TENANT_DATABASE_NOT_CONFIGURED',
                tenantDatabase: { available: false },
                userCounts: null,
            };
        }
        try {
            const tenant = await this.tenantConnection.getClient({
                dbName: school.dbName,
            });
            const [students, teachers, parents, admins, principalProfiles] = await Promise.all([
                tenant.orm.public.User.where({ role: 'STUDENT' }).aggregate((aggregate) => ({ total: aggregate.count() })),
                tenant.orm.public.User.where({ role: 'TEACHER' }).aggregate((aggregate) => ({ total: aggregate.count() })),
                tenant.orm.public.User.where({ role: 'PARENT' }).aggregate((aggregate) => ({ total: aggregate.count() })),
                tenant.orm.public.User.where({ role: 'ADMIN' }).aggregate((aggregate) => ({ total: aggregate.count() })),
                tenant.orm.public.AdminProfile.where({
                    adminLevel: 'PRINCIPAL',
                }).all(),
            ]);
            let principal = null;
            let principalIssue = null;
            if (principalProfiles.length === 0) {
                principalIssue = 'NO_PRINCIPAL_FOUND';
            }
            else if (principalProfiles.length > 1) {
                principalIssue = 'MULTIPLE_PRINCIPALS_FOUND';
                this.logger.error(`Multiple principal profiles found for school ${school.schoolCode}.`);
            }
            else {
                const principalUser = await tenant.orm.public.User.whereUnique({
                    id: principalProfiles[0].userId,
                }).first();
                if (!principalUser || principalUser.role !== 'ADMIN') {
                    principalIssue = 'PRINCIPAL_ACCOUNT_NOT_FOUND';
                }
                else {
                    principal = {
                        id: principalUser.id,
                        firstName: principalUser.firstName,
                        lastName: principalUser.lastName,
                        email: principalUser.email,
                        status: principalUser.status,
                        adminLevel: principalProfiles[0].adminLevel,
                        title: principalProfiles[0].title,
                    };
                }
            }
            const userCounts = {
                students: students.total,
                teachers: teachers.total,
                parents: parents.total,
                admins: admins.total,
                total: students.total + teachers.total + parents.total + admins.total,
            };
            return {
                school: schoolDetails,
                principal,
                principalIssue,
                tenantDatabase: { available: true },
                userCounts,
            };
        }
        catch (error) {
            this.logger.error(`Unable to retrieve details for school ${school.schoolCode}.`, error instanceof Error ? error.stack : String(error));
            return {
                school: schoolDetails,
                principal: null,
                principalIssue: 'TENANT_DATABASE_UNAVAILABLE',
                tenantDatabase: { available: false },
                userCounts: null,
            };
        }
    }
    async updateSchoolAdmin(schoolId, adminId, dto) {
        const school = await this.masterPrisma.db.orm.public.School.whereUnique({
            id: schoolId,
        }).first();
        if (!school) {
            throw new common_1.NotFoundException('School not found.');
        }
        if (!school.dbName) {
            throw new common_1.ServiceUnavailableException('The school database is not configured.');
        }
        const tenant = await this.tenantConnection.getClient({
            dbName: school.dbName,
        });
        const user = await tenant.orm.public.User.whereUnique({
            id: adminId,
        }).first();
        if (!user || user.role !== 'ADMIN') {
            throw new common_1.NotFoundException('School administrator not found.');
        }
        const profile = await tenant.orm.public.AdminProfile.where({
            userId: adminId,
        }).first();
        if (!profile) {
            throw new common_1.ConflictException('Administrator profile is missing. Manual review is required.');
        }
        const firstName = dto.firstName !== undefined ? dto.firstName.trim() : user.firstName;
        const lastName = dto.lastName !== undefined ? dto.lastName.trim() : user.lastName;
        if (!firstName || !lastName) {
            throw new common_1.BadRequestException('Administrator names cannot be empty.');
        }
        if (dto.adminLevel !== undefined &&
            profile.adminLevel === 'PRINCIPAL' &&
            dto.adminLevel !== 'PRINCIPAL') {
            throw new common_1.BadRequestException('Transfer principal responsibility before changing the current principal level.');
        }
        if (dto.adminLevel === 'PRINCIPAL' && profile.adminLevel !== 'PRINCIPAL') {
            const existingPrincipals = await tenant.orm.public.AdminProfile.where({
                adminLevel: 'PRINCIPAL',
            }).all();
            const anotherPrincipal = existingPrincipals.some((item) => item.userId !== adminId);
            if (anotherPrincipal) {
                throw new common_1.ConflictException('This school already has a principal. Transfer responsibility instead.');
            }
        }
        const hasChanges = dto.firstName !== undefined ||
            dto.lastName !== undefined ||
            dto.title !== undefined ||
            dto.adminLevel !== undefined;
        if (!hasChanges) {
            throw new common_1.BadRequestException('No administrator changes were provided.');
        }
        const profileUpdates = {};
        if (dto.title !== undefined) {
            profileUpdates.title = dto.title.trim() || null;
        }
        if (dto.adminLevel !== undefined) {
            profileUpdates.adminLevel = dto.adminLevel;
        }
        const updated = await tenant.transaction(async (tx) => {
            const updatedUser = await tx.orm.public.User.where({
                id: adminId,
            }).update({
                firstName,
                lastName,
            });
            if (!updatedUser) {
                throw new common_1.NotFoundException('Administrator account could not be updated.');
            }
            let updatedProfile = profile;
            if (Object.keys(profileUpdates).length > 0) {
                const result = await tx.orm.public.AdminProfile.where({
                    userId: adminId,
                }).update(profileUpdates);
                if (!result) {
                    throw new common_1.NotFoundException('Administrator profile could not be updated.');
                }
                updatedProfile = result;
            }
            return {
                user: updatedUser,
                profile: updatedProfile,
            };
        });
        if (profile.adminLevel === 'PRINCIPAL' || dto.adminLevel === 'PRINCIPAL') {
            await this.masterPrisma.db.orm.public.School.where({
                id: schoolId,
            }).update({
                adminFirstName: firstName,
                adminLastName: lastName,
                adminEmail: user.email,
            });
        }
        this.logger.log(`Administrator updated for school ${school.schoolCode}: ${user.email}`);
        return {
            id: updated.user.id,
            firstName: updated.user.firstName,
            lastName: updated.user.lastName,
            email: updated.user.email,
            status: updated.user.status,
            adminLevel: updated.profile.adminLevel,
            title: updated.profile.title,
            message: 'Administrator updated successfully.',
        };
    }
    async findSchoolAdmins(schoolId) {
        const school = await this.masterPrisma.db.orm.public.School.whereUnique({
            id: schoolId,
        }).first();
        if (!school) {
            throw new common_1.NotFoundException('School not found.');
        }
        if (!school.dbName) {
            throw new common_1.ServiceUnavailableException('The school database is not configured.');
        }
        const tenant = await this.tenantConnection.getClient({
            dbName: school.dbName,
        });
        const users = await tenant.orm.public.User.where({
            role: 'ADMIN',
        }).all();
        const administrators = await Promise.all(users.map(async (user) => {
            const profile = await tenant.orm.public.AdminProfile.where({
                userId: user.id,
            }).first();
            return {
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                status: user.status,
                adminLevel: profile?.adminLevel ?? null,
                title: profile?.title ?? null,
            };
        }));
        return {
            schoolId: school.id,
            schoolName: school.name,
            schoolCode: school.schoolCode,
            administrators,
            total: administrators.length,
        };
    }
    async requestAdminEmailChange(schoolId, adminId, dto, actor) {
        const school = await this.masterPrisma.db.orm.public.School.whereUnique({
            id: schoolId,
        }).first();
        if (!school) {
            throw new common_1.NotFoundException('School not found.');
        }
        if (!school.dbName) {
            throw new common_1.ServiceUnavailableException('The school database is not configured.');
        }
        const tenant = await this.tenantConnection.getClient({
            dbName: school.dbName,
        });
        const user = await tenant.orm.public.User.whereUnique({
            id: adminId,
        }).first();
        if (!user || user.role !== 'ADMIN') {
            throw new common_1.NotFoundException('School administrator not found.');
        }
        const profile = await tenant.orm.public.AdminProfile.where({
            userId: adminId,
        }).first();
        if (!profile) {
            throw new common_1.ConflictException('Administrator profile is missing. Manual review is required.');
        }
        const newEmail = dto.newEmail.trim().toLowerCase();
        if (newEmail === user.email.toLowerCase()) {
            throw new common_1.BadRequestException('The new email is already assigned to this administrator.');
        }
        const existingUser = await tenant.orm.public.User.where({
            email: newEmail,
        }).first();
        if (existingUser) {
            throw new common_1.ConflictException('This email address is already in use by another school account.');
        }
        const token = (0, crypto_1.randomBytes)(32).toString('hex');
        const tokenHash = (0, crypto_1.createHash)('sha256').update(token).digest('hex');
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
        await tenant.transaction(async (tx) => {
            await tx.orm.public.AdminEmailChange.where({
                userId: adminId,
                usedAt: null,
            }).updateAll({
                usedAt: now,
            });
            console.log('[EMAIL CHANGE REQUEST]', {
                adminId,
                userId: user.id,
                schoolCode: school.schoolCode,
            });
            await tx.orm.public.AdminEmailChange.create({
                userId: adminId,
                newEmail,
                tokenHash,
                expiresAt,
            });
        });
        const frontendUrl = (process.env.FRONTEND_URL ?? 'http://localhost:4200').replace(/\/+$/, '');
        const verificationUrl = new URL('/verify-admin-email-change', `${frontendUrl}/`);
        verificationUrl.searchParams.set('schoolCode', school.schoolCode);
        verificationUrl.searchParams.set('token', token);
        await this.emailService.sendAdminEmailChangeVerification({
            toEmail: newEmail,
            firstName: user.firstName,
            schoolName: school.name,
            schoolCode: school.schoolCode,
            verificationUrl: verificationUrl.toString(),
            expiresAt,
        });
        await this.prisma.db.orm.public.AuditLog.create({
            actorId: actor.sub,
            actorEmail: actor.email,
            actorRole: actor.role,
            schoolCode: school.schoolCode,
            action: 'ADMIN_EMAIL_CHANGE_REQUESTED',
            resource: 'ADMIN',
            resourceId: adminId,
            metadata: {
                oldEmail: user.email,
                newEmail,
            },
        });
        this.logger.log(`Admin email change verification requested for ${school.schoolCode}: ${user.email} -> ${newEmail}`);
        return {
            message: 'Email change verification has been requested.',
            currentEmail: user.email,
            newEmail,
            expiresAt,
        };
    }
    async verifyAdminEmailChange(dto) {
        const schoolCode = dto.schoolCode.trim().toUpperCase();
        const tokenHash = (0, crypto_1.createHash)('sha256').update(dto.token).digest('hex');
        const school = await this.masterPrisma.db.orm.public.School.where({
            schoolCode,
        }).first();
        if (!school || school.status !== 'ACTIVE' || !school.dbName) {
            throw new common_1.NotFoundException('Invalid verification request.');
        }
        const tenant = await this.tenantConnection.getClient({
            dbName: school.dbName,
        });
        const emailChange = await tenant.orm.public.AdminEmailChange.where({
            tokenHash,
        }).first();
        if (!emailChange || emailChange.usedAt) {
            throw new common_1.BadRequestException('This verification link is invalid or has already been used.');
        }
        const now = new Date();
        if (emailChange.expiresAt.getTime() <= now.getTime()) {
            throw new common_1.BadRequestException('This verification link has expired. Request a new one.');
        }
        console.log('[EMAIL CHANGE VERIFY]', {
            emailChangeUserId: emailChange.userId,
            schoolCode: school.schoolCode,
        });
        const user = await tenant.orm.public.User.where({
            id: emailChange.userId,
        }).first();
        this.logger.log(`Email verification account lookup: ${JSON.stringify({
            schoolCode: school.schoolCode,
            userId: emailChange.userId,
            userFound: !!user,
            role: user?.role ?? null,
            status: user?.status ?? null,
        })}`);
        if (!user ||
            user.role !== 'ADMIN' ||
            String(user.status).toLowerCase() !== 'active') {
            throw new common_1.NotFoundException('The administrator account is no longer available.');
        }
        const profile = await tenant.orm.public.AdminProfile.where({
            userId: user.id,
        }).first();
        if (!profile) {
            throw new common_1.ConflictException('Administrator profile is missing. Manual review is required.');
        }
        const existingUser = await tenant.orm.public.User.where({
            email: emailChange.newEmail,
        }).first();
        if (existingUser && existingUser.id !== user.id) {
            throw new common_1.ConflictException('This email address is already in use.');
        }
        const oldEmail = user.email;
        const newEmail = emailChange.newEmail;
        await tenant.transaction(async (tx) => {
            const updatedUser = await tx.orm.public.User.where({
                id: user.id,
            }).update({
                email: newEmail,
                tokenVersion: user.tokenVersion + 1,
            });
            if (!updatedUser) {
                throw new common_1.NotFoundException('Administrator account could not be updated.');
            }
            await tx.orm.public.AdminEmailChange.where({
                userId: user.id,
                usedAt: null,
            }).updateAll({
                usedAt: now,
            });
        });
        if (profile.adminLevel === 'PRINCIPAL') {
            const updatedSchool = await this.masterPrisma.db.orm.public.School.where({
                id: school.id,
            }).update({
                adminEmail: newEmail,
            });
            if (!updatedSchool) {
                this.logger.error(`CRITICAL: Tenant email changed to ${newEmail}, but master school email synchronization failed for ${school.schoolCode}.`);
                throw new common_1.ServiceUnavailableException('The email was verified, but school contact synchronization requires administrative attention.');
            }
        }
        await this.prisma.db.orm.public.AuditLog.create({
            actorId: 'SYSTEM',
            actorEmail: 'system@soma.local',
            actorRole: 'SYSTEM',
            schoolCode: school.schoolCode,
            action: 'ADMIN_EMAIL_CHANGED',
            resource: 'ADMIN',
            resourceId: user.id,
            metadata: {
                oldEmail,
                newEmail,
                verifiedVia: 'email-link',
            },
        });
        this.logger.log(`Administrator email changed for ${school.schoolCode}: ${oldEmail} -> ${newEmail}`);
        return {
            message: 'Administrator email verified and updated successfully.',
            oldEmail,
            newEmail,
            schoolCode: school.schoolCode,
        };
    }
    async findByCode(schoolCode) {
        return this.masterPrisma.db.orm.public.School.where({
            schoolCode: schoolCode.trim().toUpperCase(),
        }).first();
    }
    async getDashboardSummary() {
        const schools = await this.masterPrisma.db.orm.public.School.where({}).all();
        const provisionedSchools = schools.filter((school) => typeof school.dbName === 'string' && school.dbName.trim().length > 0);
        const results = await Promise.allSettled(provisionedSchools.map(async (school) => {
            const tenant = await this.tenantConnection.getClient({
                dbName: school.dbName,
            });
            const [students, teachers, parents, admins] = await Promise.all([
                tenant.orm.public.User.where({ role: 'STUDENT' }).aggregate((aggregate) => ({ total: aggregate.count() })),
                tenant.orm.public.User.where({ role: 'TEACHER' }).aggregate((aggregate) => ({ total: aggregate.count() })),
                tenant.orm.public.User.where({ role: 'PARENT' }).aggregate((aggregate) => ({ total: aggregate.count() })),
                tenant.orm.public.User.where({ role: 'ADMIN' }).aggregate((aggregate) => ({ total: aggregate.count() })),
            ]);
            return {
                students: students.total,
                teachers: teachers.total,
                parents: parents.total,
                admins: admins.total,
            };
        }));
        const totals = {
            students: 0,
            teachers: 0,
            parents: 0,
            admins: 0,
        };
        let successfulSchoolDatabases = 0;
        let unavailableSchoolDatabases = 0;
        for (const result of results) {
            if (result.status === 'fulfilled') {
                successfulSchoolDatabases++;
                totals.students += result.value.students;
                totals.teachers += result.value.teachers;
                totals.parents += result.value.parents;
                totals.admins += result.value.admins;
            }
            else {
                unavailableSchoolDatabases++;
                this.logger.error('Unable to retrieve user counts from a school database.', result.reason instanceof Error
                    ? result.reason.stack
                    : String(result.reason));
            }
        }
        const [activeSchools, pendingSchools, suspendedSchools, pausedSchools] = await Promise.all([
            this.masterPrisma.db.orm.public.School.where({
                status: 'ACTIVE',
            }).aggregate((aggregate) => ({ total: aggregate.count() })),
            this.masterPrisma.db.orm.public.School.where({
                status: 'PENDING',
            }).aggregate((aggregate) => ({ total: aggregate.count() })),
            this.masterPrisma.db.orm.public.School.where({
                status: 'SUSPENDED',
            }).aggregate((aggregate) => ({ total: aggregate.count() })),
            this.masterPrisma.db.orm.public.School.where({
                status: 'PAUSED',
            }).aggregate((aggregate) => ({ total: aggregate.count() })),
        ]);
        return {
            schoolsSigned: schools.length,
            activeSchools: activeSchools.total,
            pendingSchools: pendingSchools.total,
            suspendedSchools: suspendedSchools.total,
            pausedSchools: pausedSchools.total,
            ...totals,
            provisionedSchoolDatabases: provisionedSchools.length,
            successfulSchoolDatabases,
            unavailableSchoolDatabases,
            isUserCountComplete: unavailableSchoolDatabases === 0,
        };
    }
};
exports.SchoolsService = SchoolsService;
exports.SchoolsService = SchoolsService = SchoolsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [master_prisma_service_1.MasterPrismaService,
        school_provisioner_service_1.SchoolProvisionerService,
        tenant_connection_service_1.TenantConnectionService,
        email_service_1.EmailService])
], SchoolsService);
//# sourceMappingURL=schools.service.js.map