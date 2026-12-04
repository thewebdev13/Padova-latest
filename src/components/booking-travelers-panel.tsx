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
          <label className="booking-traveler-paste-label" style={{ display: 'block' }}>
            {isGuests ? 'Search guests' : 'Search travelers'}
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
          </label>
          <label className="booking-traveler-paste-label booking-traveler-paste-field">
            {isGuests ? 'Add guests' : 'Add travelers'}
            <textarea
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
          </label>
        </div>
      ) : null}

      <p className="muted booking-traveler-hint">
        Passport, date of birth, frequent flyer numbers are optional and go here, one traveler at a
        time.
      </p>
      {footerSlot}
    </div>
  );
}
