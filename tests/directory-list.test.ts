import assert from 'node:assert/strict';
import test from 'node:test';
import {
  directoryRoleLabels,
  filterDirectoryParties,
  directoryFilterOptions,
} from '../src/lib/directory-list';
import { pageSlice, DEFAULT_LIST_PAGE_SIZE } from '../src/components/list-pager';

test('dedupes party ids and keeps sheet customers on Customers', () => {
  const parties = [
    { id: 'a', name: 'Ada', kind: 'person', roles: ['customer'] },
    { id: 'a', name: 'Ada dup', kind: 'person', roles: ['customer'] },
    { id: 'b', name: 'Ben', kind: 'person', roles: ['traveler'] },
    { id: 'c', name: 'Corp', kind: 'company', roles: ['customer'] },
  ];
  const list = filterDirectoryParties('People & Families', parties, {
    filter: 'All',
    query: '',
    sort: 'name',
  });
  assert.equal(list.length, 3);
  assert.deepEqual(
    list.map((p) => p.id),
    ['a', 'b', 'c'],
  );
});

test('Customers filter excludes travelers-only; search resets uniqueness', () => {
  const parties = [
    { id: '1', name: 'Sheet Customer', kind: 'person', roles: ['customer', 'traveler'] },
    { id: '2', name: 'Only Traveler', kind: 'person', roles: ['traveler'] },
  ];
  const customers = filterDirectoryParties('People & Families', parties, {
    filter: 'Customers',
    query: '',
    sort: 'name',
  });
  assert.equal(customers.length, 1);
  assert.equal(customers[0].id, '1');
  const search = filterDirectoryParties('People & Families', parties, {
    filter: 'All',
    query: 'sheet',
    sort: 'name',
  });
  assert.equal(search.length, 1);
});

test('Companies / Suppliers / Sources page scopes do not leak customers', () => {
  const parties = [
    { id: 'p', name: 'Person', kind: 'person', roles: ['customer'] },
    { id: 'co', name: 'Acme', kind: 'company', roles: ['customer'] },
    { id: 'su', name: 'Delta', kind: 'company', roles: ['airline', 'supplier'] },
    { id: 'se', name: 'Points Seller', kind: 'person', roles: ['seller'] },
  ];
  // Companies lists every organization (including supplier orgs); person customers stay out.
  assert.deepEqual(
    filterDirectoryParties('Companies', parties, { filter: 'All', query: '', sort: 'name' }).map(
      (p) => p.id,
    ),
    ['co', 'su'],
  );
  assert.deepEqual(
    filterDirectoryParties('Suppliers', parties, { filter: 'All', query: '', sort: 'name' }).map(
      (p) => p.id,
    ),
    ['su'],
  );
  assert.deepEqual(
    filterDirectoryParties('Sources & Brokers', parties, {
      filter: 'All',
      query: '',
      sort: 'name',
    }).map((p) => p.id),
    ['se'],
  );
  assert.deepEqual(directoryFilterOptions('Companies'), ['All']);
});

test('role labels dedupe and pager shows range past page size', () => {
  assert.deepEqual(directoryRoleLabels(['customer', 'customer', 'traveler']), [
    'customer',
    'traveler',
  ]);
  const rows = Array.from({ length: 25 }, (_, i) => ({
    id: String(i),
    name: `P${i}`,
    kind: 'person',
    roles: ['customer'],
  }));
  const list = filterDirectoryParties('People & Families', rows, {
    filter: 'All',
    query: '',
    sort: 'name',
  });
  const pager = pageSlice(list, 2, DEFAULT_LIST_PAGE_SIZE);
  assert.equal(pager.pageSize, 12);
  assert.equal(pager.total, 25);
  assert.equal(pager.from, 13);
  assert.equal(pager.to, 24);
  assert.equal(pager.items.length, 12);
});
