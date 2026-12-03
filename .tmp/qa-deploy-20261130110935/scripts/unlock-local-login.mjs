import { writeFileSync, mkdirSync } from 'fs';
import { randomBytes } from 'crypto';

process.env.PADOVA_DATABASE_MODE = process.env.PADOVA_DATABASE_MODE || 'local';
const { createDatabase } = await import('../src/lib/db.ts');
const { hashPassword } = await import('../src/lib/credentials.ts');
const { login, clearLoginThrottle } = await import('../src/lib/users.ts');

const db = await createDatabase();
try {
  const staff = await db.query(
    `SELECT id, email, name, role FROM staff WHERE active=true ORDER BY created_at`,
  );
  const owner = staff.rows.find((r) => r.role === 'OWNER') || staff.rows[0];
  if (!owner) throw new Error('no staff');

  await db.transaction(async (tx) => {
    await clearLoginThrottle(tx, owner.email);
    await tx.query('DELETE FROM auth_throttles');
  });

  const password = `PadovaLocal-${randomBytes(6).toString('base64url')}`;
  const hash = hashPassword(password);
  await db.query(
    'UPDATE staff SET password_hash=$2, auth_version=auth_version+1, updated_at=now() WHERE id=$1',
    [owner.id, hash],
  );
  await db.query('DELETE FROM sessions WHERE staff_id=$1', [owner.id]);

  const session = await login(db, { email: owner.email, password });
  mkdirSync('.data/ui-qa', { recursive: true });
  writeFileSync(
    '.data/ui-qa/local-owner.json',
    JSON.stringify({ email: owner.email, password }, null, 2),
  );
  console.log(
    JSON.stringify({
      ok: true,
      email: owner.email,
      password,
      hasToken: Boolean(session?.token),
    }),
  );
} finally {
  if (typeof db.end === 'function') await db.end().catch(() => {});
}
