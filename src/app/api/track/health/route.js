import {
  isSupabaseConfigured,
  getClient,
  incrementAggregateInSupabase,
} from '../../../../lib/tracking/supabase.js';

const respond = (body, status = 200) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'no-store' },
});

const getKeepaliveSecret = (request) => {
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return request.headers.get('x-keepalive-secret')?.trim() || '';
};

export async function GET(request) {
  try {
    const query = new URL(request.url, 'http://localhost')
      .searchParams;
    const write = query.get('write') === 'true';
    const expectedSecret =
      process.env.TRACKING_KEEPALIVE_SECRET || '';

    if (write) {
      const providedSecret = getKeepaliveSecret(request);
      if (!expectedSecret || providedSecret !== expectedSecret) {
        return respond(
          {
            ok: false,
            error: 'Unauthorized keepalive request',
            keepaliveConfigured: Boolean(expectedSecret),
          },
          401,
        );
      }
    }

    const configured = isSupabaseConfigured();
    if (!configured) {
      return respond({
        ok: false,
        configured: false,
        keepaliveConfigured: Boolean(expectedSecret),
        message: 'Tracking storage is not configured',
      });
    }

    // Try a simple read against the aggregates table
    try {
      const client = getClient();
      const { error } = await client
        .from('aggregates')
        .select('date', { head: true })
        .limit(1);
      if (error) {
        throw error;
      }

      let wrote = false;
      if (write) {
        // perform a harmless write test (creates or increments a 'health-check' row)
        const now = new Date();
        const dateKey = now.toISOString().slice(0, 10);
        const hourKey = now.getUTCHours();
        wrote = Boolean(
          await incrementAggregateInSupabase({
            dateKey,
            hourKey,
            areaType: 'health-test',
            areaId: 'health-test',
            areaName: 'Health Test',
            kommuneNumber: null,
            country: 'TEST',
            region: 'TEST',
            eventType: 'health_check',
          }),
        );
      }

      return respond({
        ok: true,
        configured: true,
        keepaliveConfigured: Boolean(expectedSecret),
        canQuery: true,
        wrote,
      });
    } catch {
      return respond({
        ok: false,
        configured: true,
        keepaliveConfigured: Boolean(expectedSecret),
        canQuery: false,
        error: 'Tracking storage check failed',
      });
    }
  } catch {
    return respond({ ok: false, error: 'Tracking health check failed' }, 500);
  }
}
