import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  bookingTravelerAddReviseDefaults,
  bookingTravelerPasteMatch,
  bookingTravelerTags,
} from '../src/lib/booking-travelers-tab';

const parties = [
  { id: 'p1', name: 'Roni Cohen' },
  { id: 'p2', name: 'Yossi Cohen' },
  { id: 'p3', name: 'Alex Smith' },
  { id: 'p3b', name: 'Alex Smith' },
];

test('traveler tags mark cancelled; unnamed stays Unnamed', () => {
  assert.deepEqual(
    bookingTravelerTags([
      { id: 'p1', name: 'Roni Cohen', status: 'Active' },
      { id: 'p2', name: 'Yossi Cohen', status: 'Cancelled' },
      { id: '', name: 'skip' },
      null,
    ]),
    [
      { id: 'p1', name: 'Roni Cohen', cancelled: false },
      { id: 'p2', name: 'Yossi Cohen', cancelled: true },
    ],
  );
  assert.equal(bookingTravelerTags([{ id: 'x', name: '  ' }])[0].name, 'Unnamed');
});

test('paste match is exact-name only; ambiguous / multi-match → review', () => {
  assert.equal(bookingTravelerPasteMatch({ paste: '', parties, linkedIds: [] }).status, 'empty');
  assert.equal(
    bookingTravelerPasteMatch({ paste: 'Alex and Jamie Winter', parties, linkedIds: [] }).status,
    'review',
  );
  assert.equal(
    bookingTravelerPasteMatch({ paste: 'Alex Smith', parties, linkedIds: [] }).status,
    'review',
  );
  const ready = bookingTravelerPasteMatch({
    paste: 'Roni Cohen, Yossi Cohen',
    parties,
    linkedIds: ['p1'],
  });
  assert.equal(ready.status, 'ready');
  assert.deepEqual(ready.traveler_ids, ['p2']);
  assert.equal(
    bookingTravelerPasteMatch({ paste: 'New Person', parties, linkedIds: [] }).status,
    'need_create',
  );
  assert.equal(
    bookingTravelerPasteMatch({ paste: 'Roni Cohen', parties, linkedIds: ['p1'] }).message,
    'Those travelers are already on this booking.',
  );
});

test('revise defaults seed Additional travelers only when ids known', () => {
  assert.deepEqual(bookingTravelerAddReviseDefaults('b1'), { booking_id: 'b1' });
  assert.deepEqual(bookingTravelerAddReviseDefaults('b1', ['p2', 'p2', '']), {
    booking_id: 'b1',
    traveler_ids: ['p2'],
  });
});

test('booking Travelers tab wires tags + paste → revise', () => {
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /booking-traveler-tags/);
  assert.match(workspace, /bookingTravelerPasteMatch/);
  assert.match(workspace, /bookingTravelerAddReviseDefaults/);
  assert.match(workspace, /Paste a list/);
  const form = readFileSync(join(process.cwd(), 'src/components/command-form.tsx'), 'utf8');
  assert.match(form, /Array\.isArray\(config\.defaults\.traveler_ids\)/);
});
