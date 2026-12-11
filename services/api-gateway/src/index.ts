import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { ENV, query, requireAuth } from '@karyasprout/shared';

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '15mb' }));

const SERVICES = {
  identity: ENV.IDENTITY_SERVICE_URL,
  listings: ENV.LISTINGS_SERVICE_URL,
  hiring: ENV.HIRING_SERVICE_URL,
  messaging: ENV.MESSAGING_SERVICE_URL,
  operations: ENV.OPERATIONS_SERVICE_URL,
};

function resolveTargetService(path: string, method: string): string | null {
  // Identity domain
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
    return SERVICES.identity;
  }

  // Hiring domain (note: POST /v1/internships/:id/applications routes to hiring!)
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
    return SERVICES.hiring;
  }

  // Listings domain
  if (
    path.startsWith('/v1/internships') ||
    path.startsWith('/v1/student/saved') ||
    path.startsWith('/v1/office-hours') ||
    path.startsWith('/v1/founder/office-hours') ||
    path.startsWith('/v1/founder/roles')
  ) {
    return SERVICES.listings;
  }

  // Messaging, Young Talent Posts & Direct Connections domain
  if (
    path.startsWith('/v1/conversations') ||
    path.startsWith('/v1/posts') ||
    path.startsWith('/v1/connections')
  ) {
    return SERVICES.messaging;
  }

  // Operations domain (admin, reports, billing, automations, reminders, event replay)
  if (
    path.startsWith('/v1/admin') ||
    path.startsWith('/v1/reports') ||
    path.startsWith('/v1/founder/billing') ||
    path.startsWith('/v1/founder/automations') ||
    path.startsWith('/v1/notifications') ||
    path.startsWith('/v1/events/since')
  ) {
    return SERVICES.operations;
  }

  return null;
}

// Aggregated microservices health check
app.get('/health', async (_req, res) => {
  const checks = await Promise.all(
    Object.entries(SERVICES).map(async ([name, url]) => {
      try {
        const resp = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2500) });
        const json = await resp.json();
        return [name, { ok: resp.ok, ...json }];
      } catch (err) {
        return [name, { ok: false, error: err instanceof Error ? err.message : 'unreachable' }];
      }
    })
  );
  const services = Object.fromEntries(checks);
  const allOk = Object.values(services).every((s: any) => s.ok);
  res.status(allOk ? 200 : 503).json({
    gateway: 'api-gateway',
    status: allOk ? 'ok' : 'degraded',
    port: ENV.API_GATEWAY_PORT,
    services,
    timestamp: new Date().toISOString(),
  });
});

// Real-time Server-Sent Events (SSE) stream driven by transactional ks_outbox table
// Pushes minimal non-sensitive change notifications in <1s to authorized participants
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

  const pollOutbox = async () => {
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
        if (seenIds.size > 500) {
          const first = seenIds.values().next().value;
          if (first) seenIds.delete(first);
        }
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
    } catch (err) {
      console.error('[SSE Outbox Poll Error]', err);
    }
  };

  const pollTimer = setInterval(pollOutbox, 800);
  const heartbeatTimer = setInterval(() => {
    if (!closed) {
      res.write(`event: ping\ndata: ${JSON.stringify({ ts: new Date().toISOString() })}\n\n`);
    }
  }, 15000);

  req.on('close', () => {
    closed = true;
    clearInterval(pollTimer);
    clearInterval(heartbeatTimer);
  });
});

// Proxy all /v1/* HTTP routes to downstream microservices
app.use('/v1', async (req: Request, res: Response) => {
  const fullPath = req.originalUrl.split('?')[0];
  const targetBase = resolveTargetService(fullPath, req.method);
  if (!targetBase) {
    res.status(404).json({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: `No microservice registered for ${req.method} ${fullPath}`,
      },
    });
    return;
  }

  const targetUrl = `${targetBase}${req.originalUrl}`;
  const headers: Record<string, string> = {
    'content-type': 'application/json',
  };
  if (req.headers.authorization) headers.authorization = req.headers.authorization;
  if (req.headers.cookie) headers.cookie = req.headers.cookie;

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : JSON.stringify(req.body ?? {}),
    });

    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader('content-type', upstream.headers.get('content-type') || 'application/json');
    res.send(text);
  } catch (err) {
    console.error(`[Gateway Proxy Error -> ${targetUrl}]`, err);
    res.status(502).json({
      error: {
        code: 'UPSTREAM_UNAVAILABLE',
        message: 'Downstream microservice is temporarily unavailable. Please retry.',
      },
    });
  }
});

app.listen(ENV.API_GATEWAY_PORT, () => {
  console.log(`[api-gateway] running on http://localhost:${ENV.API_GATEWAY_PORT}`);
});

