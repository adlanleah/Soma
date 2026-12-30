#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/362290cf0f51e3abd382dcbe79925363ea9aeb35ff976ddbf08da1c68198ee85/contract';
import startContract from '../../snapshots/362290cf0f51e3abd382dcbe79925363ea9aeb35ff976ddbf08da1c68198ee85/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d66e419d0448604b1db94791600bdbfecc5c9265c12362260447d9e152df6330/contract';
import endContract from '../../snapshots/d66e419d0448604b1db94791600bdbfecc5c9265c12362260447d9e152df6330/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        schema: 'public',
        table: 'schools',
        index: 'schools_db_name_key',
        columns: ['db_name'],
        extras: { unique: true },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
