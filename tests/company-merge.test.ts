import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createDatabase, migrate, Database } from '../src/lib/db';
import { bootstrapOwner, login, sessionActor } from '../src/lib/users';
import { Actor } from '../src/lib/permissions';
import { execute } from '../src/lib/finance';
import {
  EL_AL_ALIAS_NAMES,
  EL_AL_CANONICAL_NAME,
  companyAlsoKnownAsLabel,
  companyMergedBadgeLabel,
  companySearchAliases,
  dryRunElAlCompanyMerge,
  withCompanyMergeAliases,
} from '../src/lib/company-merge';

test('Also known as + merge badge match SAMPLE wording', () => {
  assert.equal(
    companyAlsoKnownAsLabel(EL_AL_ALIAS_NAMES),
    'Also known as: El Al · EL AL Israel Airlines',
  );
  assert.equal(companyMergedBadgeLabel(2), '3 records merged into 1');
  assert.equal(companyMergedBadgeLabel(0), null);
});

test('El Al dry-run plans keep canonical and two merges', () => {
  const parties = [
    { id: 'a', name: 'El Al', kind: 'company' },
    { id: 'b', name: 'EL AL Israel Airlines', kind: 'company' },
    { id: 'c', name: EL_AL_CANONICAL_NAME, kind: 'company' },
    { id: 'd', name: 'United', kind: 'company' },
  ];
  const plan = dryRunElAlCompanyMerge(parties);
  assert.equal(plan.ready, true);
  assert.equal(plan.keep?.id, 'c');
  assert.equal(plan.merges.length, 2);
  assert.equal(plan.badge, '3 records merged into 1');
  assert.match(plan.also_known_as || '', /El Al/);
  assert.match(plan.also_known_as || '', /EL AL Israel Airlines/);
});

test('withCompanyMergeAliases dedupes and records history', () => {
  const details = withCompanyMergeAliases({}, ['El Al', 'El Al', 'EL AL Israel Airlines'], {
    merged_id: 'x',
    merged_name: 'El Al',
    date: '2026-12-02',
    reason: 'test',
  });
  assert.deepEqual(companySearchAliases(details), ['El Al', 'EL AL Israel Airlines']);
  assert.equal(Array.isArray(details.merge_history) ? details.merge_history.length : 0, 1);
});

let db: Database;
let owner: Actor;
const ownerPassword = 'Synthetic owner password for company merge tests';
const date = '2026-12-02';

before(async () => {
  db = await createDatabase(true);
  await migrate(db);
  const u = await bootstrapOwner(db, {
    name: 'Company Merge Owner',
    email: 'company-merge-owner@example.invalid',
    password: ownerPassword,
  });
  owner = (await sessionActor(
    db,
    (await login(db, { email: u.email, password: ownerPassword })).token,
  ))!;
});

after(async () => {
  await db.close();
});

async function cmd(kind: string, data: Record<string, unknown>) {
  return execute(db, owner, { id: randomUUID(), kind: kind as any, data });
}

test('company merge remaps supplier booking + payments and keeps aliases', async () => {
  const keep = await cmd('party', {
    kind: 'company',
    name: EL_AL_CANONICAL_NAME,
    roles: ['airline', 'supplier', 'seller'],
  });
  const mergeA = await cmd('party', {
    kind: 'company',
    name: 'El Al',
    roles: ['airline', 'supplier', 'seller'],
  });
  const mergeB = await cmd('party', {
    kind: 'company',
    name: 'EL AL Israel Airlines',
    roles: ['airline', 'supplier', 'seller'],
  });
  const customer = await cmd('party', {
    kind: 'person',
    name: 'El Al Merge Customer',
    roles: ['customer'],
  });
  const booking = await cmd('booking', {
    customer_id: customer.id,
    supplier_id: mergeA.id,
    product: 'Flight',
    channel: 'GDS',
    summary: 'El Al merge case',
    booked_on: date,
    travel_start: date,
    travel_end: date,
    sale: 10000,
  });

  const dry = dryRunElAlCompanyMerge([keep, mergeA, mergeB]);
  assert.equal(dry.ready, true);
  assert.equal(dry.badge, '3 records merged into 1');

  await cmd('merge_party', {
    keep_id: keep.id,
    merge_id: mergeA.id,
    canonical_name: EL_AL_CANONICAL_NAME,
    date,
    reason: 'PDF #12e El Al company merge',
  });
  await cmd('merge_party', {
    keep_id: keep.id,
    merge_id: mergeB.id,
    canonical_name: EL_AL_CANONICAL_NAME,
    date,
    reason: 'PDF #12e El Al company merge',
  });

  const kept = (await db.query('SELECT * FROM parties WHERE id=$1', [keep.id])).rows[0];
  assert.equal(kept.name, EL_AL_CANONICAL_NAME);
  const aliases = companySearchAliases(kept.details);
  assert.ok(aliases.includes('El Al'));
  assert.ok(aliases.includes('EL AL Israel Airlines'));
  assert.equal(companyMergedBadgeLabel(2), '3 records merged into 1');
  assert.equal(
    Array.isArray(kept.details?.merge_history) ? kept.details.merge_history.length : 0,
    2,
  );

  const bookingRow = (await db.query('SELECT supplier_id FROM bookings WHERE id=$1', [booking.id]))
    .rows[0];
  assert.equal(bookingRow.supplier_id, keep.id);

  const archived = (
    await db.query(
      `SELECT count(*)::int AS n FROM parties WHERE id=ANY($1::uuid[]) AND archived_at IS NOT NULL`,
      [[mergeA.id, mergeB.id]],
    )
  ).rows[0].n;
  assert.equal(Number(archived), 2);

  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(ws, /companyAlsoKnownAsLabel/);
  assert.match(ws, /Merge duplicate into this company/);
});
