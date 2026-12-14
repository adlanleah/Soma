import { Module } from '@nestjs/common';

import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { BulkImportService } from './bulk-import/bulk-import.service';
import { EmailService } from '../notifications/email/email.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService, BulkImportService, EmailService],
})
export class UsersModule {}
