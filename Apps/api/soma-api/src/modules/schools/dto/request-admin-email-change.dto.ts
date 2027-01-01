import { IsEmail, IsNotEmpty, MaxLength } from 'class-validator';

export class RequestAdminEmailChangeDto {
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(254)
  newEmail!: string;
}
