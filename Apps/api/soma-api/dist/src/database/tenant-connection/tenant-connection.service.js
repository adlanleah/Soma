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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var TenantConnectionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantConnectionService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const contract_json_1 = __importDefault(require("../../prisma/tenant/contract.json"));
const prisma_runtime_1 = require("../prisma-runtime/prisma-runtime");
let TenantConnectionService = TenantConnectionService_1 = class TenantConnectionService {
    config;
    logger = new common_1.Logger(TenantConnectionService_1.name);
    clients = new Map();
    constructor(config) {
        this.config = config;
    }
    async getClient(ctx) {
        const dbName = ctx.dbName.trim();
        if (!/^[a-z0-9_]+$/.test(dbName)) {
            throw new Error('Invalid tenant database name');
        }
        const existingClient = this.clients.get(dbName);
        if (existingClient) {
            return existingClient;
        }
        const host = this.config.getOrThrow('POSTGRES_HOST');
        const port = this.config.getOrThrow('POSTGRES_PORT');
        const user = this.config.getOrThrow('POSTGRES_USER');
        const password = this.config.getOrThrow('POSTGRES_PASSWORD');
        const connectionUrl = new URL(`postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${dbName}`).toString();
        const clientPromise = (0, prisma_runtime_1.createPrismaRuntime)(contract_json_1.default, connectionUrl);
        this.clients.set(dbName, clientPromise);
        try {
            const client = await clientPromise;
            this.logger.log(`Tenant connection established: ${dbName}`);
            return client;
        }
        catch (error) {
            this.clients.delete(dbName);
            throw error;
        }
    }
    async disconnectTenant(dbName) {
        const clientPromise = this.clients.get(dbName);
        if (!clientPromise) {
            return;
        }
        const client = await clientPromise;
        await client.close();
        this.clients.delete(dbName);
        this.logger.log(`Tenant connection closed: ${dbName}`);
    }
    async onModuleDestroy() {
        await Promise.all([...this.clients.entries()].map(async ([dbName, clientPromise]) => {
            try {
                const client = await clientPromise;
                await client.close();
                this.logger.log(`Disconnected tenant: ${dbName}`);
            }
            catch (error) {
                this.logger.error(`Failed to disconnect tenant: ${dbName}`, error instanceof Error ? error.stack : String(error));
            }
        }));
        this.clients.clear();
    }
};
exports.TenantConnectionService = TenantConnectionService;
exports.TenantConnectionService = TenantConnectionService = TenantConnectionService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], TenantConnectionService);
//# sourceMappingURL=tenant-connection.service.js.map