/**
 * Main 2026 Accounting tab `accounting` (columns A–S).
 * Final client export: `docs/client-csv/2026 Accounting - accounting.csv`.
 * Sale Price may become a booking. Blank cost stays Unknown.
 * Paid and Paid Cash are source text, never receipts.
 */

export const FINAL_ACCOUNTING_CSV_RELATIVE =
  'docs/client-csv/2026 Accounting - accounting.csv';

export const FINAL_PM_ACCOUNTING_CSV_RELATIVE =
  'docs/client-csv/PM accounting 2026 - 2026 accounting.csv';

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export type CostReading =
  | { kind: 'unknown' }
  | { kind: 'zero' }
  | { kind: 'cents'; cents: number }
  | { kind: 'not-exact' };

export type AccountingDecision =
  | {
      action: 'post';
      sheetRow: number;
      customerName: string;
      saleCents: number;
      /** True when Sale Price had >2 decimals and was half-up rounded to cents. */
      saleRoundedFromExtraDecimals: boolean;
      /** Raw Sale Price cell text (evidence; may show more than two decimals). */
      salePriceText: string;
      cost: Exclude<CostReading, { kind: 'not-exact' }>;
      bookedOn: string | null;
      travelDate: string | null;
      /** Owner fills later — never invent a calendar day. */
      missingDates: boolean;
      /**
       * Blank Customer with a priced Sale Price — never invent a name.
       * Rehearsal stores a Needs Review draft with sale_cents preserved.
       */
      blankCustomer: boolean;
      route: string;
      pax: string[];
      confirmation: string | null;
      cap1Confirmation: string | null;
      paidText: string;
      paidCashText: string;
      tcText: string;
      onlinePriceText: string;
      /** Column B `$$` — evidence / markup hint only. */
      dollarDollarText: string;
      /** Column C `%` — evidence only. */
      percentText: string;
      sabreText: string;
      voucherConfirmationText: string;
      accountText: string;
      notesText: string;
    }
  | { action: 'review'; sheetRow: number; reason: string };

/** Client spreadsheet column-total (float sum, then round to cents) for PRIMARY Sale Price. */
export const PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS = 105_311_099;
/** Priced Sale Price rows (includes $0; excludes blank Sale Price). */
export const PRIMARY_SALE_PRICED_ROWS = 783;
export const PRIMARY_SALE_NONZERO_ROWS = 772;
export const PRIMARY_SALE_ZERO_ROWS = 11;

const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);

/** Excel 1900-system serial → YYYY-MM-DD. Fractional times are not a date. */
export function excelSerialToISO(serial: number): string | null {
  if (!Number.isFinite(serial) || Math.abs(serial - Math.round(serial)) > 1e-6) return null;
  const whole = Math.round(serial);
  if (whole < 20000 || whole > 80000) return null;
  const iso = new Date(EXCEL_EPOCH_MS + whole * 86400000).toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : null;
}

/** Blank is unknown. More than two decimal places is not rounded (cost / non-sale cells). */
export function readMoneyCell(
  raw: string,
): { kind: 'blank' } | { kind: 'cents'; cents: number } | { kind: 'not-exact' } {
  const text = raw.trim().replace(/[$,]/g, '');
  if (!text) return { kind: 'blank' };
  if (!/^-?\d+(\.\d+)?$/.test(text)) return { kind: 'not-exact' };
  const negative = text.startsWith('-');
  const [whole, frac = ''] = text.replace('-', '').split('.');
  if (frac.length > 2) return { kind: 'not-exact' };
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  if (!Number.isInteger(cents) || cents > 9_000_000_000_000) return { kind: 'not-exact' };
  return { kind: 'cents', cents: negative ? -cents : cents };
}

/**
 * Sale Price reader: blank stays blank; >2 decimals half-up round to integer cents
 * (source text kept on the decision for evidence). Cost cells still use readMoneyCell.
 */
export function readSalePriceCell(
  raw: string,
):
  | { kind: 'blank' }
  | { kind: 'cents'; cents: number; roundedFromExtraDecimals: boolean }
  | { kind: 'not-exact' } {
  const text = raw.trim().replace(/[$,]/g, '');
  if (!text) return { kind: 'blank' };
  if (!/^-?\d+(\.\d+)?$/.test(text)) return { kind: 'not-exact' };
  const negative = text.startsWith('-');
  const abs = text.replace('-', '');
  const [whole, frac = ''] = abs.split('.');
  if (frac.length <= 2) {
    const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
    if (!Number.isInteger(cents) || cents > 9_000_000_000_000) return { kind: 'not-exact' };
    return { kind: 'cents', cents: negative ? -cents : cents, roundedFromExtraDecimals: false };
  }
  // Half-up from the third decimal digit (string-based — avoid float drift).
  const two = frac.slice(0, 2);
  const third = Number(frac[2] ?? '0');
  let cents = Number(whole) * 100 + Number(two);
  if (third >= 5) cents += 1;
  if (!Number.isInteger(cents) || cents > 9_000_000_000_000) return { kind: 'not-exact' };
  return { kind: 'cents', cents: negative ? -cents : cents, roundedFromExtraDecimals: true };
}

