#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/362290cf0f51e3abd382dcbe79925363ea9aeb35ff976ddbf08da1c68198ee85/contract';
import endContract from '../../snapshots/362290cf0f51e3abd382dcbe79925363ea9aeb35ff976ddbf08da1c68198ee85/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'SchoolPlan',
        members: ['STARTER', 'GROWTH', 'ENTERPRISE'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'SchoolStatus',
        members: ['PENDING', 'ACTIVE', 'SUSPENDED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'SuperAdminStatus',
        members: ['ACTIVE', 'DEACTIVATED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'TenancyMode',
        members: ['SCHEMA', 'DATABASE'],
      }),
      this.createTable({
        schema: 'public',
        table: 'schools',
        columns: [
          col('address', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('admin_email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('admin_first_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('admin_last_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('admin_phone', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('city', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('country', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('db_name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('email_prefix', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('phone', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('plan', '"SchoolPlan"', {
            notNull: true,
            default: lit('STARTER'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'SchoolPlan' } },
          }),
          col('schema_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('school_code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', '"SchoolStatus"', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'SchoolStatus' } },
          }),
          col('tenancy_mode', '"TenancyMode"', {
            notNull: true,
            default: lit('SCHEMA'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'TenancyMode' } },
          }),
          col('updated_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('website', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'super_admins',
        columns: [
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('is_primary', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('must_change_password', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('password_hash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', '"SuperAdminStatus"', {
            notNull: true,
            default: lit('ACTIVE'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'SuperAdminStatus' } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'schools',
        index: 'schools_email_prefix_key',
        columns: ['email_prefix'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'schools',
        index: 'schools_name_key',
        columns: ['name'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'schools',
        index: 'schools_school_code_key',
        columns: ['school_code'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'schools',
        index: 'schools_slug_key',
        columns: ['slug'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'super_admins',
        index: 'super_admins_email_key',
        columns: ['email'],
        extras: { unique: true },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
