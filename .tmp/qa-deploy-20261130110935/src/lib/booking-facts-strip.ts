/**
 * Mock booking Expanded facts strip under the money summary:
 * Booked through · Confirmation at {through} · type confirmation · Depart/Return (type labels).
 * Never invent missing values — show Incomplete / — when Unknown.
 */

import {
  bookedThroughConfirmationLabel,
  bookingTypeConfirmationLabel,
  travelDateLabels,
} from '@/lib/booking-derived';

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
      .filter(Boolean)
      .join(' · ');
  return String(value).trim();
}

function displayOrIncomplete(raw: string): { value: string; incomplete: boolean } {
  if (!raw) return { value: 'Incomplete', incomplete: true };
  return { value: raw, incomplete: false };
}

export function bookingFactsStripItems(input: {
  product?: string | null;
  trip_type?: string | null;
  channel?: string | null;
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
  const labels = travelDateLabels(product, tripType);
  const source = displayOrIncomplete(present(input.source_confirmation));
  const typeConf = displayOrIncomplete(present(input.type_confirmation));
  const start = displayOrIncomplete(present(input.travel_start));
  const items: BookingFactsStripItem[] = [
    {
      id: 'through',
      label: 'Booked through',
      value: through || 'Incomplete',
      incomplete: !through,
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
    const end = displayOrIncomplete(present(input.travel_end));
    items.push({
      id: 'd2',
      label: labels.end,
      value: end.value,
      incomplete: end.incomplete,
    });
  }
  return items;
}
