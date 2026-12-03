'use client';

/**
 * How booked = Capital One → PM sheet field group.
 * Evidence / review only — never invents sale, receipt, or second booking.
 * Account Under search: select profile → fill account (+ Cap1 ref if known); never overwrite Sale.
 */

import SearchableSelect from './searchable-select';
import { cap1ProfileAutofill, rememberRecentPlace, recentPlaces } from '@/lib/entry-search';

type R = Record<string, any>;

export default function Cap1PmFieldGroup({
  values: v,
  change,
  busy = false,
  showProfileSlot,
  profileSlot,
  profiles = [],
}: {
  values: R;
  change: (key: string, value: unknown) => void;
  busy?: boolean;
  showProfileSlot?: boolean;
  profileSlot?: React.ReactNode;
  /** Cap1 / booking source profiles for Account Under search. */
  profiles?: R[];
}) {
  const accountOptions = (() => {
    const seen = new Set<string>();
    const out: { value: string; label: string; detail?: string }[] = [];
    const push = (value: string, label: string, detail?: string) => {
      const key = value.toLocaleLowerCase();
      if (!value || seen.has(key)) return;
      seen.add(key);
      out.push({ value, label, detail });
    };
    for (const p of profiles) {
      const name = String(p.name || '').trim();
      if (!name) continue;
      const safe = String(p.safe_identifier || '').trim();
      const value = safe ? `${name} · ${safe}` : name;
      push(value, name, safe || undefined);
    }
    for (const recent of recentPlaces('cap1-account-under')) push(recent, recent);
    const current = String(v.pm_account_under || '').trim();
    if (current) push(current, current);
    return out;
  })();

  const applyAccountUnder = (raw: string) => {
    const next = String(raw || '').trim();
    change('pm_account_under', next);
    if (!next) return;
    rememberRecentPlace('cap1-account-under', next);
    const match = profiles.find((p) => {
      const name = String(p.name || '').trim();
      const safe = String(p.safe_identifier || '').trim();
      const label = safe ? `${name} · ${safe}` : name;
      return (
        name.toLocaleLowerCase() === next.toLocaleLowerCase() ||
        label.toLocaleLowerCase() === next.toLocaleLowerCase() ||
        String(p.id) === next
      );
    });
    if (!match) return;
    const patch = cap1ProfileAutofill(match, v);
    if (patch.source_profile_id) change('source_profile_id', patch.source_profile_id);
    if (patch.pm_account_under) change('pm_account_under', patch.pm_account_under);
    if (patch.booking_source_confirmation) {
      change('booking_source_confirmation', patch.booking_source_confirmation);
    }
  };

  return (
    <div className="cap1-pm-field-group full" aria-label="Capital One / PM facts">
      <h4 className="form-subsection-title">Capital One / PM</h4>
      <div className="form-grid cap1-pm-grid">
        <label className="form-field">
          Cap1 Reference
          <input
            aria-label="Cap1 Reference"
            disabled={busy}
            value={v.booking_source_confirmation ?? ''}
            onChange={(e) => change('booking_source_confirmation', e.target.value)}
            placeholder="e.g. H-ABC123"
          />
        </label>
        {showProfileSlot ? profileSlot : null}
        <div className="form-field">
          <span className="cap1-account-under-label">Account Under</span>
          <SearchableSelect
            id="cap1-account-under"
            label="Account Under"
            freeText
            hideCount
            value={String(v.pm_account_under || '')}
            options={accountOptions}
            placeholder="Search Cap1 account / profile"
            emptyLabel="Type account under or pick a profile"
            onChange={(value) => applyAccountUnder(value)}
          />
        </div>
        <label className="form-field">
          Website
          <input
            aria-label="Website"
            disabled={busy}
            value={v.pm_website ?? ''}
            onChange={(e) => change('pm_website', e.target.value)}
          />
        </label>
        <label className="form-field">
          Original Rate
          <input
            aria-label="Original Rate"
            disabled={busy}
            value={v.pm_original_rate ?? ''}
            onChange={(e) => change('pm_original_rate', e.target.value)}
          />
        </label>
        <label className="form-field">
          New rate
          <input
            aria-label="New rate"
            disabled={busy}
            value={v.pm_new_rate ?? ''}
            onChange={(e) => change('pm_new_rate', e.target.value)}
          />
        </label>
        <label className="form-field">
          Payed CC
          <input
            aria-label="Payed CC"
            disabled={busy}
            value={v.pm_payed_cc ?? ''}
            onChange={(e) => change('pm_payed_cc', e.target.value)}
          />
        </label>
        <label className="form-field">
          Payed TC
          <input
            aria-label="Payed TC"
            disabled={busy}
            value={v.pm_payed_tc ?? ''}
            onChange={(e) => change('pm_payed_tc', e.target.value)}
          />
        </label>
        <label className="form-field">
          Travel Credit
          <input
            aria-label="Travel Credit"
            disabled={busy}
            value={v.pm_travel_credit ?? ''}
            onChange={(e) => change('pm_travel_credit', e.target.value)}
          />
        </label>
        <label className="form-field">
          Worked
          <input
            aria-label="Worked"
            disabled={busy}
            value={v.pm_worked ?? ''}
            onChange={(e) => change('pm_worked', e.target.value)}
          />
        </label>
        <label className="form-field">
          Denied Rate
          <input
            aria-label="Denied Rate"
            disabled={busy}
            value={v.pm_denied_rate ?? ''}
            onChange={(e) => change('pm_denied_rate', e.target.value)}
          />
        </label>
        <label className="form-field">
          Denied Amount
          <input
            aria-label="Denied Amount"
            disabled={busy}
            value={v.pm_denied_amount ?? ''}
            onChange={(e) => change('pm_denied_amount', e.target.value)}
          />
        </label>
        <label className="form-field">
          Good Agent
          <input
            aria-label="Good Agent"
            disabled={busy}
            value={v.pm_good_agent ?? ''}
            onChange={(e) => change('pm_good_agent', e.target.value)}
          />
        </label>
        <label className="form-field">
          Agents to avoid
          <input
            aria-label="Agents to avoid"
            disabled={busy}
            value={v.pm_agents_to_avoid ?? ''}
            onChange={(e) => change('pm_agents_to_avoid', e.target.value)}
          />
        </label>
        <label className="form-field full">
          PM NOTES
          <input
            aria-label="PM NOTES"
            disabled={busy}
            value={v.pm_notes ?? ''}
            onChange={(e) => change('pm_notes', e.target.value)}
          />
        </label>
        <label className="form-field cap1-pm-not-cap1">
          <input
            type="checkbox"
            aria-label="Not Cap1"
            disabled={busy}
            checked={Boolean(v.pm_not_cap1)}
            onChange={(e) => change('pm_not_cap1', e.target.checked)}
          />{' '}
          Not Cap1
        </label>
      </div>
    </div>
  );
}
