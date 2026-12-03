import assert from 'node:assert/strict';
import test from 'node:test';
import {
  acquisitionPercentLabel,
  acquisitionPercentOfFace,
  basisConsumedForFaceUse,
  isMoneyCreditFundingKind,
  moneyCentsLabel,
  remainingAfterFaceUse,
} from '../src/lib/voucher-face-basis';

test('United voucher 1000/800/500 → basis 400, remaining 500/400', () => {
  assert.equal(acquisitionPercentOfFace(100_000, 80_000), 80);
  assert.equal(acquisitionPercentLabel(100_000, 80_000), '80% of face');
  assert.equal(
    basisConsumedForFaceUse({
      opening_face_cents: 100_000,
      opening_basis_cents: 80_000,
      face_used_cents: 50_000,
    }),
    40_000,
  );
  assert.deepEqual(
    remainingAfterFaceUse({
      opening_face_cents: 100_000,
      opening_basis_cents: 80_000,
      face_used_cents: 50_000,
    }),
    { remaining_face_cents: 50_000, remaining_basis_cents: 40_000 },
  );
});

test('Hotel credit 500/350 partial use keeps proportional basis', () => {
  assert.equal(acquisitionPercentOfFace(50_000, 35_000), 70);
  assert.equal(
    basisConsumedForFaceUse({
      opening_face_cents: 50_000,
      opening_basis_cents: 35_000,
      face_used_cents: 20_000,
    }),
    14_000,
  );
  assert.deepEqual(
    remainingAfterFaceUse({
      opening_face_cents: 50_000,
      opening_basis_cents: 35_000,
      face_used_cents: 20_000,
    }),
    { remaining_face_cents: 30_000, remaining_basis_cents: 21_000 },
  );
});

test('Unknown ≠ $0 for face/basis helpers', () => {
  assert.equal(basisConsumedForFaceUse({ opening_face_cents: null, opening_basis_cents: 80_000, face_used_cents: 50_000 }), null);
  assert.equal(moneyCentsLabel(null), 'Incomplete');
  assert.equal(moneyCentsLabel(40_000), '$400.00');
  assert.equal(isMoneyCreditFundingKind('Voucher'), true);
  assert.equal(isMoneyCreditFundingKind('Hotel credit'), true);
  assert.equal(isMoneyCreditFundingKind('Points'), false);
});
