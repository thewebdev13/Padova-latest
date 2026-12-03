'use client';

import AirportInput from './airport-input';
import { alignSegmentDates, orderedDateChange, travelDateLabels } from '@/lib/booking-derived';
import {
  FLIGHT_TRIP_OPTIONS,
  applyFlightTripType,
  flightEndpointChange,
  flightEndpoints,
  flightRouteChain,
  type FlightTripType,
} from '@/lib/booking-ux';

type R = Record<string, any>;

/** Trip-type chips — Simple Route head shares the label row so From/To top-aligns. */
export function FlightTripTypeChips({
  values,
  onValues,
  busy = false,
  className = '',
}: {
  values: R;
  onValues: (next: R | ((current: R) => R)) => void;
  busy?: boolean;
  className?: string;
}) {
  const trip = (values.trip_type || 'Round Trip') as FlightTripType;
  return (
    <div
      className={['flight-trip-type', className].filter(Boolean).join(' ')}
      role="group"
      aria-label="Trip type"
    >
      {FLIGHT_TRIP_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={trip === opt.value ? 'booking-mock-type-seg on' : 'booking-mock-type-seg'}
          aria-pressed={trip === opt.value}
          disabled={busy}
          onClick={() => onValues((current) => applyFlightTripType(current, opt.value))}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export default function FlightTripFields({
  values,
  onValues,
  busy = false,
  dates = 'none',
  startError = '',
  endError = '',
  /** When false, parent renders chips (e.g. Simple Route label row). */
  showTripType = true,
}: {
  values: R;
  onValues: (next: R | ((current: R) => R)) => void;
  busy?: boolean;
  /** Expanded edits Depart/Return here. Simple keeps them on the date row. */
  dates?: 'inline' | 'none';
  startError?: string;
  endError?: string;
  showTripType?: boolean;
}) {
  const trip = (values.trip_type || 'Round Trip') as FlightTripType;
  const multi = trip === 'Multi-City';
  const segments: R[] =
    Array.isArray(values.segments) && values.segments.length ? values.segments : [{}];
  const labels = travelDateLabels('Flight', trip);
  const chain = multi ? flightRouteChain(segments) : '';
  const ends = flightEndpoints(values);

  const writeSegments = (nextSegments: R[] | ((current: R[]) => R[])) => {
    onValues((current) => {
      const rows =
        Array.isArray(current.segments) && current.segments.length ? current.segments : [{}];
      const segments = typeof nextSegments === 'function' ? nextSegments(rows) : nextSegments;
      return { ...current, trip_type: 'Multi-City', segments };
    });
  };

  return (
    <div className="flight-trip" data-trip-type={trip}>
      {showTripType ? <FlightTripTypeChips values={values} onValues={onValues} busy={busy} /> : null}
      {multi ? (
        <div className="flight-trip-segments" aria-label="Multi-city flights">
          {segments.map((segment, index) => {
            const previousDate = segments
              .slice(0, index)
              .map((row) => String(row.date || '').trim())
              .filter(Boolean)
              .at(-1);
            const patch = (key: string, value: string) =>
              writeSegments((rows) =>
                key === 'date'
                  ? alignSegmentDates(rows, index, value)
                  : rows.map((row, j) => (j === index ? { ...row, [key]: value } : row)),
              );
            // PDF SAMPLE #4 / Prompt 19: labels on first leg only; rows 2+ align under From/To/Date.
            const showLegLabels = index === 0;
            // Prompt 24: hide × when only one leg (cannot remove last).
            const canRemove = segments.length > 1;
            const segClass = [
              'flight-trip-segment',
              showLegLabels ? '' : 'is-follow-on',
              canRemove ? '' : 'is-sole',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <div className={segClass} key={index}>
                <span className="flight-trip-seg-num" aria-hidden="true">
                  {index + 1}
                </span>
                <AirportInput
                  id={index === 0 ? 'mock-entry-origin' : `flight-seg-${index}-from`}
                  label="From"
                  hideLabel={!showLegLabels}
                  placeholder={showLegLabels ? undefined : 'From'}
                  value={segment.origin ?? ''}
                  onChange={(value) => patch('origin', value)}
                />
                <AirportInput
                  id={index === 0 ? 'mock-entry-destination' : `flight-seg-${index}-to`}
                  label="To"
                  hideLabel={!showLegLabels}
                  placeholder={showLegLabels ? undefined : 'To'}
                  value={segment.destination ?? ''}
                  onChange={(value) => patch('destination', value)}
                />
                <label className="flight-trip-date">
                  {showLegLabels ? (
                    <span>
                      Date <span className="req-star">*</span>
                    </span>
                  ) : null}
                  <input
                    id={index === 0 ? 'save-field-travel_start' : `flight-seg-${index}-date`}
                    type="date"
                    aria-label={`Flight ${index + 1} date`}
                    min={previousDate || undefined}
                    title={
                      previousDate
                        ? `Flight ${index + 1} cannot be before the previous flight`
                        : undefined
                    }
                    value={segment.date ?? ''}
                    disabled={busy}
                    onChange={(e) => patch('date', e.target.value)}
                  />
                </label>
                {canRemove ? (
                  <button
                    type="button"
                    className="flight-trip-remove"
                    aria-label={`Remove flight ${index + 1}`}
                    disabled={busy}
                    onClick={() => writeSegments(segments.filter((_, j) => j !== index))}
                  >
                    ×
                  </button>
                ) : null}
              </div>
            );
          })}
          <button
            type="button"
            className="flight-trip-add"
            disabled={busy}
            onClick={() => writeSegments([...segments, {}])}
          >
            + Add another flight
          </button>
          {/* Prompt 24: never lonely “—”; empty → muted builder, filled → arrow chain. */}
          <p
            className={
              chain ? 'flight-trip-route-hint' : 'flight-trip-route-hint is-building'
            }
          >
            {chain
              ? `Route on the booking shows as ${chain}`
              : 'Route builds as you add airports'}
          </p>
        </div>
      ) : (
        <>
          <div className="booking-mock-route-pick" role="group" aria-label="Flight route From and To">
            <AirportInput
              id="mock-entry-origin"
              label="From"
              hideLabel
              placeholder="From"
              value={ends.origin}
              onChange={(value) =>
                onValues((current) => flightEndpointChange(current, 'origin', value))
              }
            />
            <button
              type="button"
              className="btn route-swap booking-mock-route-swap"
              aria-label="Swap From and To"
              disabled={busy}
              onClick={() => {
                onValues((current) => {
                  const endsNow = flightEndpoints(current);
                  return flightEndpointChange(
                    flightEndpointChange(current, 'origin', endsNow.destination),
                    'destination',
                    endsNow.origin,
                  );
                });
              }}
            >
              ⇄
            </button>
            <AirportInput
              id="mock-entry-destination"
              label="To"
              hideLabel
              placeholder="To"
              value={ends.destination}
              onChange={(value) =>
                onValues((current) => flightEndpointChange(current, 'destination', value))
              }
            />
          </div>
          {dates === 'inline' ? (
            <div className={labels.end ? 'flight-trip-dates has-return' : 'flight-trip-dates'}>
              <label className="flight-trip-date">
                <span>
                  {labels.start} <span className="req-star">*</span>
                </span>
                <input
                  id="save-field-travel_start"
                  type="date"
                  aria-label={labels.start}
                  aria-invalid={startError ? true : undefined}
                  value={values.travel_start ?? ''}
                  disabled={busy}
                  onChange={(e) =>
                    onValues((current) => {
                      const aligned = orderedDateChange(
                        current.travel_start,
                        current.travel_end,
                        'earlier',
                        e.target.value,
                      );
                      return {
                        ...current,
                        travel_start: aligned.earlier,
                        travel_end: aligned.later,
                      };
                    })
                  }
                />
                {startError ? (
                  <small className="field-hint-error" role="alert">
                    {startError}
                  </small>
                ) : null}
              </label>
              {labels.end ? (
                <label className="flight-trip-date">
                  <span>
                    {labels.end} <span className="req-star">*</span>
                  </span>
                  <input
                    id="save-field-travel_end"
                    type="date"
                    aria-label={labels.end}
                    aria-invalid={endError ? true : undefined}
                    min={values.travel_start || undefined}
                    title={
                      values.travel_start
                        ? `${labels.end} cannot be before ${labels.start}`
                        : undefined
                    }
                    value={values.travel_end ?? ''}
                    disabled={busy}
                    onChange={(e) =>
                      onValues((current) => {
                        const aligned = orderedDateChange(
                          current.travel_start,
                          current.travel_end,
                          'later',
                          e.target.value,
                        );
                        return {
                          ...current,
                          travel_start: aligned.earlier,
                          travel_end: aligned.later,
                        };
                      })
                    }
                  />
                  {endError ? (
                    <small className="field-hint-error" role="alert">
                      {endError}
                    </small>
                  ) : null}
                </label>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
