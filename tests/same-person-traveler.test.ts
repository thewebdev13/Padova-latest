import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  exactSamePersonTravelerMatches,
  partyAlreadyTraveler,
  partyReusableAsTraveler,
  rolesWithTraveler,
  samePersonCustomerTravelerMatch,
} from '../src/lib/same-person-traveler';

test('customer name match reuses same person as traveler', () => {
  const customer = {
    id: 'c1',
    name: 'Shraga Amit',
    kind: 'person',
    roles: ['customer'],
  };
  assert.equal(samePersonCustomerTravelerMatch('Shraga Amit', customer), true);
  assert.equal(samePersonCustomerTravelerMatch('  shraga amit  ', customer), true);
  assert.equal(samePersonCustomerTravelerMatch('Other Person', customer), false);
  assert.equal(samePersonCustomerTravelerMatch('', customer), false);
  assert.equal(partyAlreadyTraveler(customer), false);
  assert.deepEqual(rolesWithTraveler(customer.roles), ['customer', 'traveler']);
});

test('exact matches stay unique — never invent a merge', () => {
  const parties = [
    { id: 'a', name: 'Dana Levi', kind: 'person', roles: ['customer'] },
    { id: 'b', name: 'Dana Levi', kind: 'person', roles: ['traveler'] },
    { id: 'c', name: 'Other', kind: 'person', roles: ['traveler'] },
  ];
  const hits = exactSamePersonTravelerMatches('Dana Levi', parties);
  assert.equal(hits.length, 2);
  assert.equal(exactSamePersonTravelerMatches('Nobody', parties).length, 0);
  assert.equal(partyReusableAsTraveler({ id: 'x', kind: 'company', roles: ['customer'] }), false);
});

test('booking entry wires Same as customer + role ensure; finance adds traveler role', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /Same as customer/);
  assert.match(entry, /samePersonCustomerTravelerMatch/);
  assert.match(entry, /linkTravelerPerson/);
  assert.match(entry, /rolesWithTraveler/);

  const finance = readFileSync(join(process.cwd(), 'src/lib/finance.ts'), 'utf8');
  assert.match(finance, /ensurePartyHasTravelerRole/);

  const directory = readFileSync(join(process.cwd(), 'src/app/api/directory/route.ts'), 'utf8');
  assert.match(directory, /customer','payer'/);
});
