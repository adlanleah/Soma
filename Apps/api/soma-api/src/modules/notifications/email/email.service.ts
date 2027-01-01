import { Injectable, Logger } from '@nestjs/common';

export interface WelcomeEmailPayload {
  toEmail: string;
  firstName: string;
  role: 'TEACHER' | 'STUDENT' | 'PARENT' | 'ADMIN';
  tempPassword: string;
  schoolName: string;
  schoolCode: string;
}

export interface AdminEmailChangeVerificationPayload {
  toEmail: string;
  firstName: string;
  schoolName: string;
  schoolCode: string;
  verificationUrl: string;
  expiresAt: Date;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  async sendWelcomeEmail(payload: WelcomeEmailPayload): Promise<void> {
    // TODO: Replace with real SendGrid/SMTP dispatch.
    this.logger.log(
      `[DEV EMAIL] To: ${payload.toEmail} | Welcome ${payload.firstName} (${payload.role}) ` +
        `to ${payload.schoolName}. School code: ${payload.schoolCode}. Temp password: ${payload.tempPassword}`,
    );

    await Promise.resolve();
  }

  async sendAdminEmailChangeVerification(
    payload: AdminEmailChangeVerificationPayload,
  ): Promise<void> {
    // TODO: Replace with real SendGrid/SMTP dispatch.
    this.logger.log(
      [
        '[DEV EMAIL] ADMIN EMAIL CHANGE VERIFICATION',
        `To: ${payload.toEmail}`,
        `Administrator: ${payload.firstName}`,
        `School: ${payload.schoolName}`,
        `School code: ${payload.schoolCode}`,
        `Verification URL: ${payload.verificationUrl}`,
        `Expires at: ${payload.expiresAt.toISOString()}`,
      ].join('\n'),
    );

    await Promise.resolve();
  }
}
