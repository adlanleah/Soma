import { OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PostgresClient } from '@prisma/orm-postgres/runtime';
import type { Contract } from '../../prisma/tenant/contract';
export interface TenantContext {
    dbName: string;
}
export declare class TenantConnectionService implements OnModuleDestroy {
    private readonly config;
    private readonly logger;
    private readonly clients;
    constructor(config: ConfigService);
    getClient(ctx: TenantContext): Promise<PostgresClient<Contract>>;
    disconnectTenant(dbName: string): Promise<void>;
    onModuleDestroy(): Promise<void>;
}
