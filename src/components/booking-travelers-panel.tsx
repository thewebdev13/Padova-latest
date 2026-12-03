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
  onSearchSelect,
  onPasteChange,
  onPasteCommit,
  onChipClick,
  emptyLabel = 'No travelers linked yet.',
  footerSlot,
}: BookingTravelersPanelProps) {
  return (
    <div
      className="section-body booking-travelers-panel booking-expand-tab-travelers"
      data-booking-panel="travelers"
      data-mode={mode}
    >
      {chips.length ? (
        <div className="booking-traveler-tags" aria-label="Travelers on this booking">
          {chips.map((t) =>
            onChipClick ? (
              <button
                key={t.id}
                type="button"
                className={`booking-traveler-tag${t.cancelled ? ' is-cancelled' : ''}`}
                onClick={() => onChipClick(t.id)}
              >
                {t.name}
                {t.cancelled ? ' (cancelled)' : ''}
              </button>
            ) : (
              <span
                key={t.id}
                className={`booking-traveler-tag${t.cancelled ? ' is-cancelled' : ''}`}
              >
                {t.name}
                {t.cancelled ? ' (cancelled)' : ''}
              </span>
            ),
          )}
        </div>
      ) : (
        <p className="muted booking-expand-empty">{emptyLabel}</p>
      )}

      {canEdit ? (
        <div className="booking-traveler-add">
          <label className="booking-traveler-paste-label" style={{ display: 'block' }}>
            Search travelers
            <SearchableSelect
              id={searchId}
              label="Search travelers"
              value=""
              options={searchOptions}
              allowClear
              hideCount
              emptyLabel="Search saved travelers"
              onChange={(id) => {
                if (!id || busy) return;
                onSearchSelect(id);
              }}
            />
          </label>
          <label className="booking-traveler-paste-label booking-traveler-paste-field">
            Add travelers
            <textarea
              rows={2}
              className="booking-expand-paste"
              value={pasteValue}
              placeholder="Paste a list"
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
