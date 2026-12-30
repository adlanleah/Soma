import { MasterPrismaService } from '../../database/master-prisma/master-prisma.service';
export declare class HealthService {
    private readonly masterPrisma;
    constructor(masterPrisma: MasterPrismaService);
    check(): Promise<{
        status: string;
        service: string;
        database: string;
        timestamp: string;
    }>;
}
