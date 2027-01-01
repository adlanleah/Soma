import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class VerifyAdminEmailChangeDto {
  @IsString()
  @IsNotEmpty()
  schoolCode!: string;

  @IsString()
  @Matches(/^[a-f0-9]{64}$/i)
  token!: string;
}
