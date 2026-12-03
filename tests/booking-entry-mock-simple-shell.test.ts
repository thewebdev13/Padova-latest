import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('Simple page kills hybrid: paste travelers + mock rows, no Legal name/Add', () => {
  const entry = readFileSync(join(process.cwd(), 'src/components/booking-entry.tsx'), 'utf8');
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.match(entry, /booking-mock-people-row/);
  assert.match(entry, /booking-mock-traveler-paste/);
  assert.match(entry, /booking-mock-dates-row/);
  assert.match(entry, /booking-mock-confirm-row/);
  assert.match(entry, /booking-mock-notes/);
  assert.doesNotMatch(entry, /Anything else\. Searchable\./);
  assert.doesNotMatch(entry, /Later payments go in the full booking/);
  assert.doesNotMatch(entry, /placeholder="0"/);
  // Legal name / Add hybrid removed — page booking is mock card only.
  const peopleStart = entry.indexOf(
    'mockCard ? (\n                <div className="booking-mock-people-row',
  );
  assert.ok(peopleStart > 0);
  const mockBranch = entry.slice(peopleStart, peopleStart + 12000);
  assert.doesNotMatch(entry, /placeholder="Legal name"/);
  assert.doesNotMatch(entry, /traveler-add-row/);
  assert.doesNotMatch(mockBranch, /Legal name/);
  assert.match(mockBranch, /First and last name/);
  assert.match(mockBranch, /Travelers \(Pax\)/);
  assert.match(mockBranch, /mock-traveler-matches/);
  assert.match(entry, /old Add-traveler hybrid path is removed/);
  assert.match(css, /\.booking-mock-people-row/);
  assert.match(css, /\.booking-mock-money-row/);
  assert.match(css, /display: grid !important/);
  // Money row must NOT use .form-grid (2-col grid killed mock 5-up).
  assert.doesNotMatch(entry, /booking-mock-money-row full form-grid/);
  assert.match(entry, /className="booking-mock-money-row"/);
  assert.match(entry, /booking-mock-through/);
  assert.doesNotMatch(entry, /Where or who\. Past ones are suggested\./);
  assert.match(entry, /simpleMode \? 'booking-mock-type-seg on'/);
  assert.match(css, /\.booking-mock-expand-tabs/);
  assert.match(css, /\.booking-mock-through/);
  assert.match(css, /\.booking-mock-type-seg[\s\S]*border-radius:\s*8px/);
  assert.match(css, /max-width:\s*1050px/);
  assert.match(entry, /!pageMode \? \([\s\S]*Draft saved on this browser/);
  // Page mock card = exact mock fields only — no old Travel More / no How-tab Booked through dupe.
  assert.match(entry, /!mockCard && !simpleMode \?[\s\S]*More Travel Details/);
  assert.match(entry, /howVis\.showBookedThrough && !mockCard \?/);
  assert.match(css, /grid-template-columns:\s*repeat\(5/);
  assert.match(
    css,
    /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*1\.15fr\)\s+minmax\(0,\s*1\.45fr\)/,
  );
  assert.match(css, /\.booking-mock-dates-row\.has-return/);
  assert.match(entry, /booking-mock-dates-row has-return/);
  // Slim Simple: no Airline locator essay under confirmation.
  assert.doesNotMatch(
    entry.slice(
      entry.indexOf('booking-mock-confirm-row'),
      entry.indexOf('booking-mock-confirm-row') + 3600,
    ),
    /Airline locator only \(not Sabre \/ GDS\)\./,
  );
  // Red required * visible on Customer · Depart · Return (not display:none).
  assert.match(entry, /roles: \['customer'\],\s*[\s\S]{0,120}required:\s*true/);
  assert.match(entry, /'travel_start',\s*dateLabels\.start,\s*'date',\s*true/);
  assert.match(entry, /'travel_end',\s*dateLabels\.end,\s*'date',\s*true/);
  assert.doesNotMatch(
    css,
    /\.booking-entry\.booking-entry-mock-simple \.req-star \{[\s\S]{0,40}display:\s*none/,
  );
  // Type-aware Route picker (From ⇄ To) + travelers tags inside control.
  // PDF #4: Simple has Round trip / One way / Multi-city (Return only for round trip).
  assert.match(entry, /booking-mock-route-pick/);
  assert.match(entry, /booking-mock-traveler-control/);
  assert.match(entry, /FlightTripFields/);
  const trip = readFileSync(join(process.cwd(), 'src/components/flight-trip-fields.tsx'), 'utf8');
  assert.match(trip, /aria-label="Trip type"/);
  assert.match(trip, /Round trip/);
  assert.match(trip, /One way/);
  assert.match(trip, /Multi-city/);
  assert.match(trip, /\+ Add another flight/);
  assert.match(css, /\.booking-mock-route-pick/);
  assert.match(css, /\.booking-mock-traveler-control/);
  assert.match(
    css,
    /\.booking-entry\.booking-entry-mock-simple \.search-select-control input/,
  );
  // Prompt 1/7 + 3/8: Excel columns + quiet Online price; Expand only in header segs.
  assert.match(entry, /booking-mock-sheet-extras/);
  assert.match(entry, /booking-mock-online-only/);
  assert.match(entry, /BOOKING_ENTRY_DEPTH\.expand/);
  assert.doesNotMatch(entry, /booking-mock-expand-cta/);
  assert.doesNotMatch(entry, /Blank = Unknown \(not \$0\)/);
  assert.doesNotMatch(entry, /Never invent sale from Paid columns/);
  assert.match(css, /\.booking-mock-sheet-extras/);
  assert.match(css, /\.booking-mock-online-only/);
});
