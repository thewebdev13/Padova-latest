import { NextResponse } from 'next/server';
import { database } from '@/lib/db';
import { rehearseAccountingRows } from '@/lib/history-accounting-rehearsal';
import { OWNER_PERMISSIONS, type Actor } from '@/lib/permissions';
import { PADOVA_QA_PROJECT } from '@/lib/project';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** QA only. Posts the main 2026 accounting tab. Does not create payments. */
export async function POST(request: Request) {
  try {
    if (process.env.PADOVA_QA !== '1')
      return NextResponse.json({ error: 'Accounting sheet upload only on QA' }, { status: 403 });
    if (process.env.PADOVA_QA_PROJECT_REF !== PADOVA_QA_PROJECT.ref)
      return NextResponse.json({ error: 'QA project ref mismatch' }, { status: 403 });
    const expected = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
    if (!expected)
      return NextResponse.json({ error: 'PADOVA_DIRECTORY_SEED_TOKEN not configured' }, { status: 503 });
    const got = request.headers.get('x-directory-seed-token')?.trim();
    if (!got || got !== expected) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = (await request.json()) as { matrix?: unknown; headerSheetRow?: unknown };
    if (!Array.isArray(body.matrix) || body.matrix.length < 2 || body.matrix.length > 3000)
      return NextResponse.json({ error: 'matrix must be the accounting sheet rows' }, { status: 400 });
    const matrix = body.matrix.map((row) => {
      if (!Array.isArray(row)) throw new Error('Each sheet row must be an array');
      return row.slice(0, 19).map((cell) => (cell == null ? '' : String(cell)));
    });
    if (matrix[0]?.[3] !== 'Sale Price')
      return NextResponse.json({ error: 'Sheet is not the accounting tab' }, { status: 400 });
    const headerSheetRow =
      body.headerSheetRow == null ? 1 : Number(body.headerSheetRow);
    if (!Number.isInteger(headerSheetRow) || headerSheetRow < 1 || headerSheetRow > 5000)
      return NextResponse.json({ error: 'headerSheetRow must be a positive integer' }, { status: 400 });

    const db = await database();
    if (db.storage !== 'padova')
      return NextResponse.json({ error: 'QA upload requires the hosted schema' }, { status: 403 });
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
    const report = await rehearseAccountingRows(db, matrix, {
      actor,
      allowQa: true,
      headerSheetRow,
    });
    return NextResponse.json(report);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Accounting sheet upload failed';
    const status = /locked|requires the synthetic QA|cannot post/.test(message) ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
