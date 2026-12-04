import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

@Injectable()
export class RegistrationEmailService {
  private readonly logger = new Logger(RegistrationEmailService.name);

  constructor(private readonly config: ConfigService) {}

  async sendRegistrationCode(email: string, code: string) {
    const user = this.config.get<string>('SMTP_USER');
    const password = this.config
      .get<string>('SMTP_APP_PASSWORD')
      ?.replace(/\s/g, '');

    if (!user || !password) {
      throw new ServiceUnavailableException('EMAIL_NOT_CONFIGURED');
    }

    const port = Number(this.config.get<string>('SMTP_PORT') ?? 587);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new ServiceUnavailableException('EMAIL_CONFIGURATION_INVALID');
    }

    const transporter = nodemailer.createTransport({
      host: this.config.get<string>('SMTP_HOST') ?? 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: { user, pass: password },
    });

    try {
      await transporter.sendMail({
        from: this.config.get<string>('SMTP_FROM') ?? user,
        to: email,
        subject: 'Mã xác minh đăng ký tài khoản',
        text: `Mã xác minh của bạn là ${code}. Mã có hiệu lực trong 10 phút.`,
      });
    } catch {
      this.logger.error('Could not send registration verification email.');
      throw new ServiceUnavailableException('EMAIL_DELIVERY_FAILED');
    }
  }
}
