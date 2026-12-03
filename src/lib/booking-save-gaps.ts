/**
 * PDF Feedback 1 #3 — Save lists every missing field (Simple and Expanded).
 * Return is required only for round trips. One way does not invent an end date.
 */
import { bookingTravelEndRequired, travelDateLabels } from '@/lib/booking-derived';
import { flightEndpoints } from '@/lib/booking-ux';

export type BookingSaveGapId =
  | 'customer'
  | 'travel_start'
  | 'travel_end'
  | 'description'
  | 'segments'
  | 'from_to';

export type BookingSaveGap = {
  id: BookingSaveGapId;
  label: string;
};

export function bookingSaveGaps(v: {
  customer_id?: string | null;
  product?: string | null;
  trip_type?: string | null;
  travel_start?: string | null;
  travel_end?: string | null;
  description?: string | null;
  other_description?: string | null;
  reservation_summary?: string | null;
  origin?: string | null;
  destination?: string | null;
  route?: string | null;
  segments?: Array<{
    origin?: string | null;
    destination?: string | null;
    date?: string | null;
  }> | null;
}): BookingSaveGap[] {
  const gaps: BookingSaveGap[] = [];
  const product = String(v.product || '');
  const trip = String(v.trip_type || '');
  if (!String(v.customer_id || '').trim()) {
    gaps.push({ id: 'customer', label: 'Customer' });
  }
  if (product === 'Flight' && trip === 'Multi-City') {
    const segments = Array.isArray(v.segments) ? v.segments : [];
    const incomplete =
      segments.length < 2 ||
      segments.some(
        (s) =>
          !String(s?.origin || '').trim() ||
          !String(s?.destination || '').trim() ||
          !String(s?.date || '').trim(),
      );
    if (incomplete) {
      gaps.push({
        id: 'segments',
        label: 'At least two flight segments (from, to, and date)',
      });
    }
  } else if (
    !(product === 'Flight' && trip === 'Multi-City') &&
    !String(v.travel_start || '').trim()
  ) {
    const labels = travelDateLabels(product || 'Flight', trip || 'Round Trip');
    gaps.push({ id: 'travel_start', label: `${labels.start} date` });
  }
  if (
    bookingTravelEndRequired({ product, trip_type: trip }) &&
    !String(v.travel_end || '').trim()
  ) {
    const labels = travelDateLabels(product || 'Flight', trip || 'Round Trip');
    const end = labels.end || 'End';
    gaps.push({
      id: 'travel_end',
      label:
        product === 'Flight' && trip === 'Round Trip'
          ? `${end} date (or pick One way)`
          : `${end} date`,
    });
  }
  if (
    product === 'Other' &&
    !String(v.description || v.other_description || v.reservation_summary || v.route || '').trim()
  ) {
    gaps.push({ id: 'description', label: 'What is it?' });
  }
  if (product === 'Flight' && trip !== 'Multi-City') {
    const { origin, destination } = flightEndpoints(v);
    const originField = String(origin || '').trim();
    const destField = String(destination || '').trim();
    if (!!originField !== !!destField) {
      gaps.push({
        id: 'from_to',
        label: 'Both From and To, or leave both unknown',
      });
    }
  }
  return gaps;
}

/** DOM id the “Go to field” link focuses. */
export function bookingSaveGapFocusId(id: BookingSaveGapId): string {
  if (id === 'customer') return 'entry-customer_id';
  if (id === 'travel_start' || id === 'segments') return 'save-field-travel_start';
  if (id === 'travel_end') return 'save-field-travel_end';
  if (id === 'description') return 'save-field-description';
  return 'mock-entry-origin';
}
