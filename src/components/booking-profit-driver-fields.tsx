'use client';

/**
 * PDF Feedback #2 — conditional profit driver inputs (Cap1 credit, Points, GDS share…).
 * Shared by Simple New booking and Expand Costs so Expand-only paths can complete profit.
 */

import { Fragment, type ReactNode } from 'react';
import type { ProfitDriverField } from '@/lib/profit-by-how-booked';
import {
  defaultOurCommissionSharePercent,
} from '@/lib/profit-by-how-booked';
import { parsePnrCreatedBy } from '@/lib/draft-profit-drivers';

type R = Record<string, any>;

export function profitDriverFormKey(fieldKey: string): string {
  switch (fieldKey) {
    case 'credits_rewards_earned':
      return 'profit_credits_rewards_earned';
    case 'price_match_credit':
      return 'profit_price_match_credit';
    case 'amex_points_credits_earned':
      return 'profit_amex_points_credits_earned';
    case 'points_used':
      return 'profit_points_used';
    case 'cost_per_point_cents':
      return 'profit_cost_per_point';
    case 'taxes_cash':
      return 'profit_taxes_cash';
    case 'hotel_commission_amount':
      return 'profit_hotel_commission_amount';
    case 'hotel_commission_percent':
      return 'profit_hotel_commission_percent';
    case 'airline_gds_commission':
      return 'profit_airline_gds_commission';
    case 'gross_commission':
      return 'profit_gross_commission';
    case 'our_commission_share_bps':
      return 'profit_our_commission_share';
    case 'cap1_face_credit':
      return 'profit_cap1_face_credit';
    case 'voucher_cost_on_cap1':
      return 'profit_voucher_cost_on_cap1';
    case 'marriott_extra_10':
      return 'profit_marriott_extra_10';
    case 'program_credits':
      return 'profit_program_credits';
    case 'referrer_payout':
      return 'profit_referrer_payout';
    case 'fees_charged':
      return 'additional_charge';
    case 'extras':
      return 'profit_extras';
    default:
      return `profit_${fieldKey}`;
  }
}

type Props = {
  fields: ProfitDriverField[];
  values: R;
  busy?: boolean;
  change: (key: string, value: unknown) => void;
  /** Optional Field wrapper from booking-entry (label + children). */
  renderField?: (opts: { key: string; label: string; children: ReactNode }) => ReactNode;
  /** Points used / cpp → keep Owned value cost line in sync (Simple only). */
  onPointsDriversChange?: (pts: string, cpp: string) => void;
};

export default function BookingProfitDriverFields({
  fields,
  values: v,
  busy = false,
  change,
  renderField,
  onPointsDriversChange,
}: Props) {
  if (!fields.length) return null;

  return (
    <div className="booking-profit-drivers" aria-label="Profit drivers for how booked">
      {fields.map((field) => {
        const formKey = profitDriverFormKey(field.key);
        const shareDefault =
          formKey === 'profit_our_commission_share' &&
          !String(v.profit_our_commission_share || '').trim()
            ? defaultOurCommissionSharePercent(parsePnrCreatedBy(v.pnr_created_by))
            : '';
        const input = (
          <input
            aria-label={field.label}
            type="number"
            step="0.01"
            min="0"
            disabled={busy}
            placeholder={field.hint || (field.required ? 'Required' : 'Optional')}
            value={String(v[formKey] ?? shareDefault ?? '')}
            onChange={(e) => {
              const raw = e.target.value;
              if (formKey === 'profit_hotel_commission_amount') {
                change('profit_hotel_commission_amount', raw);
              } else if (formKey === 'profit_gross_commission') {
                change('profit_gross_commission', raw);
                change('commission_gross', raw);
              } else {
                change(formKey, raw);
              }
              if (
                onPointsDriversChange &&
                (formKey === 'profit_points_used' || formKey === 'profit_cost_per_point')
              ) {
                const pts =
                  formKey === 'profit_points_used' ? raw : String(v.profit_points_used || '');
                const cpp =
                  formKey === 'profit_cost_per_point'
                    ? raw
                    : String(v.profit_cost_per_point || '');
                onPointsDriversChange(pts, cpp);
              }
            }}
          />
        );
        if (renderField) {
          return (
            <Fragment key={field.key}>
              {renderField({ key: field.key, label: field.label, children: input })}
            </Fragment>
          );
        }
        return (
          <label key={field.key} className="booking-pay-field form-field">
            {field.label}
            {input}
          </label>
        );
      })}
    </div>
  );
}
