import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BOOKING_ENTRY_SHELL_RULES } from '../src/lib/booking-entry-shell';

test('Prompt 25: list/hash open uses BookingEntry shell (same as New)', () => {
  assert.ok(BOOKING_ENTRY_SHELL_RULES.includes('list_open_uses_entry_shell'));
  const workspace = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(workspace, /openBookingEntryShell/);
  assert.match(workspace, /entryDepth:\s*depth/);
  assert.match(workspace, /entry_depth:\s*opts\.entryDepth/);
  assert.match(workspace, /void openBookingEntryShell\(b\.id,\s*\{\s*depth:\s*'simple'\s*\}\)/);
  assert.match(
    workspace,
    /Prompt 25: leave entry shell → Bookings list \(not the old Messages View\)/,
  );
  assert.match(workspace, /booking-view-messages/);
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  assert.match(entry, /defaults\?\.entry_depth/);
});
