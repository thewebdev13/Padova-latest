import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyPmRow, isPmHeader, parsePmAccountingCsv } from '../src/lib/history-pm-sheet';

test('PM header and BRWS5J example classify for attach without inventing money', () => {
  const matrix = parsePmAccountingCsv(
    [
      '%,client,,,PRICE GIVEN TO CLIENT,charged,new rate,Payed CC,Payed TC,Original Rate,Name of Passengers,Route,Date of Booking,Date of Travel,Airline refrence,Account Under,Cap1 Reference,Travel Credit,Website,Worked,Denied Rate,Denied Amount,not cap1,NOTES,Agents to avoid,Good Agent',
      ',,,,,,$592.68,$612.52,$178.08,$790.60,"Shmuel Padawer",SOF - TLV,"Jan 4, 2026","January 18, 2026",BRWS5J,Shmuel Padawer,H-IFCGWM,$197.92,,Done,,Rob,FALSE,,,',
    ].join('\n'),
  );
  assert.equal(isPmHeader(matrix[0]), true);
  const decision = classifyPmRow(2, matrix[1]);
  assert.equal(decision.action, 'attach');
  if (decision.action === 'attach') {
    assert.equal(decision.airlinePnr, 'BRWS5J');
    assert.equal(decision.cap1Reference, 'H-IFCGWM');
    assert.equal(decision.originalRateCents, 79060);
    assert.equal(decision.newRateCents, 59268);
    assert.equal(decision.payedCcText, '$612.52');
    assert.equal(decision.travelCreditText, '$197.92');
  }
});

test('PM row without PNR or Cap1 stays in review', () => {
  const decision = classifyPmRow(2, Array.from({ length: 26 }, () => ''));
  assert.equal(decision.action, 'review');
});
