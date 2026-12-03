/**
 * Prompt 7: map every PRIMARY + PM CSV column → UI / Owner workflow.
 * Writes .tmp/sheet-column-coverage.json (100% mapped) and prints gate summary.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  assertSheetColumnCoverageComplete,
  allSheetColumnCoverage,
  PRIMARY_COLUMNS,
  PM_COLUMNS,
} from '../src/lib/sheet-column-coverage';
import {
  FINAL_ACCOUNTING_CSV_RELATIVE,
  FINAL_PM_ACCOUNTING_CSV_RELATIVE,
  PRIMARY_SALE_NONZERO_ROWS,
  PRIMARY_SALE_PRICED_ROWS,
  PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS,
  PRIMARY_SALE_ZERO_ROWS,
  measureAccountingSaleCoverage,
  parseAccountingCsv,
} from '../src/lib/history-accounting-sheet';
import { parsePmAccountingCsv } from '../src/lib/history-pm-sheet';

function headerCells(path: string, parser: (t: string) => string[][]): string[] {
  const text = readFileSync(path, 'utf8');
  const matrix = parser(text);
  return (matrix[0] ?? []).map((c) => String(c ?? '').trim());
}

function main() {
  const root = process.cwd();
  const primaryPath = join(root, FINAL_ACCOUNTING_CSV_RELATIVE);
  const pmPath = join(root, FINAL_PM_ACCOUNTING_CSV_RELATIVE);
  const primaryHeader = headerCells(primaryPath, parseAccountingCsv);
  const pmHeader = headerCells(pmPath, parsePmAccountingCsv);

  const coverage = allSheetColumnCoverage();
  const gate = assertSheetColumnCoverageComplete(coverage);

  const primaryMatrix = parseAccountingCsv(readFileSync(primaryPath, 'utf8'));
  const sale = measureAccountingSaleCoverage(primaryMatrix);

  const improved = [
    {
      screen: 'Booking · Sheet evidence panel',
      purpose:
        'Paid / Paid Cash / Payed CC → Confirm receipt CTA (Money came in); TC / Travel Credit → Credits CTA; Denied / not Cap1 / agents / notes → review',
    },
    {
      screen: 'Payments · Money came in',
      purpose: 'Only place staff confirm a real customer receipt from sheet evidence text',
    },
    {
      screen: 'Credits & points / Trade desk',
      purpose: 'TC voucher / Travel Credit / Cap1 — explicit acquire/apply; never from sheet alone',
    },
    {
      screen: 'Refunds / Money Back',
      purpose: 'Denied Amount stays evidence until Owner posts a real refund case',
    },
    {
      screen: 'Follow-up / Needs Review / Needs dates',
      purpose: 'Drafts + PM unmatched review; agent quality notes until Sources board exists',
    },
  ];

  const removals = [
    {
      removed: 'Booking payments mini-form as primary Excel “Paid” path',
      reason:
        'Collapsed behind “Seed Money came in” details; primary CTA is Money came in + Sheet evidence Confirm receipt — avoids looking like sheet Paid auto-posts',
    },
    {
      removed: 'Implied auto-post of Paid / Payed* / TC / Travel Credit',
      reason: 'Contradicts Plan; columns remain evidence-only with explicit CTAs',
    },
    {
      removed: 'Treating PM PRICE GIVEN TO CLIENT as a second Sale Price',
      reason: 'Attach evidence only — PRIMARY sale coverage stays 783 / 105311100¢',
    },
  ];

  const report = {
    generated_at: new Date().toISOString(),
    mapped_percent: gate.ok ? 100 : Math.round(
      ((coverage.length - gate.unmapped.length) / coverage.length) * 100,
    ),
    gate,
    csv_headers: {
      primary_file: FINAL_ACCOUNTING_CSV_RELATIVE,
      primary_header_len: primaryHeader.length,
      primary_header: primaryHeader,
      pm_file: FINAL_PM_ACCOUNTING_CSV_RELATIVE,
      pm_header_len: pmHeader.length,
      pm_header: pmHeader,
    },
    sale_coverage: {
      priced_rows: sale.pricedRows,
      nonzero: sale.nonzero,
      zero: sale.zero,
      per_row_sum_cents: sale.perRowSumCents,
      expected: {
        priced: PRIMARY_SALE_PRICED_ROWS,
        nonzero: PRIMARY_SALE_NONZERO_ROWS,
        zero: PRIMARY_SALE_ZERO_ROWS,
        spreadsheet_total_cents: PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS,
        app_per_row_sum_cents: 105_311_100,
      },
      matches_783: sale.pricedRows === PRIMARY_SALE_PRICED_ROWS,
      matches_105311100:
        sale.perRowSumCents === 105_311_100 ||
        sale.perRowSumCents === PRIMARY_SALE_SPREADSHEET_TOTAL_CENTS,
    },
    columns: {
      primary: PRIMARY_COLUMNS,
      pm: PM_COLUMNS,
    },
    improved_screens: improved,
    removals,
    reimport:
      'QA `/api/accounting-sheet-qa` + `/api/pm-accounting-sheet-qa` are idempotent (alreadyPosted / alreadyAttached). Deltas re-run safely; never invent payments from Paid columns.',
    ready_for_prompt_8:
      gate.ok &&
      sale.pricedRows === PRIMARY_SALE_PRICED_ROWS &&
      sale.perRowSumCents === 105_311_100,
  };

  mkdirSync(join(root, '.tmp'), { recursive: true });
  writeFileSync(join(root, '.tmp/sheet-column-coverage.json'), JSON.stringify(report, null, 2));
  writeFileSync(
    join(root, '.tmp/prompt7-sheet-operable-proof.md'),
    `# Prompt 7/10 — CSVs operable in-app

Generated: ${report.generated_at}

## Coverage
- Mapped: **${report.mapped_percent}%** (PRIMARY ${gate.primary}/20 · PM ${gate.pm}/26)
- Unmapped: ${gate.unmapped.length ? gate.unmapped.join(', ') : 'none'}

## Sale Price (must not break)
- Priced rows: **${sale.pricedRows}** (expect 783)
- Nonzero / zero: ${sale.nonzero} / ${sale.zero}
- Per-row sum: **${sale.perRowSumCents}¢** (expect 105311100¢)

## Improved screens (voucher / refund / credit / Paid)
${improved.map((i) => `- **${i.screen}** — ${i.purpose}`).join('\n')}

## Removals (Excel-migrant confusion)
${removals.map((r) => `- **${r.removed}** — ${r.reason}`).join('\n')}

## Re-import
${report.reimport}

## READY FOR PROMPT 8: ${report.ready_for_prompt_8 ? 'YES' : 'NO'}
`,
  );

  console.log(
    JSON.stringify(
      {
        mapped_percent: report.mapped_percent,
        gate,
        sale: report.sale_coverage,
        ready: report.ready_for_prompt_8,
      },
      null,
      2,
    ),
  );
  if (!gate.ok || !report.ready_for_prompt_8) process.exitCode = 1;
}

main();
