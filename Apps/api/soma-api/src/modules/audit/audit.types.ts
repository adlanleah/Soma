export type AuditJsonValue =
  | string
  | number
  | boolean
  | null
  | AuditJsonValue[]
  | { [key: string]: AuditJsonValue };

export interface AuditInput {
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resource?: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export interface MasterAuditInput extends AuditInput {
  schoolCode?: string;
}

const SENSITIVE_KEYS = [
  'password',
  'token',
  'secret',
  'authorization',
  'cookie',
  'credential',
  'otp',
  'apikey',
  'accesskey',
  'privatekey',
];

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[-_\s]/g, '');

  return SENSITIVE_KEYS.some((sensitive) =>
    normalized.includes(sensitive),
  );
}

function sanitizeValue(
  value: unknown,
  depth = 0,
): AuditJsonValue | undefined {
  if (depth > 10) return '[Maximum depth reached]';

  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map(
      (item) => sanitizeValue(item, depth + 1) ?? null,
    );
  }

  if (typeof value === 'object') {
    const result: Record<string, AuditJsonValue> = {};

    for (const [key, item] of Object.entries(value)) {
      if (isSensitiveKey(key) || item === undefined) continue;

      const sanitized = sanitizeValue(item, depth + 1);

      if (sanitized !== undefined) {
        result[key] = sanitized;
      }
    }

    return result;
  }

  return String(value);
}

export function sanitizeAuditMetadata(
  metadata?: Record<string, unknown>,
): Record<string, AuditJsonValue> | undefined {
  if (!metadata) return undefined;

  const sanitized = sanitizeValue(metadata);

  return sanitized && !Array.isArray(sanitized) &&
    typeof sanitized === 'object'
    ? sanitized
    : undefined;
}
