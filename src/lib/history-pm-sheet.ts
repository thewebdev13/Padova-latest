/**
 * Final client export: `docs/client-csv/PM accounting 2026 - 2026 accounting.csv`
 * Cap1 / price-match evidence. Payed CC, Payed TC, and Travel Credit are NOT receipts.
 * Same Cap1 trip may already exist on the main accounting ledger — do not create a second sale.
 */
import { readMoneyCell, sheetDateToISO } from './history-accounting-sheet';

export const FINAL_PM_ACCOUNTING_CSV_RELATIVE =
  'docs/client-csv/PM accounting 2026 - 2026 accounting.csv';

export type PmDecision =
  | {
      action: 'attach';
      sheetRow: number;
      clientName: string;
      saleCents: number | null;
      originalRateCents: number | null;
      newRateCents: number | null;
      payedCcText: string;
      payedTcText: string;
      travelCreditText: string;
      pax: string[];
      route: string;
      bookedOn: string | null;
      travelDate: string | null;
      airlinePnr: string | null;
      cap1Reference: string | null;
      accountUnder: string;
      website: string;
      worked: string;
      notes: string;
      deniedRateText: string;
      deniedAmountText: string;
      notCap1Text: string;
      agentsToAvoidText: string;
      goodAgentText: string;
    }
  | { action: 'review'; sheetRow: number; reason: string };

function confirmationCode(raw: string): string | null {
  const text = raw.trim();
  if (!/^[A-Za-z0-9-]{4,20}$/.test(text)) return null;
  return text.toUpperCase();
}

function splitPax(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean),
    ),
  ];
}

function moneyOrNull(raw: string): number | null {
  const cell = readMoneyCell(raw);
  if (cell.kind === 'cents' && cell.cents >= 0) return cell.cents;
  return null;
}

/**
 * PM tab columns (0-based):
 * 1 client, 4 PRICE GIVEN TO CLIENT, 6 new rate, 7 Payed CC, 8 Payed TC,
 * 9 Original Rate, 10 passengers, 11 Route, 12 Date of Booking, 13 Date of Travel,
 * 14 Airline refrence, 15 Account Under, 16 Cap1 Reference, 17 Travel Credit,
 * 18 Website, 19 Worked, 20 Denied Rate, 21 Denied Amount, 22 not cap1,
 * 23 NOTES, 24 Agents to avoid, 25 Good Agent
 */
export function classifyPmRow(sheetRow: number, cells: string[]): PmDecision {
  const clientName = (cells[1] ?? '').trim().replace(/\s+/g, ' ');
  const airlinePnr = confirmationCode(cells[14] ?? '');
  const cap1Reference = confirmationCode(cells[16] ?? '');
  const saleCents = moneyOrNull(cells[4] ?? '');
  const newRateCents = moneyOrNull(cells[6] ?? '');
  const originalRateCents = moneyOrNull(cells[9] ?? '');
  const bookedOn = sheetDateToISO(cells[12] ?? '');
  const travelDate = sheetDateToISO(cells[13] ?? '');
  const worked = (cells[19] ?? '').trim();
  const notes = (cells[23] ?? '').trim();
  const deniedRateText = (cells[20] ?? '').trim();
  const deniedAmountText = (cells[21] ?? '').trim();
  const notCap1Text = (cells[22] ?? '').trim();
  const agentsToAvoidText = (cells[24] ?? '').trim();
  const goodAgentText = (cells[25] ?? '').trim();
  const hasMoneyHint =
    saleCents != null ||
    newRateCents != null ||
    originalRateCents != null ||
    Boolean((cells[7] ?? '').trim()) ||
    Boolean((cells[8] ?? '').trim()) ||
    Boolean((cells[17] ?? '').trim());
  const hasReviewHint =
    Boolean(deniedRateText) ||
    Boolean(deniedAmountText) ||
    Boolean(notCap1Text) ||
    Boolean(agentsToAvoidText) ||
    Boolean(goodAgentText) ||
    Boolean(notes);

  if (!clientName && !airlinePnr && !cap1Reference && !hasMoneyHint && !hasReviewHint)
    return { action: 'review', sheetRow, reason: 'Empty PM row' };
  if (!airlinePnr && !cap1Reference)
    return { action: 'review', sheetRow, reason: 'No airline PNR or Cap1 reference to link' };

  return {
    action: 'attach',
    sheetRow,
    clientName,
    saleCents,
    originalRateCents,
    newRateCents,
    payedCcText: (cells[7] ?? '').trim(),
    payedTcText: (cells[8] ?? '').trim(),
    travelCreditText: (cells[17] ?? '').trim(),
    pax: splitPax(cells[10] ?? ''),
    route: (cells[11] ?? '').trim(),
    bookedOn,
    travelDate,
    airlinePnr,
    cap1Reference,
    accountUnder: (cells[15] ?? '').trim(),
    website: (cells[18] ?? '').trim(),
    worked,
    notes,
    deniedRateText,
    deniedAmountText,
    notCap1Text,
    agentsToAvoidText,
    goodAgentText,
  };
}

/** Parse PM CSV into 26 columns. Quoted commas/newlines stay inside fields. */
export function parsePmAccountingCsv(text: string): string[][] {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const out: string[][] = [];
  let cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else inQuotes = false;
      } else cur += ch;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ',') {
      cells.push(cur);
      cur = '';
      continue;
    }
    if (ch === '\n') {
      cells.push(cur);
      cur = '';
      const blank = cells.every((cell) => cell === '');
      if (!blank || out.length === 0) {
        out.push(Array.from({ length: 26 }, (_, index) => (cells[index] ?? '').trim()));
      }
      cells = [];
      continue;
    }
    cur += ch;
  }
  if (cur.length > 0 || cells.length > 0) {
    cells.push(cur);
    if (!(cells.every((cell) => cell === '') && out.length > 0)) {
      out.push(Array.from({ length: 26 }, (_, index) => (cells[index] ?? '').trim()));
    }
  }
  return out;
}

export function isPmHeader(row: string[] | undefined): boolean {
  return (row?.[4] ?? '').trim() === 'PRICE GIVEN TO CLIENT';
}
