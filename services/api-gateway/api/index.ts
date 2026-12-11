process.env.KS_EMBEDDED = '1';

import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { query, requireAuth } from '@karyasprout/shared';
import identityApp from '@karyasprout/identity-service';
import listingsApp from '@karyasprout/listings-service';
import hiringApp from '@karyasprout/hiring-service';
import messagingApp from '@karyasprout/messaging-service';
import operationsApp from '@karyasprout/operations-service';

const app = express();
app.use(cors({ origin: true, credentials: true }));

function resolveServiceApp(path: string, method: string) {
  if (
    path.startsWith('/v1/auth') ||
    path.startsWith('/v1/profile') ||
    path.startsWith('/v1/student/profile') ||
    path.startsWith('/v1/student/resume') ||
    path.startsWith('/v1/student/voice-intro') ||
    path.startsWith('/v1/referrals') ||
    path.startsWith('/v1/leaderboard') ||
    path.startsWith('/v1/startups') ||
    path.startsWith('/v1/founder/company') ||
    path.startsWith('/v1/campus')
  ) {
    return identityApp;
  }

  if (
    (method === 'POST' && /^\/v1\/internships\/[^/]+\/applications$/.test(path)) ||
    path.startsWith('/v1/student/applications') ||
    path.startsWith('/v1/student/invites') ||
    path.startsWith('/v1/applications') ||
    path.startsWith('/v1/founder/pipeline') ||
    path.startsWith('/v1/founder/slots') ||
    path.startsWith('/v1/founder/invites') ||
    path.startsWith('/v1/founder/analytics') ||
    path.startsWith('/v1/ship-tests')
  ) {
    return hiringApp;
  }

  if (
    path.startsWith('/v1/internships') ||
    path.startsWith('/v1/student/saved') ||
    path.startsWith('/v1/office-hours') ||
    path.startsWith('/v1/founder/office-hours') ||
    path.startsWith('/v1/founder/roles')
  ) {
    return listingsApp;
  }

  if (
    path.startsWith('/v1/conversations') ||
    path.startsWith('/v1/posts') ||
    path.startsWith('/v1/connections')
  ) {
    return messagingApp;
  }

  if (
    path.startsWith('/v1/admin') ||
    path.startsWith('/v1/reports') ||
    path.startsWith('/v1/founder/billing') ||
    path.startsWith('/v1/founder/automations') ||
    path.startsWith('/v1/notifications') ||
    path.startsWith('/v1/events/since')
  ) {
    return operationsApp;
  }

  return null;
}

app.get('/health', async (_req: Request, res: Response) => {
  try {
    await query('SELECT 1');
    res.json({
      gateway: 'api-gateway',
      mode: 'vercel-serverless',
      status: 'ok',
      services: {
        identity: { ok: true, status: 'ok' },
        listings: { ok: true, status: 'ok' },
        hiring: { ok: true, status: 'ok' },
        messaging: { ok: true, status: 'ok' },
        operations: { ok: true, status: 'ok' },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      gateway: 'api-gateway',
      mode: 'vercel-serverless',
      status: 'degraded',
      error: err instanceof Error ? err.message : 'db_error',
      timestamp: new Date().toISOString(),
    });
  }
});

// Serverless-friendly SSE stream (polls outbox for up to 25s, then lets EventSource auto-reconnect cleanly)
app.get('/v1/events/stream', requireAuth(), async (req: Request, res: Response) => {
  const actorId = req.actor!.id;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let lastSeen =
    typeof req.query.since === 'string' && !Number.isNaN(Date.parse(req.query.since))
      ? req.query.since
      : new Date().toISOString();

  res.write(`event: connected\ndata: ${JSON.stringify({ actorId, syncedAt: lastSeen })}\n\n`);

  const seenIds = new Set<string>();
  let closed = false;

  const pollOnce = async () => {
    if (closed) return;
    try {
      const result = await query<{
        id: string;
        channel: string;
        event_type: string;
        aggregate_type: string;
        aggregate_id: string;
        payload: Record<string, unknown>;
        created_at: Date;
      }>(
        `SELECT id, channel, event_type, aggregate_type, aggregate_id, payload, created_at
         FROM ks_outbox
         WHERE created_at >= $1::timestamptz
           AND $2::uuid = ANY(recipient_ids)
         ORDER BY created_at ASC
         LIMIT 50`,
        [lastSeen, actorId]
      );

      for (const row of result.rows) {
        if (seenIds.has(row.id)) continue;
        seenIds.add(row.id);
        lastSeen = new Date(row.created_at).toISOString();
        res.write(
          `event: outbox\ndata: ${JSON.stringify({
            id: row.id,
            channel: row.channel,
            eventType: row.event_type,
            aggregateType: row.aggregate_type,
            aggregateId: row.aggregate_id,
            payload: row.payload,
            createdAt: lastSeen,
          })}\n\n`
        );
      }
    } catch {
      // ignore transient poll error; client will reconnect
    }
  };

  const interval = setInterval(() => void pollOnce(), 2500);
  const timeout = setTimeout(() => {
    closed = true;
    clearInterval(interval);
    res.end();
  }, 24000);

  req.on('close', () => {
    closed = true;
    clearInterval(interval);
    clearTimeout(timeout);
  });

  await pollOnce();
});

app.use((req: Request, res: Response, next: NextFunction) => {
  const path = req.originalUrl.split('?')[0];
  const target = resolveServiceApp(path, req.method);
  if (!target) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${path}` } });
    return;
  }
  return target(req, res, next);
});

export default app;

