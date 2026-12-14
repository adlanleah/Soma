import { randomBytes, randomInt } from 'node:crypto';

export function generateUserEmail(
  firstName: string,
  lastName: string,
  schoolEmailPrefix: string,
): string {
  const first = firstName.toLowerCase().replace(/[^a-z]/g, '');
  const last = lastName.toLowerCase().replace(/[^a-z]/g, '');

  return `${first}.${last}@${schoolEmailPrefix}.soma.com`;
}

export function generateStudentCode(schoolEmailPrefix: string): string {
  const prefix = schoolEmailPrefix.toUpperCase().slice(0, 4);
  const num = randomInt(1000, 10000);

  return `${prefix}-STU-${num}`;
}

export function generateTempPassword(length: number = 12): string {
  if (!Number.isInteger(length) || length < 8) {
    throw new Error('Password length must be at least 8 characters');
  }

  const randomPart = randomBytes(length).toString('base64url');

  return `${randomPart.slice(0, length - 3)}!A1`;
}
