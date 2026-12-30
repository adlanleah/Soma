#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/b45d57801bb28df2a0d49084448b3d8d9e2ad5f80a999b469cddd5097d16c5a5/contract';
import endContract from '../../snapshots/b45d57801bb28df2a0d49084448b3d8d9e2ad5f80a999b469cddd5097d16c5a5/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d66e419d0448604b1db94791600bdbfecc5c9265c12362260447d9e152df6330/contract';
import startContract from '../../snapshots/d66e419d0448604b1db94791600bdbfecc5c9265c12362260447d9e152df6330/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addNativeEnumValue({ schema: 'public', typeName: 'SchoolStatus', value: 'PAUSED' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
