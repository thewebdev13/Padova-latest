/**
 * Set a STABLE local-only password (never random unless --random).
 *
 *   node scripts/reset-local-user-password.mjs <email> [password]
 *   node scripts/reset-local-user-password.mjs --ensure-owner [email]
 *
 * Default password (local only): PadovaLocal-Owner14!
 * Stop `npm run dev` first if the DB lock is held.
 */
import { writeFileSync, mkdirSync } from 'fs';
import { randomBytes } from 'crypto';

process.env.PADOVA_DATABASE_MODE = 'local';
delete process.env.DATABASE_URL;

/** Stable local password — use every time after DB resets. */
export const LOCAL_STABLE_PASSWORD = 'PadovaLocal-Owner14!';
const DEFAULT_OWNER_EMAIL = 'devuthopian@gmail.com';

const args = process.argv.slice(2).filter(Boolean);
const ensureOwner = args[0] === '--ensure-owner';
const emailArg = (ensureOwner ? args[1] : args[0] || '').trim().toLowerCase();
const passwordArg = ensureOwner ? args[2] : args[1];
const useRandom = args.includes('--random');

const email = emailArg || (ensureOwner ? DEFAULT_OWNER_EMAIL : '');
if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
  console.error(
    'Usage: node scripts/reset-local-user-password.mjs <email> [password]\n' +
      '       node scripts/reset-local-user-password.mjs --ensure-owner [email] [password]',
  );
  process.exit(1);
}

const password = useRandom
  ? `PadovaLocal-${randomBytes(6).toString('base64url')}`
  : String(passwordArg || LOCAL_STABLE_PASSWORD);
if (password.length < 14) {
  console.error('Password must be at least 14 characters');
  process.exit(1);
}

const { createDatabase } = await import('../src/lib/db.ts');
const { hashPassword } = await import('../src/lib/credentials.ts');
const { login, clearLoginThrottle, bootstrapOwner } = await import('../src/lib/users.ts');

const db = await createDatabase();
try {
  if (db.storage === 'padova') {
    throw new Error('REFUSED: not local storage — aborting');
  }

  let staff = await db.query(
    'SELECT id, email, name, role, active FROM staff WHERE lower(email)=lower($1)',
    [email],
  );

  if (!staff.rows.length && ensureOwner) {
    try {
      await bootstrapOwner(db, {
        email,
        name: 'Local Owner',
        password,
      });
    } catch {
      // Owner already exists (common after sheet import) — point that Owner at this email.
      const existingOwner = (
        await db.query(
          `SELECT id FROM staff WHERE role = 'OWNER' ORDER BY created_at LIMIT 1`,
        )
      ).rows[0];
      if (!existingOwner) throw new Error('No OWNER to retarget');
      await db.query(
        `UPDATE staff SET email=$2, name=coalesce(nullif(name,''),'Local Owner'), active=true, updated_at=now() WHERE id=$1`,
        [existingOwner.id, email],
      );
    }
    staff = await db.query(
      'SELECT id, email, name, role, active FROM staff WHERE lower(email)=lower($1)',
      [email],
    );
  }

  if (!staff.rows.length) {
    const all = await db.query('SELECT email, role, active FROM staff ORDER BY created_at');
    console.log(JSON.stringify({ ok: false, error: 'user_not_found', staff: all.rows }, null, 2));
    process.exit(1);
  }

  const user = staff.rows[0];
  const hash = hashPassword(password);

  await db.transaction(async (tx) => {
    await clearLoginThrottle(tx, user.email);
  });
  await db.query(
    'UPDATE staff SET password_hash=$2, auth_version=auth_version+1, updated_at=now(), active=true WHERE id=$1',
    [user.id, hash],
  );
  await db.query('DELETE FROM sessions WHERE staff_id=$1', [user.id]);

  const session = await login(db, { email: user.email, password });
  mkdirSync('.data/ui-qa', { recursive: true });
  const outPath = `.data/ui-qa/local-${email.replace(/[^a-z0-9]+/gi, '-')}.json`;
  writeFileSync(
    outPath,
    JSON.stringify({ email: user.email, password, role: user.role, stable: !useRandom }, null, 2),
  );
  writeFileSync(
    '.data/ui-qa/local-owner.json',
    JSON.stringify(
      {
        email: user.email,
        password,
        note: 'Stable local password. Does not change unless you pass --random.',
      },
      null,
      2,
    ),
  );

  console.log(
    JSON.stringify(
      {
        ok: true,
        local_only: true,
        storage: db.storage,
        email: user.email,
        name: user.name,
        role: user.role,
        password,
        stable: !useRandom,
        hasToken: Boolean(session?.token),
        saved: outPath,
      },
      null,
      2,
    ),
  );
} finally {
  if (typeof db.end === 'function') await db.end().catch(() => {});
  if (typeof db.close === 'function') await db.close().catch(() => {});
  process.exit(process.exitCode || 0);
}
