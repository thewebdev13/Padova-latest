'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  moneyCameInCardFeeAllocationError,
  moneyCameInFillAllocations,
  moneyCameInOpenBookings,
  moneyCameInOwedCents,
  type MoneyCameInBooking,
  type MoneyCameInSeed,
} from '@/lib/money-came-in';
import {
  PAYMENT_METHOD_OTHER,
  decimalUnits,
  mergePaymentMethodOptions,
  resolvePaymentMethod,
} from '@/lib/entry-options';
import { isCardPaymentMethod, suggestPaymentCardFees, type CardFeeSettings } from '@/lib/card-fees';
import { dateLabel } from '@/lib/display-date';
import SearchableSelect from '@/components/searchable-select';
import ListPager, { DEFAULT_LIST_PAGE_SIZE, pageSlice } from '@/components/list-pager';
import { ListEnter } from '@/components/list-chrome';

type Party = { id: string; name?: string | null };

type Props = {
  today: string;
  parties: Party[];
  bookings: MoneyCameInBooking[];
  methodExtras?: Array<string | null | undefined>;
  /** Settings defaults for Card method fee suggestions (separate line ≠ sale). */
  feeSettings?: Partial<CardFeeSettings> | null;
  /** From booking Payments deep-link: prefill From + tick that booking. */
  seed?: MoneyCameInSeed | null;
  /** Embedded on booking Payments — cancel stays on this booking. */
  embeddedOnBooking?: boolean;
  money: (cents: number | null | undefined) => string;
  onCancel: () => void;
  onSave: (data: {
    party_id: string;
    amount: number;
    date: string;
    method: string;
    reference: string;
    allocations: Array<{ booking_id: string; amount: number }>;
    customer_card_fee?: number;
    padova_card_cost?: number;
    /** Staff-typed shares. Present only when they chose to divide the fee. */
    card_fee_splits?: Array<{ booking_id: string; amount: number }>;
  }) => Promise<void>;
};

