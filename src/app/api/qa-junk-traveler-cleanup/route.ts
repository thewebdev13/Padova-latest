import { NextResponse } from 'next/server';
import { database } from '@/lib/db';
import { cleanupQaJunkTravelers } from '@/lib/qa-junk-traveler-cleanup';
import { PADOVA_QA_PROJECT } from '@/lib/project';

export const runtime = 'nodejs';
export const maxDuration = 120;

/** QA only. Owner-authorized Feedback #6 junk traveler/customer cleanup. */
export async function POST(request: Request) {
  try {
    if (process.env.PADOVA_QA !== '1')
      return NextResponse.json({ error: 'Junk cleanup only on QA' }, { status: 403 });
    if (process.env.PADOVA_QA_PROJECT_REF !== PADOVA_QA_PROJECT.ref)
      return NextResponse.json({ error: 'QA project ref mismatch' }, { status: 403 });
    const expected = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
    if (!expected)
      return NextResponse.json({ error: 'PADOVA_DIRECTORY_SEED_TOKEN not configured' }, { status: 503 });
    const got = request.headers.get('x-directory-seed-token')?.trim();
    if (!got || got !== expected) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = (await request.json().catch(() => ({}))) as {
      confirm?: string;
      dryRun?: boolean;
    };
    // Default dry-run. Apply only with explicit confirm token.
    const apply = body.confirm === 'CLEAN_QA_JUNK_TRAVELERS' && body.dryRun !== true;
    if (body.confirm && body.confirm !== 'CLEAN_QA_JUNK_TRAVELERS')
      return NextResponse.json(
        { error: 'confirm must be CLEAN_QA_JUNK_TRAVELERS to apply' },
        { status: 400 },
      );

    const db = await database();
    if (db.storage !== 'padova')
      return NextResponse.json({ error: 'QA cleanup requires the hosted schema' }, { status: 403 });
    const report = await cleanupQaJunkTravelers(db, { dryRun: !apply });
    return NextResponse.json(report);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Junk traveler cleanup failed';
    const status = /locked|requires the synthetic QA|cannot/.test(message) ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
