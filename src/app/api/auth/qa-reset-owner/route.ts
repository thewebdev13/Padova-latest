import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { database } from '@/lib/db';
import { PADOVA_QA_PROJECT } from '@/lib/project';
import { clearLoginThrottle } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * QA-only ops: set a fresh Supabase Auth password for the active Owner (or a named
 * active staff email) so automated verification can sign in without reading the
 * owner's personal password. Gated by directory seed token. Never available off QA.
 */
export async function POST(request: Request) {
  try {
    if (process.env.PADOVA_QA !== '1')
      return NextResponse.json({ error: 'QA owner reset only on QA' }, { status: 403 });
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

    // Owner-only. Optional email must match an active OWNER (never arbitrary staff).
    const body = (await request.json().catch(() => ({}))) as { email?: string };
    const wanted = String(body.email ?? '')
      .trim()
      .toLowerCase();

    const db = await database();
    if (db.storage !== 'padova' || !db.authProvider)
      return NextResponse.json({ error: 'Supabase Auth required' }, { status: 503 });

    const staff = (
      await db.query(
        `SELECT id, email, name, role, active FROM staff
         WHERE active = true AND role = 'OWNER'
           AND ($1 = '' OR lower(email) = $1)
         ORDER BY created_at
         LIMIT 1`,
        [wanted],
      )
    ).rows[0];
    if (!staff)
      return NextResponse.json(
        { error: wanted ? 'No matching active Owner on QA' : 'No active Owner on QA' },
        { status: 404 },
      );

    const password = `PadovaQA-${randomBytes(12).toString('base64url')}`;
    await db.authProvider.update(String(staff.id), {
      password,
      email_confirm: true,
    });
    await db.transaction(async (tx) => {
      await tx.query(
        'UPDATE staff SET auth_version = auth_version + 1, updated_at = now() WHERE id = $1',
        [staff.id],
      );
      await tx.query('DELETE FROM sessions WHERE staff_id = $1', [staff.id]);
      await clearLoginThrottle(tx, String(staff.email));
      await tx.query('DELETE FROM auth_throttles');
    });

    return NextResponse.json(
      {
        ok: true,
        email: String(staff.email),
        name: String(staff.name),
        role: String(staff.role),
        password,
        note: 'One-time QA verification password. Not logged server-side beyond this response.',
      },
      { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } },
    );
  } catch {
    return NextResponse.json({ error: 'Unable to reset QA owner password' }, { status: 500 });
  }
}
