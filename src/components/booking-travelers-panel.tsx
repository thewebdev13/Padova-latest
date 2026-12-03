'use client';

/**
 * Shared Travelers tab: chips + search directory OR paste/add.
 * saved posts to booking; draft keeps names/ids in form state — same layout.
 */

import type { ReactNode } from 'react';
import type { BookingPanelMode } from '@/lib/booking-panel-mode';
import SearchableSelect from '@/components/searchable-select';

export type BookingTravelerChip = {
  id: string;
  name: string;
  cancelled?: boolean;
};

export type BookingTravelersPanelProps = {
  mode: BookingPanelMode;
  chips: BookingTravelerChip[];
  searchOptions: { value: string; label: string }[];
  pasteValue: string;
  busy?: boolean;
  canEdit?: boolean;
  searchId?: string;
  /** PDF #5: Hotel uses Guests wording. */
  peopleLabel?: 'travelers' | 'guests';
  onSearchSelect: (id: string) => void;
  onPasteChange: (value: string) => void;
  onPasteCommit: () => void;
  onChipClick?: (id: string) => void;
  emptyLabel?: string;
  footerSlot?: ReactNode;
};

export default function BookingTravelersPanel({
  mode,
  chips,
  searchOptions,
  pasteValue,
  busy = false,
  canEdit = true,
  searchId = 'booking-traveler-search',
  peopleLabel = 'travelers',
  onSearchSelect,
  onPasteChange,
  onPasteCommit,
  onChipClick,
  emptyLabel,
  footerSlot,
}: BookingTravelersPanelProps) {
  const isGuests = peopleLabel === 'guests';
  const peopleWord = isGuests ? 'guests' : 'travelers';
  const resolvedEmpty =
    emptyLabel ?? (isGuests ? 'No guests yet.' : 'No travelers linked yet.');
  return (
    <div
      className="section-body booking-travelers-panel booking-expand-tab-travelers"
      data-booking-panel="travelers"
      data-mode={mode}
    >
      {chips.length ? (
        <div
          className="booking-traveler-tags"
          aria-label={isGuests ? 'Guests on this booking' : 'Travelers on this booking'}
        >
          {chips.map((t) =>
            onChipClick ? (
              <button
                key={t.id}
                type="button"
                className={`booking-traveler-tag${t.cancelled ? ' is-cancelled' : ''}${
                  String(t.id).startsWith('name:') ? ' is-new' : ''
                }`}
                onClick={() => onChipClick(t.id)}
              >
                {t.name}
                {String(t.id).startsWith('name:') ? (
                  <span className="traveler-chip-new-badge" aria-label={`New ${peopleWord.slice(0, -1)}`}>
                    NEW
                  </span>
                ) : null}
                {t.cancelled ? ' (cancelled)' : ''}
              </button>
            ) : (
              <span
                key={t.id}
                className={`booking-traveler-tag${t.cancelled ? ' is-cancelled' : ''}${
                  String(t.id).startsWith('name:') ? ' is-new' : ''
                }`}
              >
                {t.name}
                {String(t.id).startsWith('name:') ? (
                  <span className="traveler-chip-new-badge" aria-label={`New ${peopleWord.slice(0, -1)}`}>
                    NEW
                  </span>
                ) : null}
                {t.cancelled ? ' (cancelled)' : ''}
              </span>
            ),
          )}
        </div>
      ) : (
        <p className="muted booking-expand-empty">{resolvedEmpty}</p>
      )}

      {canEdit ? (
        <div className="booking-traveler-add">
          <div className="booking-traveler-add-col booking-traveler-search-col">
            <label className="booking-traveler-paste-label" htmlFor={searchId}>
              {isGuests ? 'Search guests' : 'Search travelers'}
            </label>
            <SearchableSelect
              id={searchId}
              label={isGuests ? 'Search guests' : 'Search travelers'}
              value=""
              options={searchOptions}
              allowClear
              hideCount
              emptyLabel={isGuests ? 'Search saved guests' : 'Search saved travelers'}
              onChange={(id) => {
                if (!id || busy) return;
                onSearchSelect(id);
              }}
            />
            <p className="muted booking-traveler-hint">
              Passport, date of birth, frequent flyer numbers are optional and go here, one{' '}
              {isGuests ? 'guest' : 'traveler'} at a time.
            </p>
          </div>
          <div className="booking-traveler-add-col booking-traveler-paste-col">
            <label className="booking-traveler-paste-label" htmlFor={`${searchId}-paste`}>
              {isGuests ? 'Add guests' : 'Add travelers'}
            </label>
            <textarea
              id={`${searchId}-paste`}
              rows={2}
              className="booking-expand-paste"
              value={pasteValue}
              placeholder={isGuests ? 'Paste guest names' : 'Paste a list'}
              disabled={busy}
              onChange={(e) => onPasteChange(e.target.value)}
              onBlur={() => {
                if (!String(pasteValue || '').trim()) return;
                onPasteCommit();
              }}
            />
          </div>
        </div>
      ) : null}
      {footerSlot}
    </div>
  );
}
