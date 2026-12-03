/**
 * Compact sheet fields staff need on booking detail (Excel exit).
 * Never invents money — Unknown stays Incomplete; Paid text stays evidence.
 */

import { collectSheetEvidenceHints } from './sheet-evidence';

export type BookingSheetGlanceItem = {
  id: string;
  label: string;
  value: string;
  incomplete?: boolean;
  evidence?: boolean;
};

function text(raw: unknown): string {
  if (raw == null) return '';
  if (Array.isArray(raw))
    return raw
      .map((v) => String(v ?? '').trim())
      .filter(Boolean)
      .join(', ');
  return String(raw).trim();
}

function fromSources(
  sources: Array<Record<string, any>> | null | undefined,
  keys: RegExp[],
): string {
  for (const source of sources ?? []) {
    const fields = (source?.original_fields ?? {}) as Record<string, unknown>;
    for (const [name, raw] of Object.entries(fields)) {
      if (!keys.some((k) => k.test(name))) continue;
      const v = text(raw);
      if (v && v !== 'null' && v !== 'false') return v;
    }
  }
  return '';
}

/**
 * Sale, cost, confirmations, pax, route, dates, Cap1, voucher/TC evidence for booking header.
 */
export function bookingSheetGlanceItems(input: {
  sale?: number | null;
  funding_cost?: number | null;
  cost_incomplete?: boolean | null;
  confirmations?: string | null;
  travelers?: string | null;
  route?: string | null;
  summary?: string | null;
  travel_start?: string | null;
  travel_end?: string | null;
  booked_on?: string | null;
  product?: string | null;
  canSale?: boolean;
  canCosts?: boolean;
  formatMoney?: (cents: number) => string;
  historical_sources?: Array<Record<string, any>> | null;
}): BookingSheetGlanceItem[] {
  const sources = input.historical_sources ?? [];
  const fmt = input.formatMoney ?? ((c: number) => `$${(c / 100).toFixed(2)}`);
  const items: BookingSheetGlanceItem[] = [];

  if (input.canSale !== false) {
    items.push({
      id: 'sale',
      label: 'Sale',
      value:
        input.sale == null || !Number.isFinite(Number(input.sale))
          ? 'Incomplete'
          : fmt(Math.trunc(Number(input.sale))),
      incomplete: input.sale == null || !Number.isFinite(Number(input.sale)),
    });
  }
  if (input.canCosts !== false) {
    items.push({
      id: 'cost',
      label: 'Cost',
      value: input.cost_incomplete
        ? 'Incomplete'
        : input.funding_cost == null
          ? 'Incomplete'
          : fmt(Math.trunc(Number(input.funding_cost))),
      incomplete: Boolean(input.cost_incomplete) || input.funding_cost == null,
    });
  }

  const pax = text(input.travelers) || fromSources(sources, [/^pax$/i]);
  items.push({
    id: 'pax',
    label: 'Pax',
    value: pax || 'Incomplete',
    incomplete: !pax,
  });

  const route =
    text(input.route) ||
    fromSources(sources, [/^route/, /^route_stay/]) ||
    text(input.summary);
  items.push({
    id: 'route',
    label: 'Route / stay',
    value: route || '—',
    incomplete: !route,
  });

  const booked = text(input.booked_on).slice(0, 10);
  const travel =
    text(input.travel_start).slice(0, 10) +
    (input.travel_end && text(input.travel_end).slice(0, 10) !== text(input.travel_start).slice(0, 10)
      ? ` → ${text(input.travel_end).slice(0, 10)}`
      : '');
  items.push({
    id: 'booked',
    label: 'Booked',
    value: booked || 'Incomplete',
    incomplete: !booked,
  });
  items.push({
    id: 'travel',
    label: 'Travel',
    value: travel || 'Incomplete',
    incomplete: !travel,
  });

  const conf =
    text(input.confirmations) ||
    fromSources(sources, [/^airline_confirmation/, /^airline_pnr/, /^cap1_confirmation/]);
  items.push({
    id: 'conf',
    label: 'Confirmation',
    value: conf || '—',
    incomplete: !conf,
  });

  const cap1 = fromSources(sources, [/^cap1_confirmation/, /^cap1_reference/]);
  if (cap1) {
    items.push({ id: 'cap1', label: 'Cap1', value: cap1, evidence: true });
  }

  const hints = collectSheetEvidenceHints(sources).filter(
    (h) =>
      h.kind === 'paid' ||
      h.kind === 'paid_cash' ||
      h.kind === 'tc_voucher' ||
      h.kind === 'payed_cc' ||
      h.kind === 'payed_tc' ||
      h.kind === 'travel_credit',
  );
  for (const h of hints.slice(0, 4)) {
    items.push({
      id: `ev-${h.id}`,
      label: h.label,
      value: h.value,
      evidence: true,
    });
  }

  return items;
}
