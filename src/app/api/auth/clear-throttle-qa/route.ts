import { NextResponse } from 'next/server';
import { database } from '@/lib/db';
import { PADOVA_QA_PROJECT } from '@/lib/project';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * QA-only ops: clear login rate-limit buckets after investigation probes or
 * lockouts. Never available when PADOVA_QA is off. Requires directory seed token.
 */
export async function POST(request: Request) {
  try {
    if (process.env.PADOVA_QA !== '1')
      return NextResponse.json({ error: 'Throttle clear only on QA' }, { status: 403 });
    if (process.env.PADOVA_QA_PROJECT_REF !== PADOVA_QA_PROJECT.ref)
      return NextResponse.json({ error: 'QA project ref mismatch' }, { status: 403 });
    const expected = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
    if (!expected)
      return NextResponse.json(
        { error: 'PADOVA_DIRECTORY_SEED_TOKEN not configured' },
        { status: 503 },
      );
    const got = request.headers.get('x-directory-seed-token')?.trim();
    if (!got || got !== expected)
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await database();
    const deleted = await db.transaction(async (tx) => {
      const result = await tx.query('DELETE FROM auth_throttles RETURNING 1 AS n');
      return result.rows.length;
    });
    return NextResponse.json(
      { ok: true, throttles_cleared: deleted },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ error: 'Unable to clear throttles' }, { status: 500 });
  }
}
