'use client';
import { useState } from 'react';
export default function PnrInput({
  value,
  onChange,
  label = 'Airline confirmation',
}: {
  value: string;
  onChange: (value: string) => void;
  /** Mock Type label (Flight → Airline confirmation). */
  label?: string;
}) {
  const [pending, setPending] = useState('');
  const values = [
    ...new Set(
      value
        .split(/[,\n]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
  const add = (text = pending) => {
    const next = [
      ...new Set([
        ...values,
        ...text
          .split(/[,\n]+/)
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean),
      ]),
    ];
    onChange(next.join(', '));
    setPending('');
  };
  return (
    <div className="form-field">
      <label htmlFor="entry-pnr">{label}</label>
      <div className="pnr-control">
        {values.map((pnr) => (
          <span className="traveler-chip" key={pnr}>
            {pnr}
            <button
              type="button"
              aria-label={`Remove ${label} ${pnr}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onChange(values.filter((v) => v !== pnr).join(', '))}
            >
              ×
            </button>
          </span>
        ))}
        <input
          id="entry-pnr"
          aria-label={label}
          placeholder={values.length ? 'Add another…' : 'Carrier record locator…'}
          value={pending}
          onChange={(e) => {
            if (/[,\n]/.test(e.target.value)) add(e.target.value);
            else setPending(e.target.value);
          }}
          onBlur={() => {
            if (pending.trim()) add();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              add();
            }
          }}
        />
      </div>
      <small className="booking-mock-hint">Airline locator only (not Sabre / GDS).</small>
    </div>
  );
}
