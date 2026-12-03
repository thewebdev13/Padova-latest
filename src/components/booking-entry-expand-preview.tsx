'use client';

/**
 * Mock Expanded shell for New/Edit entry while unsaved.
 * Simple → Expand only switches display (keeps form values). Save persists.
 * Mock money strip = Sale · Paid · Cost · Profit · Balance (Unknown ≠ $0).
 * Money Back = after Save only (not in Expand preview tabs).
 */

import { useMemo, useState, type ReactNode } from 'react';
import { type BookingDetailTabId } from '@/lib/booking-detail-tabs';
import {
  bookedThroughConfirmationLabel,
  bookingTypeConfirmationLabel,
  travelDateLabels,
} from '@/lib/booking-derived';
import { HOW_BOOKED_PRESETS, decimalUnits, mergePaymentMethodOptions, type HowBookedPreset } from '@/lib/entry-options';
import { howBookedVisibility } from '@/lib/how-booked';
import type { DraftProfitResult } from '@/lib/profit-by-how-booked';
import {
  defaultOurCommissionSharePercent,
  profitDriverFieldsFor,
  resolveProfitFamily,
} from '@/lib/profit-by-how-booked';
import { buildProfitComputeOptions } from '@/lib/draft-profit-drivers';
import { GDS_COMMISSIONABLE_OPTIONS } from '@/lib/gds-commissionable';
import { HOTEL_PAID_BY_OPTIONS, type HotelPaidBy } from '@/lib/hotel-paid-by';
import { hotelCommissionEntryTerms } from '@/lib/booking-commission-split';
import { isCardPaymentMethod } from '@/lib/card-fees';
import Cap1PmFieldGroup from '@/components/cap1-pm-field-group';
import BookingDetailShell from '@/components/booking-detail-shell';
import BookingPaymentsPanel from '@/components/booking-payments-panel';
import BookingCostsPanel from '@/components/booking-costs-panel';
import BookingTravelersPanel from '@/components/booking-travelers-panel';
import BookingVouchersPanel from '@/components/booking-vouchers-panel';
import BookingExtrasPanel from '@/components/booking-extras-panel';
import BookingReferrerPanel from '@/components/booking-referrer-panel';
import BookingDocumentsPanel from '@/components/booking-documents-panel';
import {
  applyOnlinePriceReference,
  creditsPointsPath,
} from '@/lib/booking-credits-online';
import { sheetReviewQueuePath } from '@/lib/excel-booking-expand-coverage';
import { BOOKING_COST_QUICK_ADDS } from '@/lib/booking-cost-quick-adds';
import type { BookingPaymentTabRow } from '@/lib/booking-payments-tab';
import SearchableSelect from './searchable-select';
import FlightTripFields from './flight-trip-fields';
import BookingProfitBreakdown from './booking-profit-breakdown';
import BookingProfitDriverFields from './booking-profit-driver-fields';
import { flightDisplayRoute, travelerNames } from '@/lib/booking-ux';
import { looksLikePersonName } from '@/lib/traveler-name-guard';

type R = Record<string, any>;

