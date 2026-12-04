import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Response } from 'express';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { VerifyRegistrationCodeDto } from './dto/verify-registration-code.dto.js';

const AUTH_COOKIE_MAX_AGE = 24 * 60 * 60 * 1000;

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('me')
  async getCurrentUser(@Req() request: Request) {
    const token = this.readAccessToken(request);
    if (!token) {
      throw new UnauthorizedException('INVALID_SESSION');
    }

    return { user: await this.authService.getCurrentUser(token) };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie('access_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });
    return { loggedOut: true };
  }

  @Post('register/request-code')
  @HttpCode(HttpStatus.OK)
  requestRegistrationCode(@Body() input: RegisterDto) {
    return this.authService.requestRegistrationCode(input);
  }

  @Post('register/verify-code')
  async verifyRegistrationCode(
    @Body() input: VerifyRegistrationCodeDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.verifyRegistrationCode(
      input.email,
      input.code,
    );
    this.setAuthCookie(response, result.accessToken);
    return { user: result.user };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() input: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(input);
    this.setAuthCookie(response, result.accessToken);
    return { user: result.user };
  }

  private setAuthCookie(response: Response, token: string) {
    response.cookie('access_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: AUTH_COOKIE_MAX_AGE,
      path: '/',
    });
  }

  private readAccessToken(request: Request): string | undefined {
    const cookieHeader = request.headers.cookie;
    if (!cookieHeader) {
      return undefined;
    }

    const cookies = cookieHeader.split(';').map((item) => item.trim());
    const accessCookie = cookies.find((item) =>
      item.startsWith('access_token='),
    );

    return accessCookie?.slice('access_token='.length);
  }
}
