import { Module } from '@nestjs/common';

import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { BulkImportService } from './bulk-import/bulk-import.service';
import { EmailModule } from '../notifications/email/email.module';

@Module({
  imports: [EmailModule],
  controllers: [UsersController],
  providers: [UsersService, BulkImportService],
})
export class UsersModule {}
