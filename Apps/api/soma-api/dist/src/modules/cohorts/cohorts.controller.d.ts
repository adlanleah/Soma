import * as jwtPayload from '../../common/interfaces/jwt-payload';
import { CohortsService } from './cohorts.service';
import { CreateCohortDto } from './dto/create-cohort.dto';
export declare class CohortsController {
    private cohortsService;
    constructor(cohortsService: CohortsService);
    create(admin: jwtPayload.JwtPayload, dto: CreateCohortDto): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        endDate: Date;
    }>;
    findAll(user: jwtPayload.JwtPayload): Promise<{
        students: {
            id: string;
            userId: string;
            classId: string | null;
            grade: string;
            ageGroup: string;
            studentCode: string;
        }[];
        courses: {
            id: string;
            name: string;
            cohortId: string | null;
            description: string | null;
        }[];
        id: string;
        name: string;
        createdAt: Date;
        endDate: Date;
    }[]>;
    findOne(user: jwtPayload.JwtPayload, id: string): Promise<{
        students: {
            user: {
                id: string;
                status: string;
                email: string;
                createdAt: Date;
                updatedAt: Date;
                passwordHash: string;
                tokenVersion: number;
                role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
                firstName: string;
                lastName: string;
            } | null;
            id: string;
            userId: string;
            classId: string | null;
            grade: string;
            ageGroup: string;
            studentCode: string;
        }[];
        courses: {
            id: string;
            name: string;
            cohortId: string | null;
            description: string | null;
        }[];
        id: string;
        name: string;
        createdAt: Date;
        endDate: Date;
    }>;
}
