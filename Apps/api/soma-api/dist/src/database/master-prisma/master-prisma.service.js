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
var MasterPrismaService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MasterPrismaService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const contract_json_1 = __importDefault(require("../../prisma/master/contract.json"));
const prisma_runtime_1 = require("../prisma-runtime/prisma-runtime");
let MasterPrismaService = MasterPrismaService_1 = class MasterPrismaService {
    config;
    logger = new common_1.Logger(MasterPrismaService_1.name);
    client;
    constructor(config) {
        this.config = config;
    }
    async initializeClient() {
        const connectionUrl = this.config.getOrThrow('DATABASE_URL');
        return (0, prisma_runtime_1.createPrismaRuntime)(contract_json_1.default, connectionUrl);
    }
    async onModuleInit() {
        this.client = await this.initializeClient();
        this.logger.log('Master database connection established.');
    }
    async onModuleDestroy() {
        if (!this.client)
            return;
        await this.client.close();
        this.logger.log('Master database connection closed.');
    }
    get db() {
        return this.client;
    }
};
exports.MasterPrismaService = MasterPrismaService;
exports.MasterPrismaService = MasterPrismaService = MasterPrismaService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], MasterPrismaService);
//# sourceMappingURL=master-prisma.service.js.map