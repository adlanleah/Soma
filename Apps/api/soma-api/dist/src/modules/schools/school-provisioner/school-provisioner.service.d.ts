import { ConfigService } from '@nestjs/config';
export declare class SchoolProvisionerService {
    private readonly config;
    private readonly logger;
    constructor(config: ConfigService);
    private assertSafeIdentifier;
    provisionDatabase(dbName: string): Promise<void>;
    verifyDatabaseExists(dbName: string): Promise<void>;
    private buildTenantUrl;
    private getPrismaCliPath;
    private getPrismaConfigPath;
    private runPrismaCommand;
    private getLatestMigrationTarget;
    private initializeNewDatabase;
    private verifyExistingDatabase;
}
