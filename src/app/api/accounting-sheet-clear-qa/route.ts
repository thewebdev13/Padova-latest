import { NextResponse } from 'next/server';
import { database } from '@/lib/db';
import { clearQaAccountingSheetImport } from '@/lib/history-accounting-sheet-clear-qa';
import { OWNER_PERMISSIONS, type Actor } from '@/lib/permissions';
import { PADOVA_QA_PROJECT } from '@/lib/project';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** QA only. Owner-authorized scoped clear of 2026 accounting-sheet imports. */
export async function POST(request: Request) {
  try {
    if (process.env.PADOVA_QA !== '1')
      return NextResponse.json({ error: 'Sheet clear only on QA' }, { status: 403 });
    if (process.env.PADOVA_QA_PROJECT_REF !== PADOVA_QA_PROJECT.ref)
      return NextResponse.json({ error: 'QA project ref mismatch' }, { status: 403 });
    const expected = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
    if (!expected)
      return NextResponse.json({ error: 'PADOVA_DIRECTORY_SEED_TOKEN not configured' }, { status: 503 });
    const got = request.headers.get('x-directory-seed-token')?.trim();
    if (!got || got !== expected) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = (await request.json().catch(() => ({}))) as { confirm?: string };
    if (body.confirm !== 'CLEAR_QA_ACCOUNTING_SHEET')
      return NextResponse.json(
        { error: 'confirm must be CLEAR_QA_ACCOUNTING_SHEET' },
        { status: 400 },
      );

    const db = await database();
    if (db.storage !== 'padova')
      return NextResponse.json({ error: 'QA clear requires the hosted schema' }, { status: 403 });
    const staffRow = (
      await db.query(
        `SELECT id, name, role FROM staff WHERE active = true AND role = 'OWNER' ORDER BY created_at LIMIT 1`,
      )
    ).rows[0];
    if (!staffRow) return NextResponse.json({ error: 'No Owner staff on QA' }, { status: 500 });
    const actor: Actor = {
      id: staffRow.id,
      name: staffRow.name,
      role: 'OWNER',
      permissions: [...OWNER_PERMISSIONS],
    };
    const report = await clearQaAccountingSheetImport(db, actor);
    return NextResponse.json(report);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Accounting sheet clear failed';
    const status = /locked|requires the synthetic QA|cannot/.test(message) ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
