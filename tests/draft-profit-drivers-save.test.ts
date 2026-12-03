import assert from 'node:assert/strict';
import test from 'node:test';
import {
  draftProfitDriversForSave,
  seedDraftProfitDriversFromOperational,
} from '../src/lib/draft-profit-drivers';
import { operationalEntry } from '../src/lib/booking-entry';

test('Amex drivers round-trip through save bag + operational seed', () => {
  const bag = draftProfitDriversForSave({
    profit_credits_rewards_earned: '3',
    profit_extras: '4',
    profit_marriott_extra_10: '55',
    gds_commissionable: 'No',
    sruly_voucher_used: 'Yes',
  });
  assert.equal(bag.profit_credits_rewards_earned, '3');
  assert.equal(bag.profit_extras, '4');
  assert.equal(bag.profit_marriott_extra_10, '55');
  assert.equal(bag.gds_commissionable, 'No');
  assert.equal(bag.sruly_voucher_used, 'Yes');

  const seeded = seedDraftProfitDriversFromOperational({
    how_booked: 'Cash / GDS',
    draft_profit_drivers: bag,
  });
  assert.equal(seeded.profit_credits_rewards_earned, '3');
  assert.equal(seeded.profit_extras, '4');
  assert.equal(seeded.profit_marriott_extra_10, '55');
  assert.equal(seeded.gds_commissionable, 'No');
  assert.equal(seeded.sruly_voucher_used, 'Yes');
});

test('operationalEntry accepts draft_profit_drivers without inventing money', () => {
  const parsed = operationalEntry.parse({
    version: 1,
    sale_known: true,
    how_booked: 'Cash / GDS',
    draft_profit_drivers: {
      profit_credits_rewards_earned: '3.00',
      profit_extras: '4',
      profit_marriott_extra_10: '55',
    },
    references: [],
    new_travelers: [],
    components: [],
    additional_charge: 0,
  });
  assert.equal(parsed.draft_profit_drivers?.profit_extras, '4');
  assert.equal(parsed.draft_profit_drivers?.profit_marriott_extra_10, '55');
});

test('blank driver keys are omitted (Unknown ≠ $0)', () => {
  const bag = draftProfitDriversForSave({
    profit_extras: '',
    profit_marriott_extra_10: '  ',
    profit_credits_rewards_earned: '1',
  });
  assert.deepEqual(bag, { profit_credits_rewards_earned: '1' });
  const seeded = seedDraftProfitDriversFromOperational({
    gds_commissionable: 'Yes',
    draft_profit_drivers: bag,
  });
  assert.equal(seeded.gds_commissionable, 'Yes');
  assert.equal(seeded.profit_credits_rewards_earned, '1');
  assert.equal(seeded.profit_extras, undefined);
});
