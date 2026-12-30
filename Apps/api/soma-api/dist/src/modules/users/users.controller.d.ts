import * as jwtPayload from '../../common/interfaces/jwt-payload';
import { UsersService } from './users.service';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { CreateStudentDto } from './dto/create-student.dto';
import { CreateParentDto } from './dto/create-parent.dto';
import { BulkImportDto } from './dto/bulk-import.dto';
export declare class UsersController {
    private usersService;
    constructor(usersService: UsersService);
    createTeacher(admin: jwtPayload.JwtPayload, dto: CreateTeacherDto): Promise<{
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
        status: string;
    }>;
    createStudent(admin: jwtPayload.JwtPayload, dto: CreateStudentDto): Promise<{
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
        status: string;
        studentCode: string;
    }>;
    createParent(admin: jwtPayload.JwtPayload, dto: CreateParentDto): Promise<{
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
        status: string;
        linkedStudent: {
            id: string;
            name: string;
            studentCode: string;
        };
    }>;
    findAll(admin: jwtPayload.JwtPayload): Promise<{
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
        status: string;
        createdAt: Date;
        studentProfile: {
            grade: string;
            ageGroup: string;
            studentCode: string;
            classId: string | null;
        } | null;
        teacherProfile: {
            id: string;
        } | null;
        adminProfile: {
            adminLevel: "PRINCIPAL" | "STAFF" | "ACADEMIC";
            title: string | null;
        } | null;
    }[]>;
    bulkImport(admin: jwtPayload.JwtPayload, dto: BulkImportDto): Promise<{
        total: number;
        created: number;
        failed: number;
        results: {
            row: number;
            status: "created" | "failed";
            email?: string;
            error?: string;
        }[];
    }>;
}
