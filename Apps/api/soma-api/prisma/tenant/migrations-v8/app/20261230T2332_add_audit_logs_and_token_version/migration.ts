#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/302dae7eb40eb8027329383778db89c11b925fc26233d21201bcd667e2275d1c/contract';
import endContract from '../../snapshots/302dae7eb40eb8027329383778db89c11b925fc26233d21201bcd667e2275d1c/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f9c5dc70478aa34723d693d7c598cedd721b40630c35877629035bdd7736470b/contract';
import startContract from '../../snapshots/f9c5dc70478aa34723d693d7c598cedd721b40630c35877629035bdd7736470b/contract.json' with { type: 'json' };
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
          col('user_agent', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'users',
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
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
