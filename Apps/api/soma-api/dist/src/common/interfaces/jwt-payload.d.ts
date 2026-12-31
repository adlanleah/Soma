export interface JwtPayload {
    sub: string;
    email: string;
    role: 'SUPER_ADMIN' | 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT';
    adminLevel?: 'PRINCIPAL' | 'STAFF' | 'ACADEMIC';
    schoolCode: string;
    dbName: string | null;
    tokenVersion: number;
}
