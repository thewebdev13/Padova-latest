import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDraftProfit,
  howBookedFromMethodName,
  profitFamilyFromMethodName,
  resolveProfitFamily,
} from '../src/lib/profit-by-how-booked';
import {
  buildBookedThroughOptions,
  canonicalBookingSourceName,
  isHiddenBookingSourceMethod,
  resolveBookedThroughSelection,
} from '../src/lib/booking-source-methods-ui';

test('Sruly non-commissionable: $50 PNR + $30 voucher in breakdown', () => {
  const incomplete = computeDraftProfit({
    howBooked: 'Cash / GDS',
    drivers: { sale: 100_000, ticket_cost: 80_000 },
    gds_commissionable: 'No',
  });
  assert.equal(incomplete.status, 'incomplete');
  assert.match(incomplete.missing_hint, /voucher/i);

  const r = computeDraftProfit({
    howBooked: 'Cash / GDS',
    drivers: { sale: 100_000, ticket_cost: 80_000 },
    gds_commissionable: 'No',
    sruly_voucher_used: true,
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.formula_unconfirmed, false);
  // 1000 - 800 - 50 - 30 = 120
  assert.equal(r.profit_cents, 12_000);
  assert.ok(r.breakdown.some((l) => /PNR fee/i.test(l.label) && l.amount_cents === -5_000));
  assert.ok(r.breakdown.some((l) => /voucher fee/i.test(l.label) && l.amount_cents === -3_000));
});

test('Sruly commissionable: no $50; 50%/60% from who created PNR; % editable', () => {
  const sruly = computeDraftProfit({
    howBooked: 'Cash / GDS',
    drivers: {
      sale: 100_000,
      ticket_cost: 80_000,
      gross_commission: 20_000,
      our_commission_share_bps: 5_000,
    },
    gds_commissionable: 'Yes',
    pnr_created_by: 'sruly',
  });
  assert.equal(sruly.status, 'ok');
  // 1000 - 800 + 100 (50% of 200) = 300
  assert.equal(sruly.profit_cents, 30_000);
  assert.ok(!sruly.breakdown.some((l) => /PNR fee/i.test(l.label)));

  const we = computeDraftProfit({
    howBooked: 'Cash / GDS',
    drivers: {
      sale: 100_000,
      ticket_cost: 80_000,
      gross_commission: 20_000,
      our_commission_share_bps: 6_000,
    },
    gds_commissionable: 'Yes',
    pnr_created_by: 'us',
  });
  // 1000 - 800 + 120 = 320
  assert.equal(we.profit_cents, 32_000);

  const override = computeDraftProfit({
    howBooked: 'Cash / GDS',
    drivers: {
      sale: 100_000,
      ticket_cost: 80_000,
      gross_commission: 20_000,
      our_commission_share_bps: 7_000, // staff override 70%
    },
    gds_commissionable: 'Yes',
    pnr_created_by: 'sruly',
  });
  // 1000 - 800 + 140 = 340
  assert.equal(override.profit_cents, 34_000);
});

test('Hotel Sruly commission: 90% of gross counts as expected', () => {
  const incomplete = computeDraftProfit({
    howBooked: 'Hotel with commission',
    drivers: { sale: 100_000, hotel_cost: 80_000 },
  });
  assert.equal(incomplete.status, 'incomplete');

  const ok = computeDraftProfit({
    howBooked: 'Hotel with commission',
    drivers: {
      sale: 100_000,
      hotel_cost: 80_000,
      gross_commission: 10_000, // $100 gross → $90 our share
    },
  });
  assert.equal(ok.status, 'ok');
  // 1000 - 800 + 90 = 290
  assert.equal(ok.profit_cents, 29_000);
  assert.ok(ok.breakdown.some((l) => /expected commission/i.test(l.label)));
});

test('Marriott extra 10%: typed amount only (no auto calc)', () => {
  const r = computeDraftProfit({
    howBooked: 'Hotel with commission',
    drivers: {
      sale: 100_000,
      hotel_cost: 80_000,
      hotel_commission_amount: 9_000,
      marriott_extra_10: 7_500, // staff typed — not 10% of anything
    },
  });
  assert.equal(r.status, 'ok');
  // 1000 - 800 + 90 - 75 = 215
  assert.equal(r.profit_cents, 21_500);
  assert.ok(r.breakdown.some((l) => /Marriott/i.test(l.label) && l.amount_cents === -7_500));
});

test('Cap1: face credit required; rewards optional; voucher at cost-to-us', () => {
  const incomplete = computeDraftProfit({
    howBooked: 'Capital One',
    methodName: 'Capital One Travel',
    drivers: { sale: 100_000, cap1_cost: 80_000 },
  });
  assert.equal(incomplete.status, 'incomplete');
  assert.match(incomplete.missing_hint, /capital one credit|face/i);
  assert.equal(incomplete.incomplete_label, 'Incomplete – needs info');

  // Empty rewards still computes (rule #6 — never Incomplete alone).
  const ok = computeDraftProfit({
    howBooked: 'Capital One',
    methodName: 'Capital One Travel',
    drivers: {
      sale: 100_000,
      cap1_cost: 80_000,
      cap1_face_credit: 5_000,
      voucher_cost_on_cap1: 2_000,
    },
  });
  assert.equal(ok.status, 'ok');
  // 1000 - 800 + 50 - 20 = 230
  assert.equal(ok.profit_cents, 23_000);
  assert.ok(ok.breakdown.some((l) => /face/i.test(l.label)));
  assert.ok(ok.breakdown.some((l) => /voucher cost/i.test(l.label)));
});

test('Amex Biz Plat: discounted cost; ignore 35% rebate; rewards optional', () => {
  const r = computeDraftProfit({
    methodName: 'Amex Travel / Business Platinum',
    howBooked: 'Cash / GDS',
    drivers: { sale: 100_000, amex_cost: 85_000 },
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.family, 'amex_travel');
  // 1000 - 850 = 150 — no rebate line
  assert.equal(r.profit_cents, 15_000);
  assert.ok(!r.breakdown.some((l) => /35\s*%/.test(l.label + (l.detail || ''))));
  assert.ok(!r.breakdown.some((l) => /^rebate$/i.test(l.label)));
});

test('Hotel credit (FHR): cost-to-us', () => {
  const r = computeDraftProfit({
    howBooked: 'Hotel at program rate (FHR)',
    drivers: { sale: 100_000, ticket_cost: 70_000 },
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.profit_cents, 30_000);
  assert.ok(r.breakdown.some((l) => /cost to us/i.test(l.label)));
});

test('Points: Sale − points×cpp − cash taxes', () => {
  const r = computeDraftProfit({
    howBooked: 'Points (Padova-owned)',
    methodName: 'Award Booking',
    drivers: {
      sale: 100_000,
      points_used: 60_000,
      cost_per_point_cents: 120, // 1.2¢
      taxes_cash: 8_600,
    },
  });
  assert.equal(r.status, 'ok');
  // 1000 - 720 - 86 = 194
  assert.equal(r.profit_cents, 19_400);
});

test('Outside seller: Sale − seller pay', () => {
  const r = computeDraftProfit({
    howBooked: 'Outside seller',
    drivers: { sale: 100_000, seller_paid: 82_000 },
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.profit_cents, 18_000);
});

test('Referrer on: 20% of post-fee profit', () => {
  const r = computeDraftProfit({
    howBooked: 'Outside seller',
    drivers: { sale: 100_000, seller_paid: 80_000, referrer_share_bps: 2_000 },
    referrer_enabled: true,
  });
  assert.equal(r.status, 'ok');
  // pre = 200; referrer 20% = 40; net = 160
  assert.equal(r.profit_cents, 16_000);
  assert.ok(r.breakdown.some((l) => /referrer/i.test(l.label) && l.amount_cents === -4_000));
});

test('Voucher method: cost-to-us never face', () => {
  const r = computeDraftProfit({
    howBooked: 'Voucher / credit',
    drivers: { sale: 100_000, voucher_cost: 40_000 },
  });
  assert.equal(r.status, 'ok');
  assert.equal(r.profit_cents, 60_000);
  assert.ok(r.breakdown.some((l) => /never face/i.test(String(l.detail || ''))));
});

test('Required driver empty → Incomplete – needs info', () => {
  const r = computeDraftProfit({
    howBooked: 'Capital One',
    drivers: { sale: 100_000, cap1_cost: 80_000 },
  });
  assert.equal(r.status, 'incomplete');
  assert.equal(r.incomplete_label, 'Incomplete – needs info');
  assert.equal(r.profit_cents, null);
});

test('switching family changes formula family (Award vs Cap1 vs Hotel)', () => {
  const drivers = { sale: 100_000, ticket_cost: 80_000, cap1_cost: 80_000, hotel_cost: 80_000 };
  assert.equal(
    resolveProfitFamily({ howBooked: 'Points (Padova-owned)' }),
    'points_award',
  );
  assert.equal(resolveProfitFamily({ howBooked: 'Capital One' }), 'capital_one');
  assert.equal(
    resolveProfitFamily({ howBooked: 'Hotel with commission' }),
    'hotel_commission',
  );
  assert.notEqual(
    computeDraftProfit({ howBooked: 'Capital One', drivers: { ...drivers } }).status,
    computeDraftProfit({
      howBooked: 'Cash / GDS',
      drivers: { sale: 100_000, ticket_cost: 80_000 },
      gds_commissionable: 'No',
      sruly_voucher_used: false,
    }).status,
  );
  void drivers;
});

test('Amex method name resolves amex family even when how_booked is Cash / GDS', () => {
  assert.equal(profitFamilyFromMethodName('Amex Travel / Business Platinum'), 'amex_travel');
  assert.equal(
    resolveProfitFamily({
      howBooked: 'Cash / GDS',
      methodName: 'Amex Travel / Business Platinum',
    }),
    'amex_travel',
  );
});

test('howBookedFromMethodName sync helpers', () => {
  assert.equal(howBookedFromMethodName('Capital One Travel'), 'Capital One');
  assert.equal(howBookedFromMethodName('Award Booking'), 'Points (Padova-owned)');
  assert.equal(howBookedFromMethodName('GDS'), 'Cash / GDS');
});

test('Booked through list: main ways first, hide QA UX, merge aliases', () => {
  const methods = [
    { id: '1', name: 'expedia.com', products: ['Flight', 'Hotel'] },
    { id: '2', name: 'Capital One Travel', products: ['Flight', 'Hotel'] },
    { id: '3', name: 'cheapflightsfares.com', products: ['Flight'] },
    { id: '4', name: 'cheapflightfares.com', products: ['Flight'] },
    { id: '5', name: 'QA UX Booking Method Nov03', products: ['Flight'] },
    { id: '6', name: 'skippedlagged.com', products: ['Flight'] },
    { id: '7', name: 'skiplagged.com', products: ['Flight'] },
    { id: '8', name: 'GDS', products: ['Flight', 'Hotel', 'Car'] },
  ];
  assert.equal(isHiddenBookingSourceMethod('QA UX Booking Method Nov03'), true);
  assert.equal(canonicalBookingSourceName('cheapflightsfares.com'), 'cheapflightfares.com');
  assert.equal(canonicalBookingSourceName('skippedlagged.com'), 'skiplagged.com');

  const { options } = buildBookedThroughOptions({
    methods,
    product: 'Flight',
  });
  assert.ok(!options.some((o) => /QA UX/i.test(o.label)));
  const labels = options.map((o) => o.label);
  const cap1 = labels.indexOf('Capital One Travel');
  const gds = labels.findIndex((l) => /Sruly\s*\/\s*GDS|^GDS$/i.test(l));
  const expedia = labels.indexOf('expedia.com');
  assert.ok(cap1 >= 0 && gds >= 0);
  assert.ok(/Sruly/i.test(labels[gds] || ''));
  assert.ok(expedia < 0 || (cap1 < expedia && gds < expedia));
  assert.equal(options.filter((o) => /cheapflight/.test(o.label)).length, 1);
  assert.equal(options.filter((o) => /skiplagged/.test(o.label)).length, 1);
  assert.ok(options.some((o) => o.group === 'MAIN WAYS'));
  assert.ok(options.some((o) => o.group === 'WEBSITES' || o.label.includes('expedia')));
});

test('resolveBookedThroughSelection virtual hotel commission clears method id', () => {
  const r = resolveBookedThroughSelection('__how__:Hotel with commission', []);
  assert.equal(r.source_method_id, '');
  assert.equal(r.how_booked, 'Hotel with commission');
});

test('TODO(Shmuel) markers are gone from profit module', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const src = readFileSync(join(process.cwd(), 'src/lib/profit-by-how-booked.ts'), 'utf8');
  assert.equal(/TODO\(Shmuel\)/.test(src), false);
  assert.match(src, /SHMUEL-PROFIT-RULES/);
});
