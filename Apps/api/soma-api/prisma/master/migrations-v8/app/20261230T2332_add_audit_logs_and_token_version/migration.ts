#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/06e02d9e36c37e7829d1b1cc129327bfff38b86652345b72717a47c8635ff9e3/contract';
import endContract from '../../snapshots/06e02d9e36c37e7829d1b1cc129327bfff38b86652345b72717a47c8635ff9e3/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/b45d57801bb28df2a0d49084448b3d8d9e2ad5f80a999b469cddd5097d16c5a5/contract';
import startContract from '../../snapshots/b45d57801bb28df2a0d49084448b3d8d9e2ad5f80a999b469cddd5097d16c5a5/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'audit_logs',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('actor_email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('actor_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('actor_role', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('ip_address', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('metadata', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('resource', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('resource_id', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('school_code', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('user_agent', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'super_admins',
        column: col('token_version', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_action_created_at_idx',
        columns: ['action', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_actor_id_created_at_idx',
        columns: ['actor_id', 'created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_created_at_idx',
        columns: ['created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_school_code_created_at_idx',
        columns: ['school_code', 'created_at'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
