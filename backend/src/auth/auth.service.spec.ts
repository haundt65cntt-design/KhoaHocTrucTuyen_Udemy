import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../database/prisma.service.js';
import { HandoffRegisterDto } from './dto/handoff-register.dto.js';
import { AuthService } from './auth.service.js';
import { RegistrationEmailService } from './registration-email.service.js';

describe('AuthService', () => {
  let service: AuthService;
  let findUser: ReturnType<typeof vi.fn>;
  let createUser: ReturnType<typeof vi.fn>;
  let findRole: ReturnType<typeof vi.fn>;
  let findRoleById: ReturnType<typeof vi.fn>;
  let upsertRole: ReturnType<typeof vi.fn>;
  let sendRegistrationCode: ReturnType<typeof vi.fn>;
  let mailedCode: string;
  let jwt: { signAsync: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    findUser = vi.fn();
    createUser = vi.fn();
    findRoleById = vi.fn().mockResolvedValue({ tenVaiTro: 'HocVien' });
    findRole = vi.fn(() => ({
      select: vi.fn(() => ({
        upsert: upsertRole,
        first: findRoleById,
      })),
    }));
    upsertRole = vi.fn().mockResolvedValue({ maVaiTro: 1 });
    mailedCode = '';
    sendRegistrationCode = vi.fn(async (_email: string, code: string) => {
      mailedCode = code;
    });
    jwt = { signAsync: vi.fn().mockResolvedValue('signed-token') };

    const prisma = {
      orm: {
        public: {
          NguoiDung: {
            where: vi.fn(() => ({ first: findUser })),
            select: vi.fn(() => ({ create: createUser })),
          },
          VaiTro: {
            where: findRole,
          },
        },
      },
    } as unknown as PrismaService;

    service = new AuthService(
      prisma,
      jwt as unknown as JwtService,
      { sendRegistrationCode } as unknown as RegistrationEmailService,
      { getOrThrow: vi.fn().mockReturnValue('test-secret') } as unknown as ConfigService,
    );
  });

  it('creates an account only after email verification', async () => {
    findUser.mockResolvedValue(null);
    createUser.mockImplementation(async (input: Record<string, unknown>) => ({
      maNguoiDung: 12,
      maVaiTro: input.maVaiTro,
      hoTen: input.hoTen,
      email: input.email,
      trangThai: 'HoatDong',
    }));

    const request = await service.requestRegistrationCode({
      name: '  Minh Anh ',
      email: '  MINH@example.com ',
      password: 'strong-password',
    });

    expect(request).toEqual({
      email: 'minh@example.com',
      expiresInSeconds: 600,
      resendInSeconds: 60,
    });
    expect(sendRegistrationCode).toHaveBeenCalledWith(
      'minh@example.com',
      expect.stringMatching(/^\d{6}$/),
    );
    expect(createUser).not.toHaveBeenCalled();

    const result = await service.verifyRegistrationCode(
      'MINH@example.com',
      mailedCode,
    );

    expect(upsertRole).toHaveBeenCalled();
    expect(findRole).toHaveBeenCalledWith({ tenVaiTro: 'HocVien' });
    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        maVaiTro: 1,
        hoTen: 'Minh Anh',
        email: 'minh@example.com',
      }),
    );
    expect(createUser.mock.calls[0][0].matKhau).not.toBe('strong-password');
    expect(result).toEqual({
      accessToken: 'signed-token',
      user: {
        id: 12,
        name: 'Minh Anh',
        email: 'minh@example.com',
        roleId: 1,
        role: 'HocVien',
      },
    });
  });

  it('creates instructor accounts with the instructor role', async () => {
    findUser.mockResolvedValue(null);
    createUser.mockImplementation(async (input: Record<string, unknown>) => ({
      maNguoiDung: 13,
      maVaiTro: input.maVaiTro,
      hoTen: input.hoTen,
      email: input.email,
      trangThai: 'HoatDong',
    }));

    await service.requestRegistrationCode({
      name: 'Giang Vien',
      email: 'instructor@example.com',
      password: 'strong-password',
      role: 'GiangVien',
    });

    await service.verifyRegistrationCode(
      'instructor@example.com',
      mailedCode,
    );

    expect(findRole).toHaveBeenCalledWith({ tenVaiTro: 'GiangVien' });
    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({ maVaiTro: 1 }),
    );
  });

  it('registers a handoff student account with the default role', async () => {
    findUser.mockResolvedValue(null);
    createUser.mockImplementation(async (input: Record<string, unknown>) => ({
      maNguoiDung: 21,
      maVaiTro: input.maVaiTro,
      hoTen: input.hoTen,
      email: input.email,
      trangThai: 'HoatDong',
    }));

    const input = Object.assign(new HandoffRegisterDto(), {
      hoTen: '  Minh Anh ',
      email: '  MINH@example.com ',
      matKhau: 'strong-password',
    });
    const result = await service.register(input);

    expect(findRole).toHaveBeenCalledWith({ tenVaiTro: 'HocVien' });
    expect(result).toEqual({
      message: 'Đăng ký tài khoản thành công',
      user: {
        maNguoiDung: 21,
        hoTen: 'Minh Anh',
        email: 'minh@example.com',
        maVaiTro: 1,
      },
    });
    expect(sendRegistrationCode).not.toHaveBeenCalled();
  });

  it('registers a handoff instructor account when vaiTro is GiangVien', async () => {
    findUser.mockResolvedValue(null);
    upsertRole.mockResolvedValue({ maVaiTro: 2 });
    createUser.mockImplementation(async (input: Record<string, unknown>) => ({
      maNguoiDung: 22,
      maVaiTro: input.maVaiTro,
      hoTen: input.hoTen,
      email: input.email,
      trangThai: 'HoatDong',
    }));

    const input = Object.assign(new HandoffRegisterDto(), {
      hoTen: 'Giang Vien',
      email: 'instructor@example.com',
      matKhau: 'strong-password',
      vaiTro: 'GiangVien',
    });
    const result = await service.register(input);

    expect(findRole).toHaveBeenCalledWith({ tenVaiTro: 'GiangVien' });
    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({ maVaiTro: 2 }),
    );
    expect(result.user).toMatchObject({
      maNguoiDung: 22,
      hoTen: 'Giang Vien',
      maVaiTro: 2,
    });
  });

  it('rejects Admin and maVaiTro from public registration input', async () => {
    const { validate } = await import('class-validator');
    const input = Object.assign(new HandoffRegisterDto(), {
      hoTen: 'Minh Anh',
      email: 'minh@example.com',
      matKhau: 'strong-password',
      maVaiTro: 3,
      vaiTro: 'Admin',
    });

    const errors = await validate(input, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors.map((error) => error.property).sort()).toEqual([
      'maVaiTro',
      'vaiTro',
    ]);
    expect(errors.find((error) => error.property === 'maVaiTro')?.constraints)
      .toHaveProperty('whitelistValidation');
    expect(errors.find((error) => error.property === 'vaiTro')?.constraints)
      .toHaveProperty('isIn');
  });

  it('rejects an incorrect verification code without creating an account', async () => {
    findUser.mockResolvedValue(null);
    await service.requestRegistrationCode({
      name: 'Minh Anh',
      email: 'minh@example.com',
      password: 'strong-password',
    });

    const incorrectCode = mailedCode === '000000' ? '000001' : '000000';
    await expect(
      service.verifyRegistrationCode('minh@example.com', incorrectCode),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(createUser).not.toHaveBeenCalled();
  });

  it('rejects a registered email without creating another account', async () => {
    findUser.mockResolvedValue({ maNguoiDung: 1 });

    await expect(
      service.requestRegistrationCode({
        name: 'Minh Anh',
        email: 'minh@example.com',
        password: 'strong-password',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(createUser).not.toHaveBeenCalled();
  });

  it('rejects invalid login credentials without revealing account state', async () => {
    findUser.mockResolvedValue(null);

    await expect(
      service.login({
        email: 'unknown@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects passwords that exceed bcrypt byte limits', async () => {
    await expect(
      service.requestRegistrationCode({
        name: 'Minh Anh',
        email: 'minh@example.com',
        password: '😀'.repeat(19),
      }),
    ).rejects.toThrow('PASSWORD_TOO_LONG');
  });

  it('signs in active users with a valid password', async () => {
    const passwordHash = await hash('strong-password', 4);
    findUser.mockResolvedValue({
      maNguoiDung: 12,
      maVaiTro: 1,
      hoTen: 'Minh Anh',
      email: 'minh@example.com',
      matKhau: passwordHash,
      trangThai: 'HoatDong',
    });

    const result = await service.login({
      email: ' MINH@example.com ',
      password: 'strong-password',
    });

    expect(result).toEqual({
      accessToken: 'signed-token',
      user: {
        id: 12,
        name: 'Minh Anh',
        email: 'minh@example.com',
        roleId: 1,
        role: 'HocVien',
      },
    });
  });
});
