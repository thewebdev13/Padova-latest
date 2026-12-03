/**
 * PDF #12e — dry-run then execute El Al company merge on local synthetic DB.
 * Usage: node --import tsx scripts/el-al-company-merge-local.mjs [--execute]
 */
import { mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { createDatabase, migrate } from '../src/lib/db.ts';
import { bootstrapOwner, login, sessionActor } from '../src/lib/users.ts';
import { execute } from '../src/lib/finance.ts';
import {
  EL_AL_ALIAS_NAMES,
  EL_AL_CANONICAL_NAME,
  EL_AL_MERGE_NAMES,
  dryRunElAlCompanyMerge,
} from '../src/lib/company-merge.ts';

const executeMerge = process.argv.includes('--execute');
const out = path.resolve('.data/ui-feedback1-small-things');
mkdirSync(out, { recursive: true });

const db = await createDatabase(true);
await migrate(db);
const password = 'El Al merge local owner password';
const ownerUser = await bootstrapOwner(db, {
  name: 'El Al Merge Owner',
  email: `el-al-merge-${Date.now()}@example.invalid`,
  password,
});
const owner = await sessionActor(
  db,
  (await login(db, { email: ownerUser.email, password })).token,
);

async function cmd(kind, data) {
  return execute(db, owner, { id: randomUUID(), kind, data });
}

const date = '2026-12-02';
const before = {};
for (const name of EL_AL_MERGE_NAMES) {
  const existing = (
    await db.query(
      `SELECT id,name,kind,archived_at,details FROM parties WHERE kind='company' AND lower(name)=lower($1)`,
      [name],
    )
  ).rows[0];
  if (existing) {
    before[name] = existing;
    continue;
  }
  const created = await cmd('party', {
    kind: 'company',
    name,
    roles: ['airline', 'supplier'],
  });
  before[name] = created;
}

const parties = (
  await db.query(
    `SELECT id,name,kind,archived_at,details FROM parties WHERE kind='company' AND archived_at IS NULL`,
  )
).rows;
const dry = dryRunElAlCompanyMerge(parties);
writeFileSync(path.join(out, 'el-al-merge-dry-run.json'), JSON.stringify({ dry, before }, null, 2));
console.log('DRY-RUN:', dry.message);
console.log(JSON.stringify({ ready: dry.ready, badge: dry.badge, also_known_as: dry.also_known_as }, null, 2));

if (!executeMerge) {
  console.log('Pass --execute to merge after reviewing dry-run.');
  await db.close();
  process.exit(dry.ready ? 0 : 1);
}

if (!dry.ready || !dry.keep) {
  console.error('Dry-run not ready; refusing execute.');
  await db.close();
  process.exit(1);
}

for (const merge of dry.merges) {
  await cmd('merge_party', {
    keep_id: dry.keep.id,
    merge_id: merge.id,
    canonical_name: EL_AL_CANONICAL_NAME,
    date,
    reason: 'PDF Feedback 1 #12e — merge El Al company duplicates',
  });
}

const kept = (
  await db.query(`SELECT id,name,details,archived_at FROM parties WHERE id=$1`, [dry.keep.id])
).rows[0];
const aliases = Array.isArray(kept.details?.search_aliases) ? kept.details.search_aliases : [];
const after = {
  keep: kept,
  aliases,
  also_known_as: aliases.length ? `Also known as: ${aliases.join(' · ')}` : null,
  badge: '3 records merged into 1',
  expected_aliases: [...EL_AL_ALIAS_NAMES],
};
writeFileSync(path.join(out, 'el-al-merge-after.json'), JSON.stringify(after, null, 2));
console.log('EXECUTED:', after.also_known_as, after.badge);
await db.close();
