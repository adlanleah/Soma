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
            ageGroup: string;
            classId: string | null;
            grade: string;
            studentCode: string;
        }[];
        courses: {
            id: string;
            name: string;
            description: string | null;
            cohortId: string | null;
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
                firstName: string;
                lastName: string;
                role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
            } | null;
            id: string;
            userId: string;
            ageGroup: string;
            classId: string | null;
            grade: string;
            studentCode: string;
        }[];
        courses: {
            id: string;
            name: string;
            description: string | null;
            cohortId: string | null;
        }[];
        id: string;
        name: string;
        createdAt: Date;
        endDate: Date;
    }>;
}
