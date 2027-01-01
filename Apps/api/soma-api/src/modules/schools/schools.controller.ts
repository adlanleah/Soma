import { Body, Controller, Get, Param, Post, Patch } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { SchoolsService } from './schools.service';
import { CreateSchoolDto } from './dto/create-school.dto';
import { UpdateSchoolDto } from './dto/update-school.dto';
import { UpdateSchoolAdminDto } from './dto/update-school-admin.dto';
import { RequestAdminEmailChangeDto } from './dto/request-admin-email-change.dto';
import { Public } from '../../common/decorators/public.decorator';
import { VerifyAdminEmailChangeDto } from './dto/verify-admin-email-change.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import * as jwtPayload from '../../common/interfaces/jwt-payload';

@Controller('schools')
export class SchoolsController {
  constructor(private readonly schoolsService: SchoolsService) {}

  @Roles('SUPER_ADMIN')
  @Post()
  create(@Body() dto: CreateSchoolDto) {
    return this.schoolsService.create(dto);
  }

  @Roles('SUPER_ADMIN')
  @Get()
  findAll() {
    return this.schoolsService.findAll();
  }

  @Roles('SUPER_ADMIN')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.schoolsService.findOne(id);
  }

  @Get('dashboard/summary')
  @Roles('SUPER_ADMIN')
  getDashboardSummary() {
    return this.schoolsService.getDashboardSummary();
  }

  @Post(':id/retry-provisioning')
  @Roles('SUPER_ADMIN')
  retryProvisioning(@Param('id') id: string) {
    return this.schoolsService.retryProvisioning(id);
  }

  @Roles('SUPER_ADMIN')
  @Post(':id/resend-principal-invitation')
  resendPrincipalInvitation(@Param('id') id: string) {
    return this.schoolsService.resendPrincipalInvitation(id);
  }

  @Patch(':id/pause')
  @Roles('SUPER_ADMIN')
  pauseSchool(@Param('id') id: string) {
    return this.schoolsService.pauseSchool(id);
  }

  @Patch(':id/reactivate')
  @Roles('SUPER_ADMIN')
  reactivateSchool(@Param('id') id: string) {
    return this.schoolsService.reactivateSchool(id);
  }

  @Roles('SUPER_ADMIN')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateSchoolDto) {
    return this.schoolsService.update(id, dto);
  }

  @Roles('SUPER_ADMIN')
  @Patch(':id/admins/:adminId')
  updateSchoolAdmin(
    @Param('id') id: string,
    @Param('adminId') adminId: string,
    @Body() dto: UpdateSchoolAdminDto,
  ) {
    return this.schoolsService.updateSchoolAdmin(id, adminId, dto);
  }

  @Roles('SUPER_ADMIN')
  @Get(':id/admins')
  findSchoolAdmins(@Param('id') id: string) {
    return this.schoolsService.findSchoolAdmins(id);
  }

  @Roles('SUPER_ADMIN')
  @Post(':id/admins/:adminId/email-change')
  requestAdminEmailChange(
    @Param('id') id: string,
    @Param('adminId') adminId: string,
    @Body() dto: RequestAdminEmailChangeDto,
    @CurrentUser() actor: jwtPayload.JwtPayload,
  ) {
    return this.schoolsService.requestAdminEmailChange(id, adminId, dto, actor);
  }

  @Public()
  @Post('verify-admin-email-change')
  verifyAdminEmailChange(@Body() dto: VerifyAdminEmailChangeDto) {
    return this.schoolsService.verifyAdminEmailChange(dto);
  }
}
