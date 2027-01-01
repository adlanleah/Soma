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
export declare class EmailService {
    private readonly logger;
    sendWelcomeEmail(payload: WelcomeEmailPayload): Promise<void>;
    sendAdminEmailChangeVerification(payload: AdminEmailChangeVerificationPayload): Promise<void>;
}
