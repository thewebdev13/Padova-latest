import assert from 'node:assert/strict';
import test from 'node:test';
import {
  annotateNameHistory,
  isLocalSyntheticDatabase,
  lookupNameLabel,
  proposeNameCombine,
  refusalForPartyMerge,
  weakEvidenceRefusal,
} from '../src/lib/customer-name-guard';

test('Shraga variants suggest Shraga Amit and keep the original label', () => {
  for (const label of ['shraga amitt', 'shraga amit united', 'shraga', 'Shraga']) {
    const found = lookupNameLabel(label);
    assert.equal(found.status, 'approved');
    assert.equal(found.canonical, 'Shraga Amit');
    assert.equal(found.originalLabel.toLowerCase(), label.trim().toLowerCase());
    assert.ok(found.historyLabels.some((item) => item.toLowerCase().includes('shraga')));
  }
  const combined = proposeNameCombine({
    originalLabel: 'shraga amitt',
    typedCanonical: 'Shraga Amit',
    evidence: 'owner_approved_name',
    localSynthetic: true,
  });
  assert.equal(combined.ok, true);
  assert.equal(combined.canonical, 'Shraga Amit');
  assert.equal(combined.paymentsLinked, false);
  assert.equal(combined.partiesMerged, false);
});

test('Natan Cohen does not suggest the Vienna guide Natan', () => {
  const cohen = lookupNameLabel('Natan Cohen');
  assert.equal(cohen.status, 'keep_separate');
  assert.equal(cohen.canonical, null);
  assert.equal(cohen.headline, 'no combine — keep separate');
  assert.match(cohen.reason, /Vienna/);
  assert.ok(!cohen.staysSeparate.includes('Natan Cohen'));
  const guide = lookupNameLabel('Vienna Natan');
  assert.equal(guide.canonical, null);
  assert.match(guide.reason, /Natan Cohen/);
  const bare = lookupNameLabel('Natan');
  assert.equal(bare.canonical, null);
  assert.notEqual(bare.headline, 'Natan Cohen');
  const refused = proposeNameCombine({
    originalLabel: 'Natan Cohen',
    typedCanonical: 'natan Vienna guide',
    localSynthetic: true,
  });
  assert.equal(refused.ok, false);
  assert.match(
    refusalForPartyMerge('Natan Cohen', 'natan Vienna guide', 'same person') || '',
    /separate/,
  );
});

test('Stefansky does not swallow Pinter or the other Stefansky people', () => {
  const shmuel = lookupNameLabel('Shmuel Stefansky');
  assert.equal(shmuel.canonical, 'Shmuel Stefansky');
  assert.ok(shmuel.staysSeparate.includes('Stefansky / Pinter'));
  assert.ok(shmuel.staysSeparate.includes('Chaim Stefansky'));
  const surname = lookupNameLabel('Stefansky');
  assert.equal(surname.canonical, null);
  assert.equal(surname.headline, 'no combine — keep separate');
  const pinter = lookupNameLabel('Pinter');
  assert.equal(pinter.canonical, null);
  assert.match(pinter.reason, /not the payer on every Stefansky trip/);
  const account = lookupNameLabel('stefansky pinter');
  assert.equal(account.canonical, 'Stefansky / Pinter');
  assert.ok(account.staysSeparate.includes('Shmuel Stefansky'));
  assert.equal(
    proposeNameCombine({
      originalLabel: 'Shmuel Stefansky',
      typedCanonical: 'Stefansky / Pinter',
      localSynthetic: true,
    }).ok,
    false,
  );
  assert.match(
    refusalForPartyMerge('Chaim Stefansky', 'Stefansky / Pinter', 'one family account') || '',
    /stay separate/,
  );
  assert.match(
    refusalForPartyMerge('Dovi Pinter', 'Shmuel Stefansky', 'he paid') || '',
    /stay separate|not the payer/,
  );
});

test('KosherLine and Tessler do not become Stefansky travelers', () => {
  for (const label of [
    'KosherLine',
    'KosherLine INC',
    'Tessler',
    'Menachem Tessler',
    'Mayer Katz',
  ]) {
    const found = lookupNameLabel(label);
    assert.equal(found.status, 'keep_separate');
    assert.equal(found.canonical, null);
    assert.match(found.reason, /not Stefansky travelers/);
    assert.ok(found.staysSeparate.includes('Menachem Stefansky'));
  }
  assert.notEqual(lookupNameLabel('Menachem Tessler').canonical, 'Menachem Stefansky');
  assert.match(
    refusalForPartyMerge('Menachem Tessler', 'Menachem Stefansky', 'invoice name') || '',
    /not Stefansky travelers/,
  );
});

test('Marnie Liebman does not merge into Yehuda Chaim Leibman', () => {
  const marnie = lookupNameLabel('Marnie Liebman');
  assert.equal(marnie.canonical, null);
  assert.ok(marnie.staysSeparate.includes('Yehuda Chaim Leibman'));
  const yehuda = lookupNameLabel('Yehuda cham leibman');
  assert.equal(yehuda.canonical, null);
  assert.ok(yehuda.staysSeparate.includes('Marnie Liebman'));
  assert.equal(
    proposeNameCombine({
      originalLabel: 'Marnie Liebman',
      typedCanonical: 'Yehuda Chaim Leibman',
      localSynthetic: true,
    }).ok,
    false,
  );
  assert.match(
    refusalForPartyMerge('Marnie Liebman', 'Yehuda Chaim Leibman', 'brothers') || '',
    /stay separate/,
  );
});

test('a shared card, phone, surname, or invoice-only name is rejected', () => {
  const card = proposeNameCombine({
    originalLabel: 'shraga amitt',
    typedCanonical: 'Shraga Amit',
    evidence: 'shared_card',
    localSynthetic: true,
  });
  assert.equal(card.ok, false);
  assert.match(card.reason, /shared card cannot confirm/i);
  assert.match(weakEvidenceRefusal('shared_phone'), /phone/i);
  assert.match(weakEvidenceRefusal('shared_surname'), /surname/i);
  assert.match(weakEvidenceRefusal('invoice_only_name'), /invoice-only/i);
  assert.match(refusalForPartyMerge('Ada', 'Ada copy', 'same card on file') || '', /card/i);
  assert.equal(refusalForPartyMerge('Ada', 'Ada copy', 'typed twice in the directory'), null);
});

test('combine refuses hosted databases and does not rewrite party identity', () => {
  const remote = proposeNameCombine({
    originalLabel: 'LONLEY CAT',
    typedCanonical: 'Lonely Cat',
    localSynthetic: false,
  });
  assert.equal(remote.ok, false);
  assert.match(remote.reason, /Production and QA are not written/);
  const lonely = lookupNameLabel('lonely cat john chen');
  assert.equal(lonely.canonical, 'Lonely Cat');
  assert.match(lonely.note || '', /stay separate people/);
  assert.equal(lookupNameLabel('John Chen').canonical, null);
  const details = annotateNameHistory({ phone: '555' }, 'shraga amitt', 'Shraga Amit');
  assert.equal(details.merged_into, undefined);
  assert.deepEqual(details.search_aliases, ['shraga amitt']);
  assert.equal((details.name_history as { payments_linked: boolean }[])[0].payments_linked, false);
  assert.equal(isLocalSyntheticDatabase({ DATABASE_URL: 'postgres://cloud' }), false);
  assert.equal(isLocalSyntheticDatabase({ PADOVA_QA: '1' }), false);
  assert.equal(isLocalSyntheticDatabase({ PADOVA_DATABASE_MODE: 'local' }), true);
});
