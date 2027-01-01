"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SchoolsController = void 0;
const common_1 = require("@nestjs/common");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const schools_service_1 = require("./schools.service");
const create_school_dto_1 = require("./dto/create-school.dto");
const update_school_dto_1 = require("./dto/update-school.dto");
const update_school_admin_dto_1 = require("./dto/update-school-admin.dto");
const request_admin_email_change_dto_1 = require("./dto/request-admin-email-change.dto");
const public_decorator_1 = require("../../common/decorators/public.decorator");
const verify_admin_email_change_dto_1 = require("./dto/verify-admin-email-change.dto");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const jwtPayload = __importStar(require("../../common/interfaces/jwt-payload"));
let SchoolsController = class SchoolsController {
    schoolsService;
    constructor(schoolsService) {
        this.schoolsService = schoolsService;
    }
    create(dto) {
        return this.schoolsService.create(dto);
    }
    findAll() {
        return this.schoolsService.findAll();
    }
    findOne(id) {
        return this.schoolsService.findOne(id);
    }
    getDashboardSummary() {
        return this.schoolsService.getDashboardSummary();
    }
    retryProvisioning(id) {
        return this.schoolsService.retryProvisioning(id);
    }
    resendPrincipalInvitation(id) {
        return this.schoolsService.resendPrincipalInvitation(id);
    }
    pauseSchool(id) {
        return this.schoolsService.pauseSchool(id);
    }
    reactivateSchool(id) {
        return this.schoolsService.reactivateSchool(id);
    }
    update(id, dto) {
        return this.schoolsService.update(id, dto);
    }
    updateSchoolAdmin(id, adminId, dto) {
        return this.schoolsService.updateSchoolAdmin(id, adminId, dto);
    }
    findSchoolAdmins(id) {
        return this.schoolsService.findSchoolAdmins(id);
    }
    requestAdminEmailChange(id, adminId, dto, actor) {
        return this.schoolsService.requestAdminEmailChange(id, adminId, dto, actor);
    }
    verifyAdminEmailChange(dto) {
        return this.schoolsService.verifyAdminEmailChange(dto);
    }
};
exports.SchoolsController = SchoolsController;
__decorate([
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [create_school_dto_1.CreateSchoolDto]),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "create", null);
__decorate([
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "findAll", null);
__decorate([
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Get)('dashboard/summary'),
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "getDashboardSummary", null);
__decorate([
    (0, common_1.Post)(':id/retry-provisioning'),
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "retryProvisioning", null);
__decorate([
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    (0, common_1.Post)(':id/resend-principal-invitation'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "resendPrincipalInvitation", null);
__decorate([
    (0, common_1.Patch)(':id/pause'),
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "pauseSchool", null);
__decorate([
    (0, common_1.Patch)(':id/reactivate'),
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "reactivateSchool", null);
__decorate([
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, update_school_dto_1.UpdateSchoolDto]),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "update", null);
__decorate([
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    (0, common_1.Patch)(':id/admins/:adminId'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('adminId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, update_school_admin_dto_1.UpdateSchoolAdminDto]),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "updateSchoolAdmin", null);
__decorate([
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    (0, common_1.Get)(':id/admins'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "findSchoolAdmins", null);
__decorate([
    (0, roles_decorator_1.Roles)('SUPER_ADMIN'),
    (0, common_1.Post)(':id/admins/:adminId/email-change'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('adminId')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, request_admin_email_change_dto_1.RequestAdminEmailChangeDto, Object]),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "requestAdminEmailChange", null);
__decorate([
    (0, public_decorator_1.Public)(),
    (0, common_1.Post)('verify-admin-email-change'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [verify_admin_email_change_dto_1.VerifyAdminEmailChangeDto]),
    __metadata("design:returntype", void 0)
], SchoolsController.prototype, "verifyAdminEmailChange", null);
exports.SchoolsController = SchoolsController = __decorate([
    (0, common_1.Controller)('schools'),
    __metadata("design:paramtypes", [schools_service_1.SchoolsService])
], SchoolsController);
//# sourceMappingURL=schools.controller.js.map