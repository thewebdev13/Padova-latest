/**
 * Mock booking Expanded facts strip under the money summary:
 * Booked through · Confirmation at {through} · type confirmation · Depart/Return (type labels).
 * PDF Feedback 1 #12a: empty non-money boxes say “Not added” (never “Incomplete”).
 */

import {
  bookedThroughConfirmationLabel,
  bookingTypeConfirmationLabel,
  travelDateLabels,
} from '@/lib/booking-derived';

/** PDF #12a empty-box wording for Travel supplier / Confirmation / similar facts. */
export const BOOKING_FACT_NOT_ADDED = 'Not added';

export type BookingFactsStripItem = {
  id: string;
  label: string;
  value: string;
  incomplete?: boolean;
};

function present(value: unknown): string {
  if (value == null) return '';
  if (Array.isArray(value))
    return value
      .map((v) => String(v ?? '').trim())
      .filter((v) => v && !/^unknown$/i.test(v))
      .join(' · ');
  const raw = String(value).trim();
  // Placeholder "Unknown" is empty — never invent a booked-through name.
  if (!raw || /^unknown$/i.test(raw)) return '';
  return raw;
}

function displayOrNotAdded(raw: string): { value: string; incomplete: boolean } {
  if (!raw) return { value: BOOKING_FACT_NOT_ADDED, incomplete: true };
  return { value: raw, incomplete: false };
}

export function bookingFactsStripItems(input: {
  product?: string | null;
  trip_type?: string | null;
  channel?: string | null;
  /** Airline / property / rental — stays separate from Booked through (e.g. Cap1 ≠ airline). */
  travel_supplier?: string | null;
  route?: string | null;
  travel_start?: string | null;
  travel_end?: string | null;
  /** Confirmation at booked-through (source confirmation). */
  source_confirmation?: string | null | string[];
  /** Airline / hotel / rental confirmation. */
  type_confirmation?: string | null | string[];
}): BookingFactsStripItem[] {
  const product = String(input.product || 'Other');
  const tripType = String(input.trip_type || 'One Way');
  const through = present(input.channel);
  const supplier = present(input.travel_supplier);
  const labels = travelDateLabels(product, tripType);
  const source = displayOrNotAdded(present(input.source_confirmation));
  const typeConf = displayOrNotAdded(present(input.type_confirmation));
  const start = displayOrNotAdded(present(input.travel_start));
  const items: BookingFactsStripItem[] = [
    {
      id: 'through',
      label: 'Booked through',
      value: through || BOOKING_FACT_NOT_ADDED,
      incomplete: !through,
    },
    {
      id: 'travel_supplier',
      label: 'Travel supplier',
      value: supplier || BOOKING_FACT_NOT_ADDED,
      incomplete: !supplier,
    },
    {
      id: 'source_conf',
      label: bookedThroughConfirmationLabel(through),
      value: source.value,
      incomplete: source.incomplete,
    },
    {
      id: 'type_conf',
      label: bookingTypeConfirmationLabel(product),
      value: typeConf.value,
      incomplete: typeConf.incomplete,
    },
    {
      id: 'd1',
      label: labels.start,
      value: start.value,
      incomplete: start.incomplete,
    },
  ];
  if (labels.end) {
    const end = displayOrNotAdded(present(input.travel_end));
    items.push({
      id: 'd2',
      label: labels.end,
      value: end.value,
      incomplete: end.incomplete,
    });
  }
  return items;
}
