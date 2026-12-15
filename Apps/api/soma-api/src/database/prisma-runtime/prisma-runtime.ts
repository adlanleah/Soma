import type { PostgresClient } from '@prisma/orm-postgres/runtime';
import type { Contract, SqlStorage } from '@prisma/orm-postgres/contract-types';

export async function createPrismaRuntime<
  TContract extends Contract<SqlStorage>,
>(
  contractJson: unknown,
  connectionUrl: string,
): Promise<PostgresClient<TContract>> {
  const [{ default: postgres }, { contractFromJson }] = await Promise.all([
    import('@prisma/orm-postgres/runtime'),
    import('@prisma/orm-postgres/static'),
  ]);

  const contract = contractFromJson<TContract>(contractJson);

  const client = postgres({
    contract,
    url: connectionUrl,
  });

  await client.connect();

  return client;
}
