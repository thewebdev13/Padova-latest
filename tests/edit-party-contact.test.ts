import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  editPartyContactDefaults,
  personContactSubtitle,
} from '../src/lib/edit-party-contact';

test('editPartyContactDefaults is contact_only with prefilled reason', () => {
  const d = editPartyContactDefaults({
    id: 'p1',
    name: 'Ada',
    email: 'a@x.test',
    phone: '1',
    details: { whatsapp: '+1 555' },
    roles: ['customer'],
  });
  assert.equal(d.party_id, 'p1');
  assert.equal(d.contact_only, true);
  assert.equal(d.reason, 'Update contact details');
  assert.equal(d.title, 'Edit contact');
  assert.equal(d.submit_label, 'Save contact');
  assert.equal(d.whatsapp, '+1 555');
});

test('personContactSubtitle shows WhatsApp when known; Incomplete stays blank', () => {
  assert.equal(personContactSubtitle({}), 'No contact information');
  assert.equal(
    personContactSubtitle({ email: 'a@x.test', phone: '555', details: { whatsapp: 'WA' } }),
    'a@x.test · 555 · WhatsApp WA',
  );
  assert.equal(personContactSubtitle({ email: 'a@x.test' }), 'a@x.test');
});

test('command-form + workspace wire compact Edit contact', () => {
  const form = readFileSync(join(process.cwd(), 'src/components/command-form.tsx'), 'utf8');
  const ws = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(form, /edit_party: 'Edit contact'/);
  assert.match(form, /config\.contact_only && f\.key === 'reason'/);
  assert.match(form, /config\.kind === 'edit_party'[\s\S]*f\.key === 'party_id'/);
  assert.match(ws, /editPartyContactDefaults/);
  assert.match(ws, /personContactSubtitle/);
  assert.match(ws, /Edit contact/);
});