/** Client CSV exports use "Jan 5, 2026" / "January 07, 2026". Excel serials still accepted. */
export function sheetDateToISO(raw: string): string | null {
  const text = raw.trim().replace(/\u00a0/g, ' ');
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  if (/^\d+(\.0+)?$/.test(text)) return excelSerialToISO(Number(text));
  const english = text.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (english) {
    const month = MONTHS[english[1].toLowerCase()];
    const day = Number(english[2]);
    const year = Number(english[3]);
    if (!month || !Number.isInteger(day) || day < 1 || day > 31 || year < 1990 || year > 2100)
      return null;
    const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const check = new Date(`${iso}T12:00:00Z`);
    if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== iso) return null;
    return iso;
  }
  const slash = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (slash) {
    const month = Number(slash[1]);
    const day = Number(slash[2]);
    let year = Number(slash[3]);
    if (year < 100) year += year >= 70 ? 1900 : 2000;
    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1990 || year > 2100) return null;
    const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const check = new Date(`${iso}T12:00:00Z`);
    if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== iso) return null;
    return iso;
  }
  return null;
}

/**
 * Parse the final accounting CSV into A–S cells (19 columns). Header is row 0.
 * Quoted commas and newlines stay inside the field (53 client rows use multiline Pax).
 */
export function parseAccountingCsv(text: string): string[][] {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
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
      const isTrailingEmpty = cells.every((cell) => cell === '') && rows.length > 0;
      if (!isTrailingEmpty) {
        rows.push(Array.from({ length: 19 }, (_, index) => (cells[index] ?? '').trim()));
      }
      cells = [];
      continue;
    }
    cur += ch;
  }
  if (cur.length > 0 || cells.length > 0) {
    cells.push(cur);
    if (!(cells.every((cell) => cell === '') && rows.length > 0)) {
      rows.push(Array.from({ length: 19 }, (_, index) => (cells[index] ?? '').trim()));
    }
  }
  return rows;
}

function splitPax(raw: string): string[] {
  const names = raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return [...new Set(names)];
}

/** Column N is a confirmation only when it is a short code. Longer notes stay in the source fields. */
function confirmationCode(raw: string): string | null {
  const text = raw.trim();
  if (!/^[A-Za-z0-9-]{4,20}$/.test(text)) return null;
  return text;
}

/**
 * One data row. `cells` is A=0 … S=18. `sheetRow` is the Excel row number.
 * Header row is not passed here.
 *
 * Priced Sale Price (including $0) posts or holds as a draft. Blank Sale Price stays review
 * (outside the 783). Blank Customer with a price → Needs Review draft (never invent a name).
 */
export function classifyAccountingRow(sheetRow: number, cells: string[]): AccountingDecision {
  const customerName = (cells[0] ?? '').trim().replace(/\s+/g, ' ');
  const salePriceText = (cells[3] ?? '').trim();
  const sale = readSalePriceCell(salePriceText);
  const costCell = readMoneyCell(cells[5] ?? '');
  const bookedOn = sheetDateToISO(cells[11] ?? '');
  const travelDate = sheetDateToISO(cells[12] ?? '');
  const blankCustomer = !customerName;

  if (sale.kind === 'blank') {
    return {
      action: 'review',
      sheetRow,
      reason: blankCustomer ? 'Customer cell is blank' : 'Sale Price is blank',
    };
  }
  if (sale.kind === 'not-exact' || sale.cents < 0)
    return { action: 'review', sheetRow, reason: 'Sale Price is not an exact non-negative cent amount' };
  if (costCell.kind === 'not-exact')
    return { action: 'review', sheetRow, reason: 'Cost is not an exact cent amount or blank' };
  if (costCell.kind === 'cents' && costCell.cents < 0)
    return { action: 'review', sheetRow, reason: 'Cost is negative' };
  const cost: Exclude<CostReading, { kind: 'not-exact' }> =
    costCell.kind === 'blank'
      ? { kind: 'unknown' }
      : costCell.cents === 0
        ? { kind: 'zero' }
        : { kind: 'cents', cents: costCell.cents };
  const missingDates = !bookedOn || !travelDate;
  return {
    action: 'post',
    sheetRow,
    customerName,
    saleCents: sale.cents,
    saleRoundedFromExtraDecimals: sale.roundedFromExtraDecimals,
    salePriceText,
    cost,
    bookedOn,
    travelDate,
    missingDates,
    blankCustomer,
    route: (cells[10] ?? '').trim(),
    pax: splitPax(cells[9] ?? ''),
    confirmation: confirmationCode(cells[13] ?? ''),
    cap1Confirmation: confirmationCode(cells[17] ?? ''),
    paidText: (cells[4] ?? '').trim(),
    paidCashText: (cells[6] ?? '').trim(),
    tcText: (cells[7] ?? '').trim(),
    onlinePriceText: (cells[8] ?? '').trim(),
    dollarDollarText: (cells[1] ?? '').trim(),
    percentText: (cells[2] ?? '').trim(),
    sabreText: (cells[14] ?? '').trim(),
    voucherConfirmationText: (cells[15] ?? '').trim(),
    accountText: (cells[16] ?? '').trim(),
    notesText: (cells[18] ?? '').trim(),
  };
}

