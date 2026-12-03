'use client';

/**
 * Mock Expanded shell for New/Edit entry while unsaved.
 * Simple → Expand only switches display (keeps form values). Save persists.
 * Mock money strip = Sale · Paid · Cost · Profit · Balance (Unknown ≠ $0).
 * Money Back = after Save only (not in Expand preview tabs).
 */

import { useMemo, useState } from 'react';
import {
  BOOKING_DETAIL_TABS,
  bookingDetailTabCount,
  type BookingDetailTabId,
} from '@/lib/booking-detail-tabs';
import { BOOKING_ENTRY_EXPAND_PREVIEW_TABS } from '@/lib/booking-entry-shell';
import {
  bookedThroughConfirmationLabel,
  bookingTypeConfirmationLabel,
  travelDateLabels,
} from '@/lib/booking-derived';
import { travelerNames } from '@/lib/booking-ux';
import { BOOKING_COST_QUICK_ADDS } from '@/lib/booking-cost-quick-adds';
import { HOW_BOOKED_PRESETS, mergePaymentMethodOptions, type HowBookedPreset } from '@/lib/entry-options';
import { howBookedVisibility } from '@/lib/how-booked';
import { GDS_COMMISSIONABLE_OPTIONS } from '@/lib/gds-commissionable';
import { HOTEL_PAID_BY_OPTIONS, type HotelPaidBy } from '@/lib/hotel-paid-by';
import { SRULY_FEE_PRESETS, centsToUsdInput } from '@/lib/sruly-fees';
import { isCardPaymentMethod } from '@/lib/card-fees';

type R = Record<string, any>;

type Props = {
  values: R;
  change: (key: string, value: unknown) => void;
  busy: boolean;
  dollars: (cents: number) => string;
  saleCents: number | null;
  costCents: number | null;
  /** Blank Paid now = Incomplete (Unknown ≠ $0). */
  paidCents: number | null;
  customerName: string;
  sellerName: string;
  paymentMethodOptions: string[];
  howBooked: HowBookedPreset | '';
  isRevise: boolean;
  onSelectHowBooked: (preset: HowBookedPreset) => void;
  onHotelPaidBy: (path: HotelPaidBy) => void;
};

/** Entry Expand blank = "—" (not filled yet). Saved/revise unknown stays Incomplete ≠ $0. */
function moneyDisplay(
  cents: number | null,
  dollars: (n: number) => string,
  blankAsIncomplete: boolean,
): string {
  if (cents == null) return blankAsIncomplete ? 'Incomplete' : '—';
  return dollars(cents);
}

