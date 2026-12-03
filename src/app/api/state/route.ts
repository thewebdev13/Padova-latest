import { NextResponse } from 'next/server';
import { currentActor } from '@/lib/auth';
import { database } from '@/lib/db';
import { snapshot, detail } from '@/lib/queries';
import { redactOperationalValue, redactOperationalText } from '@/lib/operational-redaction';
import { databaseUnavailable, temporarilyUnavailable } from '@/lib/service-errors';
import { stateRevision } from '@/lib/state-revision';
import { historicalPreparationIndex } from '@/lib/historical-preparation-store';
import { freshActor } from '@/lib/users';
import {
  queryProfileEnabled,
  queryProfileReport,
  runWithQueryProfile,
} from '@/lib/query-profile';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
/** QA snapshot with hundreds of bookings exceeds the hobby default (~10s). */
export const maxDuration = 60;
export async function GET(request: Request) {
  try {
    const actor = await currentActor();
    if (!actor) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const url = new URL(request.url);
    // Owner-only timing header: no params/rows. Works on QA even if PADOVA_QA env omitted.
    const wantProfile =
      actor.role === 'OWNER' &&
      (queryProfileEnabled() || url.searchParams.get('profile') === '1');
    const run = <T,>(fn: () => Promise<T>) =>
      wantProfile ? runWithQueryProfile(fn) : fn();
    const db = await database();
    const { result, report } = await run(async () => {
      let body: unknown;
      if (url.searchParams.has('revision')) {
        body = { revision: await stateRevision(db, actor) };
      } else if (url.searchParams.has('historical')) {
        body = await historicalPreparationIndex(await freshActor(db, actor), db, {
          search: url.searchParams.get('search') ?? '',
          status: url.searchParams.get('status') ?? 'Prepared booking',
          offset: Number(url.searchParams.get('offset') ?? 0),
        });
      } else if (url.searchParams.has('id')) {
        body = await detail(
          db,
          actor,
          url.searchParams.get('type') ?? '',
          url.searchParams.get('id')!,
        );
      } else {
        const bundleParam = url.searchParams.get('bundle');
        const bundle =
          bundleParam === 'coverage' ||
          bundleParam === 'critical' ||
          bundleParam === 'deferred' ||
          bundleParam === 'full'
            ? bundleParam
            : 'full';
        // Revision + snapshot in parallel — avoids serializing two freshActor/businessDate paths.
        // Coverage embeds revision (KPI shell). Deferred skips revision pairing when client holds it.
        if (bundle === 'deferred') {
          body = await snapshot(db, actor, { bundle: 'deferred' });
        } else if (bundle === 'coverage') {
          body = await snapshot(db, actor, { bundle: 'coverage' });
        } else {
          const [revision, snap] = await Promise.all([
            stateRevision(db, actor),
            snapshot(db, actor, { bundle }),
          ]);
          body = { ...snap, revision };
        }
      }
      return { result: body, report: wantProfile ? queryProfileReport() : null };
    });
    const headers: Record<string, string> = { 'Cache-Control': 'no-store' };
    let payload: unknown = result;
    if (wantProfile && report) {
      // Timings only — no SQL params, row values, or financial amounts.
      payload = { ...(result as object), queryProfile: report };
      headers['x-padova-query-profile'] = '1';
    }
    return NextResponse.json(redactOperationalValue(payload), { headers });
  } catch (e) {
    console.error(redactOperationalText(e instanceof Error ? e.message : 'State read failed'));
    return NextResponse.json(
      { error: databaseUnavailable(e) ? temporarilyUnavailable : 'Unable to load record' },
      { status: databaseUnavailable(e) ? 503 : 400 },
    );
  }
}
