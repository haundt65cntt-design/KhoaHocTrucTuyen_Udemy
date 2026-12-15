import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class HandoffLoginDto {
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  matKhau!: string;
}
