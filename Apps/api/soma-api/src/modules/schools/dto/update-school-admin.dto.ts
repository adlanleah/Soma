import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateSchoolAdminDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  lastName?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsIn(['PRINCIPAL', 'STAFF', 'ACADEMIC'])
  adminLevel?: 'PRINCIPAL' | 'STAFF' | 'ACADEMIC';
}
