"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CohortsService = void 0;
const common_1 = require("@nestjs/common");
const master_prisma_service_1 = require("../../database/master-prisma/master-prisma.service");
const tenant_connection_service_1 = require("../../database/tenant-connection/tenant-connection.service");
let CohortsService = class CohortsService {
    masterPrisma;
    tenantConnection;
    constructor(masterPrisma, tenantConnection) {
        this.masterPrisma = masterPrisma;
        this.tenantConnection = tenantConnection;
    }
    async getTenantClient(schoolCode) {
        if (!schoolCode) {
            throw new common_1.BadRequestException('School context is missing');
        }
        const school = await this.masterPrisma.school.findUnique({
            where: { schoolCode },
        });
        if (!school) {
            throw new common_1.NotFoundException('School not found');
        }
        if (school.status !== 'ACTIVE') {
            throw new common_1.BadRequestException('This school is not active');
        }
        if (!school.dbName) {
            throw new common_1.BadRequestException('This school has no configured tenant database');
        }
        return this.tenantConnection.getClient({
            dbName: school.dbName,
        });
    }
    async create(admin, dto) {
        const tenantClient = await this.getTenantClient(admin.schoolCode);
        return tenantClient.cohort.create({
            data: {
                name: dto.name,
                endDate: new Date(dto.endDate),
            },
        });
    }
    async findAll(admin) {
        const tenantClient = await this.getTenantClient(admin.schoolCode);
        return tenantClient.cohort.findMany({
            include: {
                students: true,
                courses: true,
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
    }
    async findOne(admin, id) {
        const tenantClient = await this.getTenantClient(admin.schoolCode);
        const cohort = await tenantClient.cohort.findUnique({
            where: { id },
            include: {
                students: {
                    include: {
                        user: true,
                    },
                },
                courses: true,
            },
        });
        if (!cohort) {
            throw new common_1.NotFoundException('Cohort not found');
        }
        return cohort;
    }
};
exports.CohortsService = CohortsService;
exports.CohortsService = CohortsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [master_prisma_service_1.MasterPrismaService,
        tenant_connection_service_1.TenantConnectionService])
], CohortsService);
//# sourceMappingURL=cohorts.service.js.map