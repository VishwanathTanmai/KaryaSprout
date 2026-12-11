import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { ENV } from './env';

let poolInstance: Pool | null = null;

export function getPool(): Pool {
  if (!poolInstance) {
    const config = ENV.PGHOST && ENV.PGPASSWORD
      ? {
          host: ENV.PGHOST,
          port: ENV.PGPORT,
          database: ENV.PGDATABASE,
          user: ENV.PGUSER,
          password: ENV.PGPASSWORD,
          ssl: ENV.PGSSL ? { rejectUnauthorized: false } : false,
          max: 2,
          idleTimeoutMillis: 10000,
          connectionTimeoutMillis: 15000,
        }
      : {
          connectionString: ENV.DATABASE_URL,
          ssl: ENV.PGSSL ? { rejectUnauthorized: false } : false,
          max: 2,
          idleTimeoutMillis: 10000,
          connectionTimeoutMillis: 15000,
        };

    poolInstance = new Pool(config);
    poolInstance.on('error', (err) => {
      console.error('[DB Pool Error]', err.message);
    });
  }
  return poolInstance;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export interface OutboxInput {
  channel: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  recipientIds: string[];
  payload?: Record<string, unknown>;
}

/**
 * Inserts a minimal, non-sensitive outbox notification event inside an existing DB transaction.
 * Follows KaryaSprout architecture: keep sensitive data out of broadcast payloads; publish IDs/types.
 */
export async function insertOutboxEvent(
  client: PoolClient,
  input: OutboxInput
): Promise<string> {
  const res = await client.query<{ id: string }>(
    `INSERT INTO ks_outbox (channel, event_type, aggregate_type, aggregate_id, recipient_ids, payload)
     VALUES ($1, $2, $3, $4, $5::uuid[], $6::jsonb)
     RETURNING id`,
    [
      input.channel,
      input.eventType,
      input.aggregateType,
      input.aggregateId,
      input.recipientIds,
      JSON.stringify(input.payload || {}),
    ]
  );
  return res.rows[0].id;
}

