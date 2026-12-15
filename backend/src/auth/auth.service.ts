import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { HandoffRegisterDto } from './dto/handoff-register.dto.js';
import { PrismaService } from '../database/prisma.service.js';
import { RegistrationEmailService } from './registration-email.service.js';

const STUDENT_ROLE = 'HocVien';
const INSTRUCTOR_ROLE = 'GiangVien';
const PASSWORD_HASH_ROUNDS = 12;
const CODE_TTL_MS = 10 * 60 * 1000;
const CODE_RESEND_DELAY_MS = 60 * 1000;
const CODE_SEND_WINDOW_MS = 60 * 60 * 1000;
const MAX_CODES_PER_WINDOW = 5;
const MAX_CODE_ATTEMPTS = 5;

interface AccountRegistration {
  name: string;
  email: string;
  passwordHash: string;
  role: typeof STUDENT_ROLE | typeof INSTRUCTOR_ROLE;
}

interface PendingRegistration extends AccountRegistration {
  codeHash: Buffer;
  expiresAt: number;
  attempts: number;
}

@Injectable()
export class AuthService {
  private readonly pendingRegistrations = new Map<string, PendingRegistration>();
  private readonly lastCodeSentAt = new Map<string, number>();
  private readonly codeSendHistory = new Map<string, number[]>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly emailService: RegistrationEmailService,
    config: ConfigService,
  ) {
    this.codeSecret = config.getOrThrow<string>('JWT_SECRET');
  }

  private readonly codeSecret: string;

  async getCurrentUser(accessToken: string) {
    let payload: { sub?: number };

    try {
      payload = await this.jwt.verifyAsync<{ sub?: number }>(accessToken);
    } catch {
      throw new UnauthorizedException('INVALID_SESSION');
    }

    if (!payload.sub) {
      throw new UnauthorizedException('INVALID_SESSION');
    }

    const user = await this.prisma.orm.public.NguoiDung
      .where({ maNguoiDung: payload.sub })
      .select('maNguoiDung', 'maVaiTro', 'hoTen', 'email', 'trangThai')
      .first();

    if (!user || user.trangThai !== 'HoatDong') {
      throw new UnauthorizedException('INVALID_SESSION');
    }

    const roleName = await this.getRoleName(user.maVaiTro);
    return {
      id: user.maNguoiDung,
      name: user.hoTen,
      email: user.email,
      roleId: user.maVaiTro,
      role: roleName,
    };
  }

  async register(input: HandoffRegisterDto) {
    if (Buffer.byteLength(input.matKhau, 'utf8') > 72) {
      throw new BadRequestException('PASSWORD_TOO_LONG');
    }

    const email = input.email.trim().toLowerCase();
    const existingUser = await this.prisma.orm.public.NguoiDung
      .where({ email })
      .first();
    if (existingUser) {
      throw new ConflictException('EMAIL_ALREADY_REGISTERED');
    }

    const account = await this.createAccount({
      name: input.hoTen.trim(),
      email,
      passwordHash: await hash(input.matKhau, PASSWORD_HASH_ROUNDS),
      role: input.vaiTro ?? STUDENT_ROLE,
    });

    return {
      message: 'Đăng ký tài khoản thành công',
      user: {
        maNguoiDung: account.user.id,
        hoTen: account.user.name,
        email: account.user.email,
        maVaiTro: account.user.roleId,
      },
    };
  }

  async requestRegistrationCode(input: RegisterDto) {
    if (Buffer.byteLength(input.password, 'utf8') > 72) {
      throw new BadRequestException('PASSWORD_TOO_LONG');
    }

    const email = input.email.trim().toLowerCase();
    const existingUser = await this.prisma.orm.public.NguoiDung
      .where({ email })
      .first();

    if (existingUser) {
      throw new ConflictException('EMAIL_ALREADY_REGISTERED');
    }

    const now = Date.now();
    this.cleanupExpiredState(now);
    const lastSentAt = this.lastCodeSentAt.get(email);

    if (lastSentAt && now - lastSentAt < CODE_RESEND_DELAY_MS) {
      throw new HttpException(
        'REGISTRATION_CODE_RESEND_TOO_SOON',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const sendsInWindow = this.codeSendHistory.get(email) ?? [];
    if (sendsInWindow.length >= MAX_CODES_PER_WINDOW) {
      throw new HttpException(
        'REGISTRATION_CODE_RATE_LIMITED',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const passwordHash = await hash(input.password, PASSWORD_HASH_ROUNDS);

    await this.emailService.sendRegistrationCode(email, code);

    this.pendingRegistrations.set(email, {
      name: input.name.trim(),
      email,
      passwordHash,
      role: input.role ?? STUDENT_ROLE,
      codeHash: this.hashCode(email, code),
      expiresAt: now + CODE_TTL_MS,
      attempts: 0,
    });
    this.lastCodeSentAt.set(email, now);
    this.codeSendHistory.set(email, [...sendsInWindow, now]);

    return {
      email,
      expiresInSeconds: CODE_TTL_MS / 1000,
      resendInSeconds: CODE_RESEND_DELAY_MS / 1000,
    };
  }

  async verifyRegistrationCode(emailInput: string, code: string) {
    const email = emailInput.trim().toLowerCase();
    const pending = this.pendingRegistrations.get(email);

    if (!pending || pending.expiresAt <= Date.now()) {
      this.pendingRegistrations.delete(email);
      throw new BadRequestException('REGISTRATION_CODE_EXPIRED');
    }

    if (pending.attempts >= MAX_CODE_ATTEMPTS) {
      this.pendingRegistrations.delete(email);
      throw new HttpException(
        'REGISTRATION_CODE_TOO_MANY_ATTEMPTS',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const submittedHash = this.hashCode(email, code);
    if (!timingSafeEqual(pending.codeHash, submittedHash)) {
      pending.attempts += 1;
      if (pending.attempts >= MAX_CODE_ATTEMPTS) {
        this.pendingRegistrations.delete(email);
        throw new HttpException(
          'REGISTRATION_CODE_TOO_MANY_ATTEMPTS',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new BadRequestException('REGISTRATION_CODE_INVALID');
    }

    this.pendingRegistrations.delete(email);
    return this.createAccount(pending);
  }

  private async createAccount(input: AccountRegistration) {
    const { email, name, passwordHash, role: roleName } = input;
    const existingUser = await this.prisma.orm.public.NguoiDung
      .where({ email })
      .first();

    if (existingUser) {
      throw new ConflictException('EMAIL_ALREADY_REGISTERED');
    }

    const role = await this.prisma.orm.public.VaiTro
      .where({ tenVaiTro: roleName })
      .select('maVaiTro')
      .upsert({
        create: {
          tenVaiTro: roleName,
          moTa:
            roleName === INSTRUCTOR_ROLE
              ? 'Vai trò giảng viên'
              : 'Vai trò mặc định cho học viên',
        },
        update: { tenVaiTro: roleName },
      });

    let user;
    try {
      user = await this.prisma.orm.public.NguoiDung
        .select('maNguoiDung', 'maVaiTro', 'hoTen', 'email', 'trangThai')
        .create({
          maVaiTro: role.maVaiTro,
          hoTen: name,
          email,
          matKhau: passwordHash,
        });
    } catch (error) {
      if (hasPostgresErrorCode(error, '23505')) {
        throw new ConflictException('EMAIL_ALREADY_REGISTERED');
      }

      throw error;
    }

    const accessToken = await this.jwt.signAsync({
      sub: user.maNguoiDung,
      email: user.email,
    });

    return {
      accessToken,
      user: {
        id: user.maNguoiDung,
        name: user.hoTen,
        email: user.email,
        roleId: user.maVaiTro,
        role: roleName,
      },
    };
  }

  async login(input: LoginDto) {
    const email = input.email.trim().toLowerCase();
    const user = await this.prisma.orm.public.NguoiDung
      .where({ email })
      .first();

    if (
      !user ||
      user.trangThai !== 'HoatDong' ||
      !(await compare(input.password, user.matKhau))
    ) {
      throw new UnauthorizedException('INVALID_CREDENTIALS');
    }

    const roleName = await this.getRoleName(user.maVaiTro);
    const accessToken = await this.jwt.signAsync({
      sub: user.maNguoiDung,
      email: user.email,
    });

    return {
      accessToken,
      user: {
        id: user.maNguoiDung,
        name: user.hoTen,
        email: user.email,
        roleId: user.maVaiTro,
        role: roleName,
      },
    };
  }

  private async getRoleName(roleId: number): Promise<string> {
    const role = await this.prisma.orm.public.VaiTro
      .where({ maVaiTro: roleId })
      .select('tenVaiTro')
      .first();

    if (!role) {
      throw new InternalServerErrorException('USER_ROLE_NOT_FOUND');
    }

    return role.tenVaiTro;
  }

  private hashCode(email: string, code: string): Buffer {
    return createHmac('sha256', this.codeSecret)
      .update(`${email}:${code}`)
      .digest();
  }

  private cleanupExpiredState(now: number) {
    for (const [email, pending] of this.pendingRegistrations) {
      if (pending.expiresAt <= now) {
        this.pendingRegistrations.delete(email);
      }
    }

    for (const [email, sentAt] of this.lastCodeSentAt) {
      if (now - sentAt >= CODE_SEND_WINDOW_MS) {
        this.lastCodeSentAt.delete(email);
      }
    }

    for (const [email, history] of this.codeSendHistory) {
      const recentSends = history.filter(
        (sentAt) => now - sentAt < CODE_SEND_WINDOW_MS,
      );
      if (recentSends.length) {
        this.codeSendHistory.set(email, recentSends);
      } else {
        this.codeSendHistory.delete(email);
      }
    }
  }
}

function hasPostgresErrorCode(error: unknown, expectedCode: string): boolean {
  let current = error;

  while (typeof current === 'object' && current !== null) {
    const cause = current as { cause?: unknown; code?: unknown };
    if (cause.code === expectedCode) {
      return true;
    }
    current = cause.cause;
  }

  return false;
}
