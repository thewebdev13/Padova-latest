'use client';

/**
 * Shared Vouchers and credits tab: Item · Face · Cost to me · From + add.
 * Optional remaining face/basis when saved View has inventory numbers.
 */

import type { ReactNode } from 'react';
import type { BookingPanelMode } from '@/lib/booking-panel-mode';

export type BookingVoucherRow = {
  id: string;
  item: string;
  faceLabel: string;
  costLabel: string;
  fromLabel: string;
  reversed?: boolean;
  assetId?: string | null;
  remainingFaceLabel?: string;
  remainingBasisLabel?: string;
  itemExtra?: ReactNode;
};

export type BookingVouchersPanelProps = {
  mode: BookingPanelMode;
  rows: BookingVoucherRow[];
  busy?: boolean;
  canAdd?: boolean;
  onAdd?: () => void;
  onOpenAsset?: (assetId: string) => void;
  emptyLabel?: string;
  emptySlot?: ReactNode;
  intro?: string;
  showRemaining?: boolean;
  footerSlot?: ReactNode;
};

export default function BookingVouchersPanel({
  mode,
  rows,
  busy = false,
  canAdd = false,
  onAdd,
  onOpenAsset,
  emptyLabel = 'No vouchers or credits linked on this booking yet.',
  emptySlot,
  intro = 'Vouchers or credits used on this booking. Pick one from stock or type a new one.',
  showRemaining = false,
  footerSlot,
}: BookingVouchersPanelProps) {
  return (
    <div className="section-body booking-vouchers-panel" data-booking-panel="vouchers" data-mode={mode}>
      <p className="muted booking-vouchers-intro">{intro}</p>
      {rows.length ? (
        <div className="table-wrap">
          <table className="booking-vouchers-table booking-payments-table">
            <thead>
              <tr>
                <th>Item</th>
                <th className="money">Face value</th>
                <th className="money">Cost to me</th>
                {showRemaining ? (
                  <>
                    <th className="money">Remaining face</th>
                    <th className="money">Remaining basis</th>
                  </>
                ) : null}
                <th>From</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className={row.reversed ? 'is-reversed' : undefined}>
                  <td>
                    {row.assetId && onOpenAsset ? (
                      <button
                        type="button"
                        className="btn small ghost"
                        disabled={busy}
                        onClick={() => onOpenAsset(row.assetId!)}
                      >
                        {row.item}
                      </button>
                    ) : (
                      row.item
                    )}
                    {row.itemExtra}
                  </td>
                  <td className="money">{row.faceLabel}</td>
                  <td className="money">{row.costLabel}</td>
                  {showRemaining ? (
                    <>
                      <td className="money">{row.remainingFaceLabel ?? '—'}</td>
                      <td className="money">{row.remainingBasisLabel ?? '—'}</td>
                    </>
                  ) : null}
                  <td>{row.fromLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : emptySlot ? (
        emptySlot
      ) : (
        <p className="muted booking-expand-empty">{emptyLabel}</p>
      )}
      {canAdd && onAdd ? (
        <button
          type="button"
          className="btn small booking-expand-action"
          disabled={busy}
          onClick={onAdd}
        >
          + Voucher or credit
        </button>
      ) : null}
      {footerSlot}
    </div>
  );
}
