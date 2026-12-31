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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var SchoolProvisionerService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SchoolProvisionerService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const pg_1 = require("pg");
const child_process_1 = require("child_process");
const path = __importStar(require("path"));
const contract_json_1 = __importDefault(require("../../../prisma/tenant/contract.json"));
let SchoolProvisionerService = SchoolProvisionerService_1 = class SchoolProvisionerService {
    config;
    logger = new common_1.Logger(SchoolProvisionerService_1.name);
    constructor(config) {
        this.config = config;
    }
    assertSafeIdentifier(name) {
        if (!/^[a-z0-9_]+$/.test(name)) {
            throw new Error(`Unsafe database identifier: ${name}`);
        }
    }
    async provisionDatabase(dbName) {
        this.assertSafeIdentifier(dbName);
        const adminClient = new pg_1.Client({
            connectionString: this.config.getOrThrow('POSTGRES_ADMIN_URL'),
        });
        let databaseCreated = false;
        await adminClient.connect();
        try {
            const result = await adminClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
            if (result.rowCount === 0) {
                await adminClient.query(`CREATE DATABASE "${dbName}"`);
                databaseCreated = true;
                this.logger.log(`Database "${dbName}" created.`);
            }
            else {
                this.logger.log(`Database "${dbName}" already exists. Checking migration status.`);
            }
        }
        finally {
            await adminClient.end();
        }
        const tenantUrl = this.buildTenantUrl(dbName);
        if (databaseCreated) {
            await this.initializeNewDatabase(dbName, tenantUrl);
            return;
        }
        await this.verifyExistingDatabase(dbName, tenantUrl);
    }
    async verifyDatabaseExists(dbName) {
        this.assertSafeIdentifier(dbName);
        const adminClient = new pg_1.Client({
            connectionString: this.config.getOrThrow('POSTGRES_ADMIN_URL'),
        });
        await adminClient.connect();
        try {
            const result = await adminClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
            if (result.rowCount === 0) {
                throw new common_1.NotFoundException(`Tenant database "${dbName}" does not exist. Reactivation is blocked to protect school data.`);
            }
        }
        finally {
            await adminClient.end();
        }
        const tenantUrl = this.buildTenantUrl(dbName);
        await this.verifyExistingDatabase(dbName, tenantUrl);
        this.logger.log(`Existing tenant database "${dbName}" verified for reactivation.`);
    }
    buildTenantUrl(dbName) {
        const host = this.config.getOrThrow('POSTGRES_HOST');
        const port = this.config.getOrThrow('POSTGRES_PORT');
        const user = this.config.getOrThrow('POSTGRES_USER');
        const password = this.config.getOrThrow('POSTGRES_PASSWORD');
        return new URL(`postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${dbName}`).toString();
    }
    getPrismaCliPath() {
        return path.join(process.cwd(), 'node_modules', 'prisma', 'dist', 'prisma.js');
    }
    getPrismaConfigPath() {
        return path.join(process.cwd(), 'prisma.tenant.config.ts');
    }
    async runPrismaCommand(args, tenantUrl) {
        const result = await new Promise((resolve, reject) => {
            const child = (0, child_process_1.spawn)(process.execPath, [this.getPrismaCliPath(), ...args], {
                cwd: process.cwd(),
                env: {
                    ...process.env,
                    TENANT_DATABASE_URL: tenantUrl,
                },
                windowsHide: true,
                stdio: ['ignore', 'pipe', 'pipe'],
            });
            let stdout = '';
            let stderr = '';
            child.stdout.setEncoding('utf8');
            child.stderr.setEncoding('utf8');
            child.stdout.on('data', (chunk) => {
                stdout += chunk;
            });
            child.stderr.on('data', (chunk) => {
                stderr += chunk;
            });
            child.once('error', (error) => {
                reject(new Error(`Could not start Prisma CLI: ${error.message}`));
            });
            child.once('close', (code, signal) => {
                if (code === 0) {
                    resolve({ stdout, stderr });
                    return;
                }
                reject(new Error([
                    `Prisma command failed.`,
                    `Exit code: ${code}.`,
                    `Signal: ${signal}.`,
                    stdout,
                    stderr,
                ]
                    .filter(Boolean)
                    .join('\n')));
            });
        });
        return result;
    }
    async getLatestMigrationTarget(tenantUrl) {
        const result = await this.runPrismaCommand(['migration', 'list', '--config', this.getPrismaConfigPath()], tenantUrl);
        const output = `${result.stdout}\n${result.stderr}`.replace(/\u001b\[[0-9;]*m/g, '');
        const expectedHash = contract_json_1.default.storage.storageHash;
        const migrationRows = [
            ...output.matchAll(/\bapp\s+\S+\s+([a-f0-9]{64})(?:\s+([a-f0-9]{64}))?\s+\d+\b/gi),
        ];
        const migrationTargets = migrationRows.map((match) => match[2] ?? match[1]);
        const currentTarget = migrationTargets.find((target) => target.toLowerCase() === expectedHash.toLowerCase());
        if (!currentTarget) {
            throw new Error([
                'Could not verify the current tenant migration target.',
                `Expected contract hash: ${expectedHash}`,
                `Migration targets found: ${migrationTargets.join(', ') || 'none'}`,
                output,
            ].join('\n'));
        }
        return currentTarget;
    }
    async initializeNewDatabase(dbName, tenantUrl) {
        this.logger.log(`Initializing new tenant database "${dbName}".`);
        const target = await this.getLatestMigrationTarget(tenantUrl);
        await this.runPrismaCommand([
            'db',
            'migrate',
            '--to',
            target,
            '--config',
            this.getPrismaConfigPath(),
            '--no-advance-ref',
        ], tenantUrl);
        this.logger.log(`Tenant migrations successfully applied to "${dbName}".`);
    }
    async verifyExistingDatabase(dbName, tenantUrl) {
        this.logger.log(`Checking existing tenant database "${dbName}".`);
        const result = await this.runPrismaCommand(['migration', 'status', '--config', this.getPrismaConfigPath()], tenantUrl);
        const output = `${result.stdout}\n${result.stderr}`.replace(/\u001b\[[0-9;]*m/g, '');
        const expectedHash = contract_json_1.default.storage.storageHash;
        const signatureMatch = output.match(/\b([a-f0-9]{7})\s+@contract\s+@db\b/i);
        const hasMatchingSignature = signatureMatch?.[1] === expectedHash.slice(0, 7);
        const latestMigrationTarget = await this.getLatestMigrationTarget(tenantUrl);
        const hasExpectedMigrationTarget = latestMigrationTarget === expectedHash;
        const isUpToDate = output.includes('✔ Up to date');
        if (!hasMatchingSignature || !hasExpectedMigrationTarget || !isUpToDate) {
            throw new Error([
                `Existing tenant database "${dbName}" was not modified.`,
                `Its migration status is not safe for automatic provisioning.`,
                `Expected contract hash: ${expectedHash}`,
                `Reported contract signature: ${signatureMatch?.[1] ?? 'missing'}`,
                `Latest migration target: ${latestMigrationTarget}`,
                'The database may be unsigned, have a different contract, or have pending migrations.',
                'Manual inspection and migration adoption are required.',
                output,
            ].join('\n'));
        }
        this.logger.log(`Tenant database "${dbName}" has the expected contract and is up to date.`);
    }
};
exports.SchoolProvisionerService = SchoolProvisionerService;
exports.SchoolProvisionerService = SchoolProvisionerService = SchoolProvisionerService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], SchoolProvisionerService);
//# sourceMappingURL=school-provisioner.service.js.map