import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bookingsChartTitle,
  inferProductFromHint,
  inferSeriesBucketMode,
  monthTickLabel,
  normalizeMixProductLabel,
  pickAxisLabelIndices,
  pickBarCountIndices,
  shortenAxisLabel,
} from '../src/lib/dashboard-chart-layout';

test('inferSeriesBucketMode: YYYY-MM keys → month, else day', () => {
  assert.equal(inferSeriesBucketMode(['2026-01', '2026-02']), 'month');
  assert.equal(inferSeriesBucketMode(['2026-11-01', '2026-11-02']), 'day');
  assert.equal(bookingsChartTitle('month'), 'Bookings by month');
  assert.equal(bookingsChartTitle('day'), 'Bookings by day');
});

test('pickAxisLabelIndices caps dense ranges and keeps ends', () => {
  const idx = pickAxisLabelIndices(30, 7);
  assert.equal(idx[0], 0);
  assert.equal(idx[idx.length - 1], 29);
  assert.ok(idx.length <= 7);
  assert.deepEqual(pickAxisLabelIndices(5, 7), [0, 1, 2, 3, 4]);
});

test('pickBarCountIndices: sparse shows active; dense caps at top peaks', () => {
  const sparse = pickBarCountIndices([0, 1, 0, 1, 0, 2, 0], {
    maxLabels: 3,
    sparseMaxPoints: 10,
    sparseMaxActive: 5,
  });
  assert.deepEqual(sparse, [1, 3, 5]);

  const dense = pickBarCountIndices(
    Array.from({ length: 30 }, (_, i) => (i === 10 ? 5 : i === 20 ? 3 : i % 7 === 0 ? 1 : 0)),
    { maxLabels: 3, sparseMaxPoints: 10, sparseMaxActive: 5 },
  );
  assert.ok(dense.length <= 3);
  assert.ok(dense.includes(10), 'includes max peak');
});

test('normalizeMixProductLabel: Flight stays; blank/Other → Unclassified or inferred', () => {
  assert.equal(normalizeMixProductLabel('Flight'), 'Flight');
  assert.equal(normalizeMixProductLabel('Hotel'), 'Hotel');
  assert.equal(normalizeMixProductLabel(null), 'Unclassified');
  assert.equal(normalizeMixProductLabel('Other'), 'Unclassified');
  assert.equal(normalizeMixProductLabel('Other', 'TLV-EWR'), 'Flight');
  assert.equal(normalizeMixProductLabel('', '2 nights hotel Dubai'), 'Hotel');
  assert.equal(inferProductFromHint('car rental LAX'), 'Car');
  assert.equal(shortenAxisLabel('Jan 2026', 'month', true), 'Jan');
  assert.equal(shortenAxisLabel('Jan 2026', 'month', false), 'Jan 2026');
  assert.equal(monthTickLabel('Jan 2026', '2026-01', null), "Jan '26");
  assert.equal(monthTickLabel('Mar 2026', '2026-03', '2026-01'), 'Mar');
  assert.equal(monthTickLabel('Jan 2027', '2027-01', '2026-12'), "Jan '27");
});