type Props = {
  values: R;
  change: (key: string, value: unknown) => void;
  /** Full form replace for trip type / route (keeps money and travelers). */
  onFlightChange?: (next: R | ((current: R) => R)) => void;
  travelStartError?: string;
  travelEndError?: string;
  busy: boolean;
  dollars: (cents: number) => string;
  saleCents: number | null;
  costCents: number | null;
  /** Cost $ on Expand Costs (writes Simple cost component — toggle keeps value). */
  costInput: string;
  onCostInput: (value: string) => void;
  /** Blank Paid now = Incomplete (Unknown ≠ $0). */
  paidCents: number | null;
  customerName: string;
  /** Booked through channel label (source method) — never seller / supplier IDs. */
  channelName: string;
  /** Travel supplier (airline/property/rental) — separate from channel. */
  travelSupplierName: string;
  travelSupplierOptions?: { value: string; label: string }[];
  /** Outside-seller acquisition source (Purchased From). */
  purchasedFromId?: string;
  onPurchasedFromChange?: (sellerId: string) => void;
  purchasedFromOptions?: { value: string; label: string }[];
  paymentMethodOptions: string[];
  howBooked: HowBookedPreset | '';
  /** PDF #2 how-booked draft profit (Incomplete until drivers filled). */
  draftProfit?: DraftProfitResult | null;
  isRevise: boolean;
  onSelectHowBooked: (preset: HowBookedPreset) => void;
  onHotelPaidBy: (path: HotelPaidBy) => void;
  /** Cap1 Account Under search options (select → autofill account / ref). */
  sourceProfiles?: R[];
  /** Saved traveler directory for Expand search (New/Edit same shell). */
  travelerOptions?: { value: string; label: string }[];
  travelerIds?: string[];
  onTravelerIdsChange?: (ids: string[]) => void;
  /** Commit the Amount/Method/Reference boxes as a new receipt line. */
  onCommitPayment?: () => void;
  onRemovePayment?: (id: string) => void;
  paymentDraftError?: string;
  /** Prompt 21: clear failed-add red when Amount is focused again. */
  onClearPaymentDraftError?: () => void;
  /** G4: Paid by control for Expand payment capture. */
  paidBySlot?: ReactNode;
  /** PDF #6: odd Expand paste names → parent odd-name confirm (Add anyway). */
  onOddTravelerName?: (name: string) => void;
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
  onFlightChange,
  travelStartError = '',
  travelEndError = '',
  busy,
  dollars,
  saleCents,
  costCents,
  costInput,
  onCostInput,
  paidCents,
  channelName,
  travelSupplierName,
  travelSupplierOptions = [],
  purchasedFromId = '',
  onPurchasedFromChange,
  purchasedFromOptions = [],
  paymentMethodOptions,
  howBooked,
  draftProfit = null,
  isRevise,
  onSelectHowBooked,
  onHotelPaidBy,
  sourceProfiles = [],
  travelerOptions = [],
  travelerIds = [],
  onTravelerIdsChange,
  onCommitPayment,
  onRemovePayment,
  paymentDraftError = '',
  onClearPaymentDraftError,
  paidBySlot,
  onOddTravelerName,
}: Props) {
  const [tab, setTab] = useState<BookingDetailTabId>('payments');
  const dateLabels = travelDateLabels(
    v.product || 'Flight',
    String(v.trip_type || 'Round Trip'),
  );
  const product = String(v.product || 'Flight');
  const routeShown = product === 'Flight' ? flightDisplayRoute(v) : '';
  const throughLabel = bookedThroughConfirmationLabel(channelName || undefined);
  const typeConfLabel = bookingTypeConfirmationLabel(product);
  const howVis = howBookedVisibility(howBooked);
  const expandProfitFamily = resolveProfitFamily({
    howBooked,
    methodName: channelName,
  });
  const expandProfitOpts = buildProfitComputeOptions(v);
  const expandProfitDrivers = profitDriverFieldsFor(expandProfitFamily, expandProfitOpts);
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
    draftProfit?.status === 'ok'
      ? draftProfit.profit_cents
      : draftProfit
        ? null
        : saleCents == null || costCents == null
          ? null
          : saleCents - costCents;
  const profitIncompleteLabel =
    draftProfit?.status === 'incomplete' ? draftProfit.incomplete_label : null;

  const entryLines = Array.isArray(v.entry_payment_lines) ? v.entry_payment_lines : [];
  const draftPayCount =
    String(v.received ?? '').trim() !== '' && Number(v.received) > 0 ? 1 : 0;
  const paymentCount = entryLines.length + draftPayCount;
  const costCount = costCents != null ? 1 : 0;
  const travelerCount = Math.max(travelerTags.names.length, travelerTags.linkedCount);
  const counts: Partial<Record<BookingDetailTabId, number>> = {
    payments: paymentCount,
    costs: costCount,
    travelers: travelerCount,
  };

  const methods = mergePaymentMethodOptions(paymentMethodOptions);
  // Money Unknown stays Incomplete on revise; PDF #12a empty facts say Not added.
  const blankAsIncomplete = isRevise;
  const blankLabel = (filled: boolean, value: string) => (filled ? value : 'Not added');
  /** Expand keeps values in form until Save — same chrome as View, draft mode. */
  const panelMode = 'draft' as const;
  const paymentRows: BookingPaymentTabRow[] = entryLines.map((line: R) => ({
    id: String(line.id),
    date: String(line.paid_on || '').trim() || 'Today',
    amount_cents: Number.isFinite(Number(line.amount_cents)) ? Number(line.amount_cents) : null,
    method: String(line.method || '—'),
    reference: String(line.reference || ''),
    payment_id: line.payment_id ? String(line.payment_id) : null,
    incomplete: false,
  }));
  const voucherDraftRows = [
    String(v.sheet_tc_voucher || '').trim()
      ? {
          id: 'tc-voucher',
          item: 'TC voucher paid',
          faceLabel: String(v.sheet_tc_voucher),
          costLabel: '—',
          fromLabel: 'Cap1 credit',
        }
      : null,
    String(v.pm_payed_tc || '').trim()
      ? {
          id: 'payed-tc',
          item: 'Payed TC',
          faceLabel: String(v.pm_payed_tc),
          costLabel: '—',
          fromLabel: 'Cap1 credit',
        }
      : null,
    String(v.pm_travel_credit || '').trim()
      ? {
          id: 'travel-credit',
          item: 'Travel Credit',
          faceLabel: String(v.pm_travel_credit),
          costLabel: '—',
          fromLabel: 'New credit — mark Received on Credits',
        }
      : null,
  ].filter(Boolean) as {
    id: string;
    item: string;
    faceLabel: string;
    costLabel: string;
    fromLabel: string;
  }[];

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
            className={`booking-money-sum-item ${
              profitIncompleteLabel
                ? 'tone-neutral is-incomplete'
                : profitCents == null
                  ? 'tone-neutral is-empty'
                  : profitCents < 0
                    ? 'tone-loss is-loss'
                    : 'tone-ok'
            }`}
          >
            <span className="booking-money-sum-label">
              Profit
              {draftProfit?.status === 'ok' ? (
                <span className="profit-badge is-estimated">Estimated</span>
              ) : null}
              {draftProfit?.status === 'incomplete' ? (
                <span className="profit-badge is-needs-info">Needs info</span>
              ) : null}
            </span>
            <strong>
              {profitIncompleteLabel
                ? 'Incomplete'
                : moneyDisplay(profitCents, dollars, blankAsIncomplete)}
            </strong>
          </div>
          <div
            className={`booking-money-sum-item tone-${
              (balanceCents != null && balanceCents > 0) ||
              (saleCents != null && (paidCents ?? 0) < saleCents)
                ? 'warn'
                : 'neutral'
            }${saleCents == null && balanceCents == null ? ' is-empty' : ''}`}
          >
            <span className="booking-money-sum-label">Balance</span>
            <strong>
              {/* G9: Sale known → numeric Sale − paid; Incomplete only when Sale missing. */}
              {saleCents == null
                ? blankAsIncomplete
                  ? 'Incomplete'
                  : '—'
                : balanceCents == null
                  ? dollars(saleCents - (paidCents ?? 0))
                  : balanceCents <= 0
                    ? 'Paid'
                    : dollars(balanceCents)}
            </strong>
          </div>
        </div>
        {draftProfit ? (
          <BookingProfitBreakdown draftProfit={draftProfit} dollars={dollars} />
        ) : null}
      </div>

      {product === 'Flight' && onFlightChange ? (
        <div className="booking-expand-flight">
          <FlightTripFields
            values={v}
            busy={busy}
            dates="inline"
            startError={travelStartError}
            endError={travelEndError}
            onValues={onFlightChange}
          />
        </div>
      ) : null}

      <div
        className={
          dateLabels.end ? 'booking-facts-strip has-return' : 'booking-facts-strip'
        }
        aria-label="Booking facts"
      >
        <span
          className={
            channelName ? 'booking-facts-strip-item' : 'booking-facts-strip-item is-empty'
          }
        >
          <span className="booking-facts-strip-label">Booked through</span>
          <b>{blankLabel(!!channelName, channelName)}</b>
        </span>
        <span
          className={
            travelSupplierName
              ? 'booking-facts-strip-item'
              : 'booking-facts-strip-item is-empty'
          }
        >
          <span className="booking-facts-strip-label">Travel supplier</span>
          <b>{blankLabel(!!travelSupplierName, travelSupplierName)}</b>
        </span>
        <span className="booking-facts-strip-item">
          <span className="booking-facts-strip-label">{throughLabel}</span>
          <b>{String(v.booking_source_confirmation || '').trim() || 'Not added'}</b>
        </span>
        <span className="booking-facts-strip-item">
          <span className="booking-facts-strip-label">{typeConfLabel}</span>
          <b>
            {String(v.primary_reference || v.confirmations || '')
              .trim()
              .split(/[,;\n]/)[0]
              ?.trim() || 'Not added'}
          </b>
        </span>
        {product === 'Flight' ? (
          <span
            className={
              routeShown ? 'booking-facts-strip-item' : 'booking-facts-strip-item is-empty'
            }
          >
            <span className="booking-facts-strip-label">Route</span>
            <b>{routeShown || '—'}</b>
          </span>
        ) : null}
        <span className="booking-facts-strip-item">
          <span className="booking-facts-strip-label">{dateLabels.start}</span>
          <b>
            {(v.trip_type === 'Multi-City'
              ? String(v.segments?.[0]?.date || '')
              : String(v.travel_start || '')
            ).trim() || '—'}
          </b>
        </span>
        {dateLabels.end ? (
          <span className="booking-facts-strip-item">
            <span className="booking-facts-strip-label">{dateLabels.end}</span>
            <b>{String(v.travel_end || '').trim() || '—'}</b>
          </span>
        ) : null}
      </div>

      <BookingDetailShell
        activeTab={tab}
        onTabChange={setTab}
        counts={counts}
        showMoneyBack={false}
        disabled={busy}
        tablistLabel="Booking details"
      >
          {tab === 'payments' ? (
            <BookingPaymentsPanel
              mode={panelMode}
              rows={paymentRows}
              amount={v.received ?? ''}
              method={v.receipt_method || 'Zelle'}
              reference={v.receipt_reference ?? ''}
              methodOptions={methods}
              paidLabel={paidCents == null ? '—' : dollars(paidCents)}
              balanceLabel={
                saleCents == null
                  ? '—'
                  : balanceCents == null
                    ? dollars(saleCents)
                    : balanceCents <= 0
                      ? 'Paid'
                      : dollars(balanceCents)
              }
              formatMoney={dollars}
              busy={busy}
              amountError={
                saleCents != null && paidCents != null && paidCents > saleCents
              }
              amountHint={paymentDraftError}
              amountInputId="booking-next-payment-amount"
              addOnEnter
              addButtonLabel="+ Add payment"
              onRemoveRow={
                onRemovePayment
                  ? (row) => onRemovePayment(row.id)
                  : undefined
              }
              onAmountChange={(val) => change('received', val)}
              onAmountFocus={onClearPaymentDraftError}
              onMethodChange={(val) => change('receipt_method', val)}
              onReferenceChange={(val) => change('receipt_reference', val)}
              onMoneyCameIn={() => {
                if (onCommitPayment) {
                  onCommitPayment();
                  return;
                }
                if (!String(v.received || '').trim()) {
                  change(
                    'received',
                    balanceCents != null && balanceCents > 0
                      ? (balanceCents / 100).toFixed(2)
                      : '',
                  );
                }
              }}
              paidBySlot={paidBySlot}
              cardFeesSlot={
                isCardPaymentMethod(v.receipt_method) &&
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
                ) : null
              }
              bottomSlot={
                <details className="optional-block booking-payments-sheet-note">
                  <summary>Sheet Paid note (evidence only)</summary>
                  <label className="booking-pay-field" style={{ display: 'block', marginTop: 8 }}>
                    Paid (sheet note)
                    <input
                      aria-label="Paid (sheet note)"
                      value={v.sheet_paid_text ?? ''}
                      disabled={busy}
                      placeholder="Zelle / down / na"
                      onChange={(e) => change('sheet_paid_text', e.target.value)}
                    />
                  </label>
                </details>
              }
            />
          ) : null}

          {tab === 'costs' ? (
            <BookingCostsPanel
              mode={panelMode}
              costLabel={costCents == null ? '—' : dollars(costCents)}
              busy={busy}
              emptyDetailHint="No detail lines. Add them only if you want the detail."
              onQuickAdd={(id) => {
                const q = BOOKING_COST_QUICK_ADDS.find((row) => row.id === id);
                const kind = String((q?.fundDefaults as { kind?: string })?.kind || '').trim();
                if (kind) change('funding_kind_draft', kind);
                if (id === 'points') onSelectHowBooked('Points (Padova-owned)');
                if (id === 'cash_card' && !howBooked) onSelectHowBooked('Cash / GDS');
              }}
            >
              <div className="booking-how-booked-on-costs">
                <p className="booking-how-page-hint">How booked</p>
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
                        howBooked === preset ? 'how-booked-chip is-selected' : 'how-booked-chip'
                      }
                      aria-pressed={howBooked === preset}
                      disabled={busy}
                      onClick={() => onSelectHowBooked(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                {resolveProfitFamily({ howBooked, methodName: channelName }) === 'cash_gds' ? (
                  <div className="booking-how-followup">
                    <span className="booking-how-followup-label">Fare commissionable?</span>
                    <div className="fee-note-chips" role="group" aria-label="GDS fare commissionable">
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
                          onClick={() => {
                            change('gds_commissionable', opt);
                            if (opt !== 'Yes') change('pnr_created_by', '');
                            if (opt !== 'No') change('sruly_voucher_used', '');
                          }}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {v.gds_commissionable === 'Yes' ? (
                      <div className="booking-how-followup" style={{ marginTop: 8 }}>
                        <span className="booking-how-followup-label">Who created the PNR?</span>
                        <div className="fee-note-chips" role="group" aria-label="Who created the PNR">
                          {(
                            [
                              { id: 'sruly', label: 'Sruly (50%)' },
                              { id: 'us', label: 'We did (60%)' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={
                                v.pnr_created_by === opt.id
                                  ? 'how-booked-chip is-selected'
                                  : 'how-booked-chip'
                              }
                              aria-pressed={v.pnr_created_by === opt.id}
                              disabled={busy}
                              onClick={() => {
                                change('pnr_created_by', opt.id);
                                const cur = String(v.profit_our_commission_share || '').trim();
                                if (!cur || cur === '50' || cur === '60') {
                                  change(
                                    'profit_our_commission_share',
                                    defaultOurCommissionSharePercent(opt.id),
                                  );
                                }
                              }}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {v.gds_commissionable === 'No' ? (
                      <div className="booking-how-followup" style={{ marginTop: 8 }}>
                        <span className="booking-how-followup-label">
                          $50 PNR fee applies. Voucher used? (+$30)
                        </span>
                        <div className="fee-note-chips" role="group" aria-label="Sruly voucher used">
                          {(['Yes', 'No'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              className={
                                v.sruly_voucher_used === opt
                                  ? 'how-booked-chip is-selected'
                                  : 'how-booked-chip'
                              }
                              aria-pressed={v.sruly_voucher_used === opt}
                              disabled={busy}
                              onClick={() => change('sruly_voucher_used', opt)}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {howVis.showHotelCommissionHints ? (
                  <div className="booking-how-followup">
                    <span className="booking-how-followup-label">How the hotel is paid</span>
                    <div className="fee-note-chips" role="group" aria-label="How the hotel is paid">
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
                    {!isRevise ? (
                      <div className="booking-how-followup" style={{ marginTop: 8 }}>
                        <p>
                          Hotel commission via Sruly: <strong>90% to us</strong>. Expected
                          commission counts in profit in the month booked; confirm when money
                          arrives. Waiting list: Expected commissions.
                        </p>
                        <label className="check-row">
                          <input
                            type="checkbox"
                            checked={Boolean(v.iata_collecting_agency)}
                            disabled={busy}
                            onChange={(e) => change('iata_collecting_agency', e.target.checked)}
                          />
                          IATA collecting agency on this booking
                        </label>
                        <label className="booking-pay-field">
                          Gross commission
                          <input
                            aria-label="Gross commission"
                            inputMode="decimal"
                            disabled={busy}
                            value={v.commission_gross || ''}
                            placeholder="Unknown"
                            onChange={(e) => change('commission_gross', e.target.value)}
                          />
                        </label>
                        <p>
                          {(() => {
                            const cents = (raw: unknown) =>
                              raw === '' || raw == null ? undefined : decimalUnits(String(raw));
                            const terms = hotelCommissionEntryTerms({
                              collectingAgency: Boolean(v.iata_collecting_agency),
                              grossCents: cents(v.commission_gross),
                              splitChanged: Boolean(v.commission_split_open),
                              keepBps:
                                v.commission_split_open &&
                                String(v.commission_keep_percent || '').trim()
                                  ? Math.round(Number(v.commission_keep_percent) * 100)
                                  : null,
                              fixedRetainedCents:
                                v.commission_split_open &&
                                String(v.commission_keep_fixed || '').trim()
                                  ? cents(v.commission_keep_fixed)
                                  : null,
                            });
                            if (terms.agency_retained == null || terms.amount == null)
                              return 'Agency keep and Padova net stay Unknown until this booking has a gross and a split.';
                            return `Agency keep $${(terms.agency_retained / 100).toFixed(2)} · Padova net $${((terms.amount - terms.agency_retained) / 100).toFixed(2)}`;
                          })()}
                        </p>
                        <button
                          type="button"
                          className="btn small"
                          disabled={busy}
                          onClick={() => change('commission_split_open', !v.commission_split_open)}
                        >
                          Change this booking&apos;s split
                        </button>
                        {v.commission_split_open ? (
                          <div className="form-grid">
                            <label>
                              Agency keep percent
                              <input
                                aria-label="Agency keep percent"
                                inputMode="decimal"
                                disabled={busy}
                                value={v.commission_keep_percent || ''}
                                placeholder="e.g. 9"
                                onChange={(e) => change('commission_keep_percent', e.target.value)}
                              />
                            </label>
                            <label>
                              Or fixed agency keep
                              <input
                                aria-label="Fixed agency keep"
                                inputMode="decimal"
                                disabled={busy}
                                value={v.commission_keep_fixed || ''}
                                placeholder="Fixed amount"
                                onChange={(e) => change('commission_keep_fixed', e.target.value)}
                              />
                            </label>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {howVis.showCap1Hints ? (
                  <Cap1PmFieldGroup
                    values={v}
                    change={change}
                    busy={busy}
                    profiles={sourceProfiles}
                  />
                ) : null}
                {/* PDF #2: Expand-only paths need Cap1/Points/GDS driver boxes (same as Simple). */}
                {expandProfitDrivers.length ? (
                  <div className="booking-how-followup" style={{ marginTop: 10 }}>
                    <span className="booking-how-followup-label">Profit drivers</span>
                    <BookingProfitDriverFields
                      fields={expandProfitDrivers}
                      values={v}
                      busy={busy}
                      change={change}
                    />
                  </div>
                ) : null}
                {howVis.showOutsideSeller ? (
                  <div className="booking-how-followup">
                    {onPurchasedFromChange ? (
                      <label className="booking-pay-field" style={{ marginTop: 8 }}>
                        Purchased From
                        <SearchableSelect
                          id="expand-purchased-from"
                          label="Purchased From"
                          value={purchasedFromId}
                          options={purchasedFromOptions}
                          allowClear
                          hideCount
                          emptyLabel="Search sellers / acquisition sources"
                          onChange={(id) => onPurchasedFromChange(id)}
                        />
                      </label>
                    ) : null}
                  </div>
                ) : null}
                {howVis.showVoucherFunding ? (
                  <p className="booking-how-followup muted">
                    Voucher / credit — pick Credits balance on Cost lines; face = booking cost, basis
                    stays on the batch (never double-count). Open Credits & points to acquire Travel
                    Credit / TC first.
                  </p>
                ) : null}
                {howVis.showFhrHints ? (
                  <p className="booking-how-followup muted">
                    FHR — customer price minus Padova cost; program name in More if needed.
                  </p>
                ) : null}
              </div>

              <div className="booking-payments-inline" style={{ marginTop: 14 }}>
                {product !== 'Other' ? (
                  <label className="booking-pay-field" style={{ gridColumn: '1 / -1' }}>
                    Travel supplier
                    <SearchableSelect
                      id="expand-travel-supplier"
                      label="Travel supplier"
                      value={String(v.provider_id || '')}
                      options={travelSupplierOptions}
                      allowClear
                      hideCount
                      emptyLabel={
                        product === 'Flight'
                          ? 'Airline / travel supplier'
                          : product === 'Hotel'
                            ? 'Property / travel supplier'
                            : 'Rental / travel supplier'
                      }
                      onChange={(id) => {
                        if (!busy) change('provider_id', id);
                      }}
                    />
                    <span className="muted" style={{ display: 'block', marginTop: 4 }}>
                      Actual travel provider — separate from Booked through and Purchased From.
                    </span>
                  </label>
                ) : null}
                <label className="booking-pay-field">
                  Cost $
                  <input
                    aria-label="Cost (USD)"
                    value={costInput}
                    disabled={busy || (isRevise && costCents != null)}
                    inputMode="decimal"
                    placeholder={isRevise && costCents != null ? dollars(costCents) : ''}
                    onChange={(e) => onCostInput(e.target.value)}
                  />
                </label>
                <label className="booking-pay-field" style={{ gridColumn: '1 / -1' }}>
                  Notes
                  <textarea
                    rows={2}
                    className="booking-expand-paste"
                    aria-label="Notes"
                    value={v.notes ?? ''}
                    disabled={busy}
                    placeholder="Desk note — stays when you switch Simple ↔ Expand"
                    onChange={(e) => change('notes', e.target.value)}
                  />
                </label>
              </div>

              <div className="booking-expand-pricing" style={{ marginTop: 16 }}>
                <p className="booking-how-page-hint">Pricing helpers ($$ / % / online)</p>
                <div className="booking-payments-inline" style={{ marginTop: 8 }}>
                  <label className="booking-pay-field">
                    Online price $
                    <input
                      aria-label="Online price (Expand)"
                      type="number"
                      step="0.01"
                      min="0"
                      value={v.comparable_price ?? v.online_price_text ?? ''}
                      disabled={busy}
                      placeholder="Reference"
                      onChange={(e) => {
                        const next = applyOnlinePriceReference(v, e.target.value);
                        change('comparable_price', next.comparable_price);
                        change('online_price_text', next.online_price_text);
                        change('record_comparable', next.record_comparable);
                        change('pricing_method', next.pricing_method);
                        if (next.price_override != null) change('price_override', next.price_override);
                      }}
                    />
                  </label>
                  <label className="booking-pay-field">
                    Discount %
                    <input
                      aria-label="Discount percent"
                      type="number"
                      step="0.01"
                      min="0"
                      value={v.discount_percent ?? ''}
                      disabled={busy}
                      placeholder="Sheet %"
                      onChange={(e) => {
                        change('discount_percent', e.target.value);
                        if (String(e.target.value || '').trim()) {
                          change('pricing_method', 'Percentage Off Comparable Online Price');
                        }
                      }}
                    />
                  </label>
                  <label className="booking-pay-field">
                    Fixed margin $$
                    <input
                      aria-label="Fixed margin dollars"
                      type="number"
                      step="0.01"
                      min="0"
                      value={v.fixed_margin ?? ''}
                      disabled={busy}
                      placeholder="Sheet $$"
                      onChange={(e) => {
                        change('fixed_margin', e.target.value);
                        if (String(e.target.value || '').trim()) {
                          change('pricing_method', 'Fixed Margin');
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="booking-expand-sheet-extras" style={{ marginTop: 16 }}>
                <p className="booking-how-page-hint">Sheet extras (Simple ↔ Expand keep these)</p>
                <div className="booking-payments-inline" style={{ marginTop: 8 }}>
                  <label className="booking-pay-field">
                    Sabre / GDS
                    <input
                      aria-label="Sabre / GDS (Expand)"
                      value={v.sabre_reference ?? ''}
                      disabled={busy}
                      onChange={(e) => change('sabre_reference', e.target.value)}
                    />
                  </label>
                  <label className="booking-pay-field">
                    Voucher / hotel conf
                    <input
                      aria-label="Voucher / hotel confirmation (Expand)"
                      value={v.voucher_hotel_confirmation ?? ''}
                      disabled={busy}
                      onChange={(e) => change('voucher_hotel_confirmation', e.target.value)}
                    />
                  </label>
                  <label className="booking-pay-field">
                    Account
                    <input
                      aria-label="Account (Expand)"
                      value={v.sheet_account ?? ''}
                      disabled={busy}
                      onChange={(e) => change('sheet_account', e.target.value)}
                    />
                  </label>
                  <label className="booking-pay-field">
                    Paid Cash evidence
                    <input
                      aria-label="Paid Cash evidence (Expand)"
                      value={v.sheet_paid_cash ?? ''}
                      disabled={busy}
                      onChange={(e) => change('sheet_paid_cash', e.target.value)}
                    />
                  </label>
                  <label className="booking-pay-field">
                    TC voucher paid
                    <input
                      aria-label="TC voucher paid (Expand)"
                      value={v.sheet_tc_voucher ?? ''}
                      disabled={busy}
                      onChange={(e) => change('sheet_tc_voucher', e.target.value)}
                    />
                  </label>
                </div>
                <p className="muted booking-expand-empty" style={{ marginTop: 10 }}>
                  <a className="linkish" href={creditsPointsPath()}>
                    Credits & points
                  </a>
                  {' · '}
                  Money came in stays on Payments (this booking) ·{' '}
                  <a className="linkish" href={sheetReviewQueuePath()}>
                    Review queue
                  </a>
                  .
                </p>
              </div>
            </BookingCostsPanel>
          ) : null}

          {tab === 'travelers' ? (
            <BookingTravelersPanel
              mode={panelMode}
              chips={[
                ...travelerTags.names.map((name) => ({ id: `name:${name}`, name })),
                ...(travelerTags.linkedCount > 0 && !travelerTags.names.length
                  ? [{ id: 'linked', name: `${travelerTags.linkedCount} linked` }]
                  : []),
              ]}
              searchOptions={travelerOptions.filter(
                (o) => !travelerIds.includes(String(o.value)),
              )}
              pasteValue={v.traveler_paste ?? ''}
              busy={busy}
              canEdit
              searchId="expand-traveler-search"
              peopleLabel={product === 'Hotel' ? 'guests' : 'travelers'}
              emptyLabel={product === 'Hotel' ? 'No guests yet.' : 'No travelers yet.'}
              onSearchSelect={(id) => {
                if (!onTravelerIdsChange || busy) return;
                if (travelerIds.includes(id)) return;
                onTravelerIdsChange([...travelerIds, id]);
              }}
              onPasteChange={(val) => change('traveler_paste', val)}
              onPasteCommit={() => {
                const names = travelerNames(String(v.traveler_paste || ''));
                if (!names.length) return;
                const existing = new Set(
                  (Array.isArray(v.new_travelers) ? v.new_travelers : []).map((n: string) =>
                    n.toLowerCase(),
                  ),
                );
                const toAdd: string[] = [];
                let odd: string | null = null;
                for (const n of names) {
                  if (existing.has(n.toLowerCase())) continue;
                  if (!looksLikePersonName(n)) {
                    if (!odd) odd = n;
                    continue;
                  }
                  toAdd.push(n);
                  existing.add(n.toLowerCase());
                }
                if (toAdd.length) {
                  change('new_travelers', [
                    ...(Array.isArray(v.new_travelers) ? v.new_travelers : []),
                    ...toAdd,
                  ]);
                }
                // PDF #6: odd names need Add anyway (parent prompt) — keep remainder in paste.
                const leftover = names.filter((n) => !looksLikePersonName(n));
                change('traveler_paste', leftover.join(', '));
                if (odd && onOddTravelerName) onOddTravelerName(odd);
              }}
            />
          ) : null}

          {tab === 'vouchers' ? (
            <BookingVouchersPanel
              mode={panelMode}
              rows={voucherDraftRows}
              busy={busy}
              canAdd
              emptyLabel="No voucher or credit on this draft."
              intro="Vouchers or credits used on this booking. Pick one from stock or type a new one."
              onAdd={() => {
                if (!String(v.sheet_tc_voucher || '').trim()) change('sheet_tc_voucher', '');
              }}
              footerSlot={
                <div className="booking-vouchers-evidence">
                  <label className="booking-pay-field">
                    TC voucher paid (evidence)
                    <input
                      aria-label="TC voucher paid (Expand vouchers)"
                      value={v.sheet_tc_voucher ?? ''}
                      disabled={busy}
                      placeholder="TC voucher"
                      onChange={(e) => change('sheet_tc_voucher', e.target.value)}
                    />
                  </label>
                  <p className="muted booking-expand-empty" style={{ marginTop: 8, marginBottom: 0 }}>
                    Acquire / spend inventory on{' '}
                    <a className="linkish" href={creditsPointsPath()}>
                      Credits & points
                    </a>
                    . Face and cost-to-me stay on this booking when you Save.
                  </p>
                </div>
              }
            />
          ) : null}

          {tab === 'extras' ? (
            <BookingExtrasPanel
              mode={panelMode}
              rows={[]}
              busy={busy}
              canAdd
              editableDraft={{
                what: v.additional_charge_note ?? '',
                sale: v.additional_charge ?? '',
                onWhat: (val) => change('additional_charge_note', val),
                onSale: (val) => change('additional_charge', val),
              }}
              onAdd={() => {
                change('additional_charge_note', 'Extra bag');
                change('additional_charge', '');
              }}
            />
          ) : null}

          {tab === 'referrer' ? (
            <BookingReferrerPanel
              mode={panelMode}
              referrer={v.referrer_note ?? ''}
              share={v.referrer_share ?? ''}
              amount={v.referrer_amount ?? ''}
              busy={busy}
              onReferrerChange={(val) => change('referrer_note', val)}
              onShareChange={(val) => change('referrer_share', val)}
              onAmountChange={(val) => change('referrer_amount', val)}
            />
          ) : null}

          {tab === 'documents' ? (
            <BookingDocumentsPanel
              mode={panelMode}
              historyRows={[]}
              formatWhen={(iso) => iso}
              busy={busy}
              canAttach={false}
              canCreateInvoice={false}
              draftDoc={{
                label: v.document_label ?? '',
                kind: v.document_kind || 'other',
                url: v.document_url ?? '',
                onLabel: (val) => change('document_label', val),
                onKind: (val) => change('document_kind', val),
                onUrl: (val) => change('document_url', val),
              }}
            />
          ) : null}

      </BookingDetailShell>
    </div>
  );
}
