import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class HandoffRegisterDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  hoTen!: string;

  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  matKhau!: string;

  @IsOptional()
  @IsIn(['HocVien', 'GiangVien'])
  vaiTro?: 'HocVien' | 'GiangVien';
}
