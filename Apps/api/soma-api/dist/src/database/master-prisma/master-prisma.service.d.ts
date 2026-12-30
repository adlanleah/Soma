import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Contract } from '../../prisma/master/contract';
export declare class MasterPrismaService implements OnModuleInit, OnModuleDestroy {
    private readonly config;
    private readonly logger;
    private client;
    constructor(config: ConfigService);
    private initializeClient;
    onModuleInit(): Promise<void>;
    onModuleDestroy(): Promise<void>;
    get db(): import("@prisma/orm-postgres/runtime", { with: { "resolution-mode": "import" } }).PostgresClient<Contract, import("@prisma/orm-family-sql/orm-client", { with: { "resolution-mode": "import" } }).NoCollectionClasses>;
}