export default function MoneyCameIn(props: Props) {
  const seedBooking = String(props.seed?.booking_id || '').trim();
  const seedParty = String(props.seed?.party_id || '').trim();
  const seedAmount = String(props.seed?.amount_text || '').trim();
  const seedMethod = String(props.seed?.method || '').trim();
  const seedReference = String(props.seed?.reference || '').trim();
  const seedDate = String(props.seed?.date || '').trim();
  const [amountText, setAmountText] = useState(seedAmount);
  const [partyId, setPartyId] = useState(seedParty);
  const [method, setMethod] = useState(seedMethod || 'Zelle');
  const [methodCustom, setMethodCustom] = useState('');
  const [reference, setReference] = useState(seedReference);
  const [paidOn, setPaidOn] = useState(seedDate || props.today);
  const [customerCardFee, setCustomerCardFee] = useState('');
  const [padovaCardCost, setPadovaCardCost] = useState('');
  const [selected, setSelected] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    if (seedBooking) init[seedBooking] = true;
    for (const id of props.seed?.also_booking_ids ?? []) {
      const bookingId = String(id || '').trim();
      if (bookingId) init[bookingId] = true;
    }
    return init;
  });
  const [divideFee, setDivideFee] = useState(false);
  const [feeShares, setFeeShares] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [bookingPage, setBookingPage] = useState(1);
  const seededAmount = useRef(Boolean(seedAmount));
  const cardMethod = isCardPaymentMethod(method);

  const applyCardFeeSuggestion = (
    nextMethod: string,
    baseCents: number | null,
    clearFirst = false,
  ) => {
    if (!isCardPaymentMethod(nextMethod) || baseCents == null || !(baseCents > 0)) {
      if (clearFirst || !isCardPaymentMethod(nextMethod)) {
        setCustomerCardFee('');
        setPadovaCardCost('');
      }
      return;
    }
    try {
      const suggested = suggestPaymentCardFees(baseCents, props.feeSettings);
      const fee = (suggested.customer_card_fee / 100).toFixed(2);
      const cost = (suggested.padova_card_cost / 100).toFixed(2);
      if (clearFirst) {
        setCustomerCardFee(fee);
        setPadovaCardCost(cost);
      } else {
        setCustomerCardFee((prev) => (String(prev).trim() ? prev : fee));
        setPadovaCardCost((prev) => (String(prev).trim() ? prev : cost));
      }
    } catch {
      /* leave fields as-is */
    }
  };

  const parseAmountCents = (text: string): number | null => {
    try {
      if (!String(text).trim()) return null;
      return decimalUnits(text);
    } catch {
      return null;
    }
  };

  // Prefill amount once from seeded booking owed when staff did not type an amount (known positive only; Unknown ≠ $0).
  useEffect(() => {
    if (seededAmount.current || !seedBooking) return;
    const b = props.bookings.find((row) => String(row.id) === seedBooking);
    const owed = b ? moneyCameInOwedCents(b) : null;
    if (owed == null) return;
    seededAmount.current = true;
    setAmountText((owed / 100).toFixed(2));
    setSelected((prev) => (prev[seedBooking] ? prev : { ...prev, [seedBooking]: true }));
    if (seedParty && !partyId) setPartyId(seedParty);
    else if (!partyId && b?.customer_id) setPartyId(String(b.customer_id));
  }, [props.bookings, seedBooking, seedParty, partyId]);

  const methods = useMemo(
    () => mergePaymentMethodOptions(props.methodExtras ?? []),
    [props.methodExtras],
  );

  const openBookings = useMemo(
    () => moneyCameInOpenBookings(props.bookings, partyId || null),
    [props.bookings, partyId],
  );
  useEffect(() => {
    setBookingPage(1);
  }, [partyId]);
  const bookingPager = pageSlice(openBookings, bookingPage, DEFAULT_LIST_PAGE_SIZE);

  const amountCents = (() => {
    try {
      if (!String(amountText).trim()) return null;
      return decimalUnits(amountText);
    } catch {
      return null;
    }
  })();

  const selectedIds = openBookings.filter((b) => selected[b.id]).map((b) => b.id);
  const fill =
    amountCents != null && amountCents > 0
      ? moneyCameInFillAllocations(amountCents, openBookings, selectedIds)
      : { lines: [] as Array<{ booking_id: string; amount_cents: number }>, leftover_cents: 0 };
  const lineById = new Map(fill.lines.map((l) => [l.booking_id, l.amount_cents]));

  const toggle = (id: string) => {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (!partyId) throw new Error('Choose who paid (From).');
      if (amountCents == null || amountCents <= 0)
        throw new Error('Enter a payment amount greater than zero.');
      const resolved = resolvePaymentMethod(method, methodCustom);
      if (!resolved) throw new Error('Choose a payment method (or enter Other…).');
      if (!String(paidOn || '').trim()) throw new Error('Enter the payment date.');
      let feeCents = 0;
      let costCents = 0;
      let feeSplits: Array<{ booking_id: string; amount: number }> | undefined;
      if (isCardPaymentMethod(resolved)) {
        feeCents = String(customerCardFee).trim() ? decimalUnits(customerCardFee) : 0;
        costCents = String(padovaCardCost).trim() ? decimalUnits(padovaCardCost) : 0;
        if (feeCents < 0 || costCents < 0) throw new Error('Card fee amounts cannot be negative.');
        if (divideFee && feeCents > 0) {
          feeSplits = fill.lines.map((l) => {
            const text = String(feeShares[l.booking_id] || '').trim();
            if (!text) {
              throw new Error(
                'Enter each booking’s share of the fee. The split is not calculated for you.',
              );
            }
            return { booking_id: l.booking_id, amount: decimalUnits(text) };
          });
        }
        const feeErr = moneyCameInCardFeeAllocationError(feeCents, fill.lines.length, {
          divide: divideFee && feeCents > 0,
          splits: feeSplits?.map((s) => ({ amount_cents: s.amount })),
        });
        if (feeErr) throw new Error(feeErr);
      }
      setBusy(true);
      await props.onSave({
        party_id: partyId,
        amount: amountCents,
        date: paidOn,
        method: resolved,
        reference: String(reference || '').trim(),
        allocations: fill.lines.map((l) => ({
          booking_id: l.booking_id,
          amount: l.amount_cents,
        })),
        ...(feeCents > 0 || costCents > 0
          ? { customer_card_fee: feeCents, padova_card_cost: costCents }
          : {}),
        ...(feeSplits?.length ? { card_fee_splits: feeSplits } : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save payment.');
      setBusy(false);
    }
  };

  const embedded = Boolean(props.embeddedOnBooking);
  return (
    <form
      className={embedded ? 'page-stack money-came-in is-embedded' : 'page-stack money-came-in'}
      onSubmit={save}
    >
      <div className="money-came-in-head">
        <h2 className="money-came-in-title">Money came in</h2>
        <button type="button" className="btn" onClick={props.onCancel} disabled={busy}>
          {embedded ? 'Cancel' : 'Back to receipts'}
        </button>
      </div>

      <div className="card money-came-in-card">
        <div className="money-came-in-fields">
          <label className="form-field">
            Amount $
            <input
              inputMode="decimal"
              value={amountText}
              onChange={(e) => {
                const next = e.target.value;
                setAmountText(next);
                if (cardMethod) applyCardFeeSuggestion(method, parseAmountCents(next), true);
              }}
              aria-label="Amount"
              required
            />
          </label>
          <div className="form-field money-came-in-from">
            <label htmlFor="mci-from">From</label>
            <SearchableSelect
              id="mci-from"
              label="From"
              required
              value={partyId}
              placeholder="Name or account, e.g. Lonely Cat"
              emptyLabel="No matching person"
              options={props.parties.map((p) => ({
                value: p.id,
                label: String(p.name || '').trim() || p.id.slice(0, 8),
              }))}
              onChange={(id) => {
                setPartyId(id);
                setSelected({});
              }}
            />
            <span className="h money-came-in-from-hint">
              Then only that customer&apos;s open bookings are listed.
            </span>
          </div>
          <label className="form-field">
            Method
            <select
              value={method}
              onChange={(e) => {
                const next = e.target.value;
                setMethod(next);
                applyCardFeeSuggestion(next, parseAmountCents(amountText), true);
              }}
              aria-label="Method"
            >
              {methods.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            Reference
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              aria-label="Reference"
              placeholder="Zelle code or batch"
            />
          </label>
          <label className="form-field money-came-in-date">
            Date
            <input
              type="date"
              value={paidOn}
              onChange={(e) => setPaidOn(e.target.value)}
              aria-label="Payment date"
              required
            />
          </label>
          {method === PAYMENT_METHOD_OTHER || method === 'Other' ? (
            <label className="form-field">
              New method
              <input
                value={methodCustom}
                onChange={(e) => setMethodCustom(e.target.value)}
                aria-label="New payment method"
                placeholder="Method name"
              />
            </label>
          ) : null}
        </div>
        {cardMethod ? (
          <div className="money-came-in-card-fees">
            <label className="form-field">
              Customer card fee $
              <input
                inputMode="decimal"
                value={customerCardFee}
                onChange={(e) => setCustomerCardFee(e.target.value)}
                aria-label="Customer card fee"
              />
            </label>
            <label className="form-field">
              Padova card cost $
              <input
                inputMode="decimal"
                value={padovaCardCost}
                onChange={(e) => setPadovaCardCost(e.target.value)}
                aria-label="Padova card cost"
              />
            </label>
            <p className="muted money-came-in-hint">
              Separate booking charge — not mixed into the receipt as sale. Tick exactly one booking
              when the fee stays on that booking.
            </p>
            <label className="form-field money-came-in-divide-fee">
              <span>
                <input
                  type="checkbox"
                  checked={divideFee}
                  onChange={(e) => setDivideFee(e.target.checked)}
                  aria-label="Divide fee across these bookings"
                  disabled={busy}
                />{' '}
                Divide fee across these bookings
              </span>
              <small className="h">Type each share. The fee is not split for you.</small>
            </label>
            {divideFee
              ? fill.lines.map((line) => {
                  const booking = openBookings.find((b) => b.id === line.booking_id);
                  return (
                    <label className="form-field" key={line.booking_id}>
                      Fee share for {booking?.code || line.booking_id.slice(0, 8)} $
                      <input
                        inputMode="decimal"
                        value={feeShares[line.booking_id] || ''}
                        onChange={(e) =>
                          setFeeShares((prev) => ({ ...prev, [line.booking_id]: e.target.value }))
                        }
                        aria-label={`Fee share for ${booking?.code || line.booking_id}`}
                        placeholder="Enter this booking’s fee"
                      />
                    </label>
                  );
                })
              : null}
          </div>
        ) : null}

        <p className="muted money-came-in-hint">
          {partyId
            ? 'Tick the bookings this money covers, oldest first. Amounts fill in by themselves. Extra stays as the customer’s credit.'
            : 'Choose From first. Then only that customer’s open bookings are listed.'}
        </p>

        <div className="money-came-in-bookings">
          <ListEnter className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th aria-label="Select" />
                  <th>Booked</th>
                  <th>Customer / confirmation</th>
                  <th className="money">Owed</th>
                  <th className="money">This money</th>
                </tr>
              </thead>
              <tbody>
                {openBookings.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="muted">
                      {partyId
                        ? 'No known open balances for this payer.'
                        : 'Choose From to see open-balance bookings.'}
                    </td>
                  </tr>
                ) : (
                  bookingPager.items.map((b) => {
                    const owed = moneyCameInOwedCents(b);
                    const applied = lineById.get(b.id);
                    return (
                      <tr key={b.id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={Boolean(selected[b.id])}
                            onChange={() => toggle(b.id)}
                            aria-label={`Allocate to ${b.code || b.id.slice(0, 8)}`}
                            disabled={busy}
                          />
                        </td>
                        <td>{b.booked_on ? dateLabel(b.booked_on) : '—'}</td>
                        <td>
                          <strong>{b.customer || 'Unknown customer'}</strong>
                          <small>
                            {[b.code, b.confirmation].filter(Boolean).join(' · ') ||
                              b.id.slice(0, 8)}
                          </small>
                        </td>
                        <td className="money warn">
                          {owed != null ? props.money(owed) : 'Incomplete'}
                        </td>
                        <td className="money">
                          {selected[b.id] && applied != null ? props.money(applied) : '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </ListEnter>
          <ListPager
            page={bookingPager.page}
            totalPages={bookingPager.totalPages}
            total={bookingPager.total}
            from={bookingPager.from}
            to={bookingPager.to}
            onPage={setBookingPage}
            label="open bookings"
          />
          {selectedIds.length > 0 &&
          selectedIds.some((id) => !bookingPager.items.some((b) => b.id === id)) ? (
            <p className="muted money-came-in-hint">
              {selectedIds.length} booking{selectedIds.length === 1 ? '' : 's'} selected (including
              off this page). Allocations still fill oldest-first for every tick.
            </p>
          ) : null}
        </div>

        <div className="money-came-in-footer">
          <div>
            Left over:{' '}
            <strong>
              {amountCents == null
                ? 'Incomplete'
                : amountCents <= 0
                  ? '—'
                  : props.money(fill.leftover_cents)}
            </strong>{' '}
            <span className="muted">
              {amountCents == null ? '(enter Amount — Unknown ≠ $0)' : '(goes to customer credit)'}
            </span>
          </div>
          <div className="money-came-in-actions">
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
