import * as jwtPayload from '../../common/interfaces/jwt-payload';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-course.dto';
export declare class CoursesController {
    private coursesService;
    constructor(coursesService: CoursesService);
    create(admin: jwtPayload.JwtPayload, dto: CreateCourseDto): Promise<{
        id: string;
        name: string;
        cohortId: string | null;
        description: string | null;
    }>;
    findAll(user: jwtPayload.JwtPayload): Promise<{
        cohort: {
            id: string;
            name: string;
            createdAt: Date;
            endDate: Date;
        } | null;
        id: string;
        name: string;
        cohortId: string | null;
        description: string | null;
    }[]>;
}
