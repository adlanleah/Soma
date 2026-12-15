import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Contract } from '../../prisma/master/contract';
import contractJson from '../../prisma/master/contract.json';

import { createPrismaRuntime } from '../prisma-runtime/prisma-runtime';

@Injectable()
export class MasterPrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MasterPrismaService.name);

  private client!: Awaited<ReturnType<typeof this.initializeClient>>;

  constructor(private readonly config: ConfigService) {}

  private async initializeClient() {
    const connectionUrl = this.config.getOrThrow<string>('DATABASE_URL');

    return createPrismaRuntime<Contract>(contractJson, connectionUrl);
  }

  async onModuleInit(): Promise<void> {
    this.client = await this.initializeClient();
    this.logger.log('Master database connection established.');
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.client) return;

    await this.client.close();
    this.logger.log('Master database connection closed.');
  }

  get db() {
    return this.client;
  }
}