export type AccountingSaleCoverage = {
  pricedRows: number;
  nonzero: number;
  zero: number;
  /** Sum of per-row half-up Sale Price cents (what the app stores). */
  perRowSumCents: number;
  /**
   * Spreadsheet-style total: sum of raw floats, then round to cents.
   * Client acceptance display ($1,053,110.99) — can differ from perRowSumCents by 1¢.
   */
  spreadsheetTotalCents: number;
  reviewRows: number;
  postableRows: number;
  missingDatesRows: number;
  blankCustomerRows: number;
  saleRoundedRows: number;
};

/** Measure PRIMARY Sale Price coverage from a parsed matrix (header row 0). */
export function measureAccountingSaleCoverage(matrix: string[][]): AccountingSaleCoverage {
  let pricedRows = 0;
  let nonzero = 0;
  let zero = 0;
  let perRowSumCents = 0;
  let floatSum = 0;
  let reviewRows = 0;
  let postableRows = 0;
  let missingDatesRows = 0;
  let blankCustomerRows = 0;
  let saleRoundedRows = 0;
  for (let i = 1; i < matrix.length; i += 1) {
    const raw = (matrix[i]?.[3] ?? '').trim().replace(/[$,]/g, '');
    if (!raw) continue;
    if (!/^-?\d+(\.\d+)?$/.test(raw)) continue;
    const n = Number(raw);
    if (!Number.isFinite(n)) continue;
    const sale = readSalePriceCell(raw);
    if (sale.kind !== 'cents' || sale.cents < 0) continue;
    pricedRows += 1;
    floatSum += n;
    perRowSumCents += sale.cents;
    if (sale.cents === 0) zero += 1;
    else nonzero += 1;
    if (sale.roundedFromExtraDecimals) saleRoundedRows += 1;
    const decision = classifyAccountingRow(i + 1, matrix[i] ?? []);
    if (decision.action === 'review') {
      reviewRows += 1;
      continue;
    }
    postableRows += 1;
    if (decision.missingDates) missingDatesRows += 1;
    if (decision.blankCustomer) blankCustomerRows += 1;
  }
  return {
    pricedRows,
    nonzero,
    zero,
    perRowSumCents,
    spreadsheetTotalCents: Math.round(floatSum * 100),
    reviewRows,
    postableRows,
    missingDatesRows,
    blankCustomerRows,
    saleRoundedRows,
  };
}

/**
 * Assert client PRIMARY Sale Price acceptance counts + spreadsheet total.
 * Per-row rounded sum may be 1¢ higher than spreadsheetTotalCents (float aggregation).
 */
export function assertPrimarySaleCoverage(matrix: string[][]): AccountingSaleCoverage {
  const coverage = measureAccountingSaleCoverage(matrix);
  if (coverage.pricedRows !== PRIMARY_SALE_PRICED_ROWS)
    throw new Error(`priced rows ${coverage.pricedRows} ≠ ${PRIMARY_SALE_PRICED_ROWS}`);
  if (coverage.nonzero !== PRIMARY_SALE_NONZERO_ROWS)
    throw new Error(`nonzero ${coverage.nonzero} ≠ ${PRIMARY_SALE_NONZERO_ROWS}`);
  if (coverage.zero !== PRIMARY_SALE_ZERO_ROWS)
    throw new Error(`zero ${coverage.zero} ≠ ${PRIMARY_SALE_ZERO_ROWS}`);
  if (coverage.spreadsheetTotalCents !== PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS)
    throw new Error(
      `spreadsheet total ${coverage.spreadsheetTotalCents} ≠ ${PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS}`,
    );
  if (coverage.postableRows !== PRIMARY_SALE_PRICED_ROWS)
    throw new Error(
      `postable priced rows ${coverage.postableRows} ≠ ${PRIMARY_SALE_PRICED_ROWS} (review still blocking)`,
    );
  return coverage;
}
