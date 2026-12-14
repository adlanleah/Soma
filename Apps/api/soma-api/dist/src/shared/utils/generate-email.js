"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateUserEmail = generateUserEmail;
exports.generateStudentCode = generateStudentCode;
exports.generateTempPassword = generateTempPassword;
const node_crypto_1 = require("node:crypto");
function generateUserEmail(firstName, lastName, schoolEmailPrefix) {
    const first = firstName.toLowerCase().replace(/[^a-z]/g, '');
    const last = lastName.toLowerCase().replace(/[^a-z]/g, '');
    return `${first}.${last}@${schoolEmailPrefix}.soma.com`;
}
function generateStudentCode(schoolEmailPrefix) {
    const prefix = schoolEmailPrefix.toUpperCase().slice(0, 4);
    const num = (0, node_crypto_1.randomInt)(1000, 10000);
    return `${prefix}-STU-${num}`;
}
function generateTempPassword(length = 12) {
    if (!Number.isInteger(length) || length < 8) {
        throw new Error('Password length must be at least 8 characters');
    }
    const randomPart = (0, node_crypto_1.randomBytes)(length).toString('base64url');
    return `${randomPart.slice(0, length - 3)}!A1`;
}
//# sourceMappingURL=generate-email.js.map