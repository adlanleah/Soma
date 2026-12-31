import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Throttle } from '@nestjs/throttler';

import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { SuperAdminLoginDto } from './dto/super-admin-login.dto';
import { ActivateAccountDto } from './dto/activate-account.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import * as jwtPayload from '../../common/interfaces/jwt-payload';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('activate')
  activateAccount(@Body() dto: ActivateAccountDto, @Req() request: Request) {
    return this.authService.activateAccount(dto, {
      ipAddress: request.ip,
      userAgent: request.get('user-agent'),
    });
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  login(@Body() dto: LoginDto, @Req() request: Request) {
    return this.authService.login(dto, {
      ipAddress: request.ip,
      userAgent: request.get('user-agent'),
    });
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('super-admin/login')
  superAdminLogin(@Body() dto: SuperAdminLoginDto, @Req() request: Request) {
    return this.authService.superAdminLogin(dto, {
      ipAddress: request.ip,
      userAgent: request.get('user-agent'),
    });
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('change-password')
  changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentUser() user: jwtPayload.JwtPayload,
    @Req() request: Request,
  ) {
    return this.authService.changePassword(dto, user, {
      ipAddress: request.ip,
      userAgent: request.get('user-agent'),
    });
  }

  @Get('me')
  me(@CurrentUser() user: jwtPayload.JwtPayload) {
    return this.authService.getProfile(user);
  }
}