export default function BookingEntryExpandPreview({
  values: v,
  change,
  busy,
  dollars,
  saleCents,
  costCents,
  paidCents,
  sellerName,
  paymentMethodOptions,
  howBooked,
  isRevise,
  onSelectHowBooked,
  onHotelPaidBy,
}: Props) {
  const [tab, setTab] = useState<BookingDetailTabId>('payments');
  // Page Simple defaults Round Trip — pass trip_type or Return becomes a bare "—".
  const dateLabels = travelDateLabels(
    v.product || 'Flight',
    String(v.trip_type || 'Round Trip'),
  );
  const product = String(v.product || 'Flight');
  const throughLabel = bookedThroughConfirmationLabel(sellerName || undefined);
  const typeConfLabel = bookingTypeConfirmationLabel(product);
  const howVis = howBookedVisibility(howBooked);
  const travelerTags = useMemo(() => {
    const fromIds = Array.isArray(v.traveler_ids) ? v.traveler_ids.length : 0;
    const names = [
      ...(Array.isArray(v.new_travelers) ? v.new_travelers : []),
      ...travelerNames(String(v.traveler_paste || '')),
    ];
    const uniq = [...new Map(names.map((n: string) => [n.toLowerCase(), n])).values()];
    return { names: uniq, linkedCount: fromIds };
  }, [v.new_travelers, v.traveler_paste, v.traveler_ids]);

  const balanceCents =
    saleCents == null || paidCents == null ? null : Math.max(saleCents - paidCents, 0);
  const profitCents =
    saleCents == null || costCents == null ? null : saleCents - costCents;

  const paymentCount = paidCents != null && paidCents > 0 ? 1 : 0;
  const costCount = costCents != null ? 1 : 0;
  const travelerCount = Math.max(travelerTags.names.length, travelerTags.linkedCount);
  const counts: Partial<Record<BookingDetailTabId, number>> = {
    payments: paymentCount,
    costs: costCount,
    travelers: travelerCount,
  };

  const methods = mergePaymentMethodOptions(paymentMethodOptions);
  const previewTabs = BOOKING_DETAIL_TABS.filter((t) =>
    (BOOKING_ENTRY_EXPAND_PREVIEW_TABS as readonly string[]).includes(t.id),
  );
  const blankAsIncomplete = isRevise;
  const blankLabel = (filled: boolean, value: string) =>
    filled ? value : blankAsIncomplete ? 'Incomplete' : '—';

  return (
    <div className="booking-entry-expand-preview">
      <div className="booking-money-sum-wrap">
        <div className="booking-money-sum" aria-label="Booking money summary">
          <div
            className={`booking-money-sum-item tone-neutral${
              saleCents == null ? ' is-empty' : ''
            }`}
          >
            <span className="booking-money-sum-label">Sale</span>
            <strong>{moneyDisplay(saleCents, dollars, blankAsIncomplete)}</strong>
          </div>
          <div
            className={`booking-money-sum-item tone-neutral${
              paidCents == null ? ' is-empty' : ''
            }`}
          >
            <span className="booking-money-sum-label">Paid</span>
            <strong>{moneyDisplay(paidCents, dollars, blankAsIncomplete)}</strong>
          </div>
          <div
            className={`booking-money-sum-item tone-neutral${
              costCents == null ? ' is-empty' : ''
            }`}
          >
            <span className="booking-money-sum-label">Cost</span>
            <strong>{moneyDisplay(costCents, dollars, blankAsIncomplete)}</strong>
          </div>
          <div
            className={`booking-money-sum-item tone-${
              profitCents == null ? 'neutral' : 'ok'
            }${profitCents == null ? ' is-empty' : ''}`}
          >
            <span className="booking-money-sum-label">Profit</span>
            <strong>{moneyDisplay(profitCents, dollars, blankAsIncomplete)}</strong>
          </div>
          <div
            className={`booking-money-sum-item tone-${
              balanceCents != null && balanceCents > 0 ? 'warn' : 'neutral'
            }${balanceCents == null ? ' is-empty' : ''}`}
          >
            <span className="booking-money-sum-label">Balance</span>
            <strong>
              {balanceCents == null
                ? blankAsIncomplete
                  ? 'Incomplete'
                  : '—'
                : balanceCents <= 0
                  ? 'Paid'
                  : dollars(balanceCents)}
            </strong>
          </div>
        </div>
      </div>

      <div
        className={
          dateLabels.end ? 'booking-facts-strip has-return' : 'booking-facts-strip'
        }
        aria-label="Booking facts"
      >
        <span
          className={
            sellerName ? 'booking-facts-strip-item' : 'booking-facts-strip-item is-empty'
          }
        >
          <span className="booking-facts-strip-label">Booked through</span>
          <b>{blankLabel(!!sellerName, sellerName)}</b>
        </span>
        <span className="booking-facts-strip-item">
          <span className="booking-facts-strip-label">{throughLabel}</span>
          <b>{String(v.booking_source_confirmation || '').trim() || '—'}</b>
        </span>
        <span className="booking-facts-strip-item">
          <span className="booking-facts-strip-label">{typeConfLabel}</span>
          <b>
            {String(v.primary_reference || v.confirmations || '')
              .trim()
              .split(/[,;\n]/)[0]
              ?.trim() || '—'}
          </b>
        </span>
        <span className="booking-facts-strip-item">
          <span className="booking-facts-strip-label">{dateLabels.start}</span>
          <b>{String(v.travel_start || '').trim() || '—'}</b>
        </span>
        {dateLabels.end ? (
          <span className="booking-facts-strip-item">
            <span className="booking-facts-strip-label">{dateLabels.end}</span>
            <b>{String(v.travel_end || '').trim() || '—'}</b>
          </span>
        ) : null}
      </div>

      <div className="booking-expanded-card">
        <div className="booking-detail-tabs" role="tablist" aria-label="Booking details">
          {previewTabs.map((t) => {
            const n = bookingDetailTabCount(t.id, counts);
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={
                  tab === t.id ? 'booking-detail-tab is-active' : 'booking-detail-tab'
                }
                disabled={busy}
                onClick={() => setTab(t.id)}
              >
                {t.label}
                {n != null ? <span className="booking-detail-tab-count">{n}</span> : null}
              </button>
            );
          })}
        </div>

        <div className="booking-expanded-tab-body" role="tabpanel">
          {tab === 'payments' ? (
            <div className="section-body">
              <div className="table-wrap booking-payments-table-wrap">
                <table className="booking-payments-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th className="num">Amount</th>
                      <th>Method</th>
                      <th>Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paidCents != null && paidCents > 0 ? (
                      <tr>
                        <td>{isRevise ? 'Saved' : 'Today'}</td>
                        <td className="num">{dollars(paidCents)}</td>
                        <td>{String(v.receipt_method || '—')}</td>
                        <td>{String(v.receipt_reference || '')}</td>
                      </tr>
                    ) : (
                      <tr>
                        <td colSpan={4} className="muted">
                          No payments yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {isRevise ? (
                <p className="muted booking-expand-empty" style={{ marginTop: 12 }}>
                  Change money on Payments after Save. Edit here updates travel details only.
                </p>
              ) : (
                <>
                  <div className="booking-payments-inline">
                    <label
                      className={
                        saleCents != null &&
                        paidCents != null &&
                        paidCents > saleCents
                          ? 'booking-pay-field has-error'
                          : 'booking-pay-field'
                      }
                    >
                      Amount $
                      <input
                        value={v.received ?? ''}
                        disabled={busy}
                        onChange={(e) => change('received', e.target.value)}
                      />
                      {saleCents != null &&
                      paidCents != null &&
                      paidCents > saleCents ? (
                        <small className="field-hint-error" role="alert">
                          Amount exceeds this sale. Lower it, or leave excess as credit in
                          Payments.
                        </small>
                      ) : null}
                    </label>
                    <label className="booking-pay-field">
                      Method
                      <select
                        value={v.receipt_method || 'Zelle'}
                        disabled={busy}
                        onChange={(e) => change('receipt_method', e.target.value)}
                      >
                        {methods.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="booking-pay-field">
                      Reference
                      <input
                        value={v.receipt_reference ?? ''}
                        disabled={busy}
                        onChange={(e) => change('receipt_reference', e.target.value)}
                      />
                    </label>
                  </div>
                  {isCardPaymentMethod(v.receipt_method) &&
                  String(v.received || '').trim() &&
                  Number(v.received) > 0 ? (
                    <div className="booking-mock-card-fees" style={{ marginTop: 10 }}>
                      <label className="booking-pay-field">
                        Customer card fee $
                        <input
                          value={v.receipt_customer_card_fee ?? ''}
                          disabled={busy}
                          inputMode="decimal"
                          onChange={(e) => change('receipt_customer_card_fee', e.target.value)}
                        />
                      </label>
                      <label className="booking-pay-field">
                        Padova card cost $
                        <input
                          value={v.receipt_padova_card_cost ?? ''}
                          disabled={busy}
                          inputMode="decimal"
                          onChange={(e) => change('receipt_padova_card_cost', e.target.value)}
                        />
                      </label>
                    </div>
                  ) : null}
                  <p className="muted" style={{ marginTop: 10 }}>
                    Paid {paidCents == null ? '—' : dollars(paidCents)}
                    {' · '}
                    Balance{' '}
                    {balanceCents == null
                      ? '—'
                      : balanceCents <= 0
                        ? 'Paid'
                        : dollars(balanceCents)}
                    .
                  </p>
                </>
              )}
            </div>
          ) : null}

          {tab === 'costs' ? (
            <div className="section-body">
              <div className="booking-how-booked-on-costs">
                <p className="booking-how-page-hint">How booked</p>
                {isRevise ? (
                  <p className="field-hint" id="booking-how-readonly-expand">
                    {howBooked ? (
                      <>
                        <strong>{howBooked}</strong>
                      </>
                    ) : (
                      <>Not set — change on Costs after Save.</>
                    )}
                  </p>
                ) : (
                  <>
                    <div
                      className="how-booked-presets"
                      role="group"
                      aria-label="How this booking was made"
                    >
                      {HOW_BOOKED_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className={
                            howBooked === preset
                              ? 'how-booked-chip is-selected'
                              : 'how-booked-chip'
                          }
                          aria-pressed={howBooked === preset}
                          disabled={busy}
                          onClick={() => onSelectHowBooked(preset)}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    {howBooked === 'Cash / GDS' ? (
                      <div className="booking-how-followup">
                        <span className="booking-how-followup-label">Fare commissionable?</span>
                        <div
                          className="fee-note-chips"
                          role="group"
                          aria-label="GDS fare commissionable"
                        >
                          {GDS_COMMISSIONABLE_OPTIONS.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              className={
                                v.gds_commissionable === opt
                                  ? 'how-booked-chip is-selected'
                                  : 'how-booked-chip'
                              }
                              aria-pressed={v.gds_commissionable === opt}
                              disabled={busy}
                              onClick={() => change('gds_commissionable', opt)}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {howVis.showSrulyFeeHints ? (
                      <div className="booking-how-followup">
                        <span className="booking-how-followup-label">Optional fees</span>
                        <div
                          className="fee-note-chips"
                          role="group"
                          aria-label="Optional Sruly fees"
                        >
                          {SRULY_FEE_PRESETS.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              className={
                                Number(v.additional_charge) ===
                                  preset.amount_cents / 100 &&
                                String(v.additional_charge_note || '') === preset.note
                                  ? 'how-booked-chip is-selected'
                                  : 'how-booked-chip'
                              }
                              disabled={busy}
                              onClick={() => {
                                change(
                                  'additional_charge',
                                  centsToUsdInput(preset.amount_cents),
                                );
                                change('additional_charge_note', preset.note);
                              }}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {howVis.showHotelCommissionHints ? (
                      <div className="booking-how-followup">
                        <span className="booking-how-followup-label">How the hotel is paid</span>
                        <div
                          className="fee-note-chips"
                          role="group"
                          aria-label="How the hotel is paid"
                        >
                          {HOTEL_PAID_BY_OPTIONS.map((path) => (
                            <button
                              key={path}
                              type="button"
                              className={
                                v.hotel_paid_by === path
                                  ? 'how-booked-chip is-selected'
                                  : 'how-booked-chip'
                              }
                              aria-pressed={v.hotel_paid_by === path}
                              disabled={busy}
                              onClick={() => onHotelPaidBy(path)}
                            >
                              {path}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </>
                )}
              </div>

              {costCents != null ? (
                <p className="muted booking-cost-simple-note" style={{ marginTop: 14 }}>
                  Cost on Simple: <strong>{dollars(costCents)}</strong>
                </p>
              ) : null}
              <div className="booking-cost-quick-adds" role="group" aria-label="Add cost">
                {BOOKING_COST_QUICK_ADDS.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    className="booking-expand-action"
                    disabled
                    title="Save the booking first, then add cost detail lines"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {tab === 'travelers' ? (
            <div className="section-body booking-expand-tab-travelers">
              {travelerTags.names.length || travelerTags.linkedCount ? (
                <div className="booking-traveler-tags" aria-label="Travelers">
                  {travelerTags.names.map((name) => (
                    <span key={name} className="booking-traveler-tag">
                      {name}
                    </span>
                  ))}
                  {travelerTags.linkedCount > 0 && !travelerTags.names.length ? (
                    <span className="muted">{travelerTags.linkedCount} linked</span>
                  ) : null}
                </div>
              ) : (
                <p className="muted booking-expand-empty">No travelers yet.</p>
              )}
              <label className="booking-pay-field booking-traveler-paste-field">
                Add travelers
                <textarea
                  rows={2}
                  className="booking-expand-paste"
                  placeholder="First and last name — or paste a comma-separated list"
                  value={v.traveler_paste ?? ''}
                  disabled={busy}
                  onChange={(e) => change('traveler_paste', e.target.value)}
                  onBlur={() => {
                    const names = travelerNames(String(v.traveler_paste || ''));
                    if (!names.length) return;
                    const existing = new Set(
                      (Array.isArray(v.new_travelers) ? v.new_travelers : []).map((n: string) =>
                        n.toLowerCase(),
                      ),
                    );
                    const toAdd = names.filter((n) => !existing.has(n.toLowerCase()));
                    if (!toAdd.length) return;
                    change('new_travelers', [
                      ...(Array.isArray(v.new_travelers) ? v.new_travelers : []),
                      ...toAdd,
                    ]);
                    change('traveler_paste', '');
                  }}
                />
                <span className="h booking-mock-hint">
                  One person per line or commas. Names typed on Simple stay here after Expand.
                </span>
              </label>
            </div>
          ) : null}

          {tab === 'vouchers' ? (
            <div className="section-body">
              <div className="table-wrap">
                <table className="booking-payments-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Face value</th>
                      <th>Cost to me</th>
                      <th>From</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan={4} className="muted">
                        No vouchers yet.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                className="booking-expand-action"
                disabled
                title="Save the booking first"
              >
                + Voucher or credit
              </button>
            </div>
          ) : null}

          {tab === 'extras' ? (
            <div className="section-body">
              <div className="table-wrap">
                <table className="booking-payments-table booking-extras-table">
                  <thead>
                    <tr>
                      <th>What</th>
                      <th className="num">Sale</th>
                      <th className="num">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {String(v.additional_charge_note || '').trim() ||
                    String(v.additional_charge || '').trim() ? (
                      <tr>
                        <td>
                          <input
                            className="booking-expand-cell-input"
                            aria-label="Extra what"
                            value={v.additional_charge_note ?? ''}
                            disabled={busy}
                            placeholder="e.g. Extra bag"
                            onChange={(e) => change('additional_charge_note', e.target.value)}
                          />
                        </td>
                        <td className="num">
                          <input
                            className="booking-expand-cell-input"
                            aria-label="Extra sale"
                            value={v.additional_charge ?? ''}
                            disabled={busy}
                            inputMode="decimal"
                            onChange={(e) => change('additional_charge', e.target.value)}
                          />
                        </td>
                        <td className="num muted" title="Cost posts after Save on Costs">
                          —
                        </td>
                      </tr>
                    ) : (
                      <tr>
                        <td colSpan={3} className="muted">
                          No extras yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                className="booking-expand-action"
                disabled={busy}
                onClick={() => {
                  change('additional_charge_note', 'Extra bag');
                  change('additional_charge', '');
                }}
              >
                + Extra
              </button>
            </div>
          ) : null}

          {tab === 'referrer' ? (
            <div className="section-body">
              <div className="booking-payments-inline booking-referrer-preview" aria-hidden>
                <label className="booking-pay-field">
                  Referrer
                  <input disabled placeholder="After Save" value="" />
                </label>
                <label className="booking-pay-field">
                  Share of profit
                  <input disabled placeholder="—" value="" />
                </label>
                <label className="booking-pay-field">
                  Amount
                  <input disabled placeholder="—" value="" />
                </label>
              </div>
              <button
                type="button"
                className="booking-expand-action"
                disabled
                title="Save the booking first, then add a referrer"
              >
                + Referrer
              </button>
            </div>
          ) : null}

          {tab === 'documents' ? (
            <div className="section-body">
              <p className="booking-docs-section-title">
                <b>History</b>
              </p>
              <div className="table-wrap">
                <table className="booking-payments-table">
                  <tbody>
                    <tr>
                      <td className="muted">No history yet.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="booking-docs-section-title" style={{ marginTop: 16 }}>
                <b>Documents</b>
              </p>
              <div className="booking-docs-actions">
                <button
                  type="button"
                  className="booking-expand-action"
                  disabled
                  title="Save the booking first"
                >
                  + Attach file
                </button>
                <button
                  type="button"
                  className="booking-expand-action"
                  disabled
                  title="Save the booking first"
                >
                  Create invoice
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
