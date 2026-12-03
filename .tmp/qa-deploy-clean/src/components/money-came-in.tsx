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
import {
  isCardPaymentMethod,
  suggestPaymentCardFees,
  type CardFeeSettings,
} from '@/lib/card-fees';
import { dateLabel } from '@/lib/display-date';
import SearchableSelect from '@/components/searchable-select';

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
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    seedBooking ? { [seedBooking]: true } : {},
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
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
      if (isCardPaymentMethod(resolved)) {
        feeCents = String(customerCardFee).trim() ? decimalUnits(customerCardFee) : 0;
        costCents = String(padovaCardCost).trim() ? decimalUnits(padovaCardCost) : 0;
        if (feeCents < 0 || costCents < 0) throw new Error('Card fee amounts cannot be negative.');
        const feeErr = moneyCameInCardFeeAllocationError(feeCents, fill.lines.length);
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
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save payment.');
      setBusy(false);
    }
  };

  return (
    <form className="page-stack money-came-in" onSubmit={save}>
      <div className="money-came-in-head">
        <h2 className="money-came-in-title">Money came in</h2>
        <button type="button" className="btn" onClick={props.onCancel} disabled={busy}>
          Back to receipts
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
            <span className="h money-came-in-from-hint">Search the directory. Do not invent a payer.</span>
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
              Separate booking charge — not mixed into the receipt as sale. Tick exactly one
              booking when fee &gt; 0.
            </p>
          </div>
        ) : null}

        <p className="muted money-came-in-hint">
          Tick the bookings this money covers, oldest first. Amounts fill in by themselves. Extra
          stays as the customer&apos;s credit.
          {!partyId ? ' Choose From to list that customer’s open balances.' : null}
        </p>

        <div className="table-wrap">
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
                openBookings.map((b) => {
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
                          {[b.code, b.confirmation].filter(Boolean).join(' · ') || b.id.slice(0, 8)}
                        </small>
                      </td>
                      <td className="money warn">{owed != null ? props.money(owed) : 'Incomplete'}</td>
                      <td className="money">
                        {selected[b.id] && applied != null ? props.money(applied) : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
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
              {amountCents == null
                ? '(enter Amount — Unknown ≠ $0)'
                : '(goes to customer credit)'}
            </span>
          </div>
          <div className="money-came-in-actions">
            <button type="button" className="btn" onClick={props.onCancel} disabled={busy}>
              Cancel
            </button>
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
