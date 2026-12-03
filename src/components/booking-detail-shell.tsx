'use client';

/**
 * Constant booking detail chrome for View · Edit Expand · New Expand.
 * Same tab strip + panel frame; modes only change empty vs prefilled / ACL / bookingId.
 * Brand tokens stay Padova — never mock blue.
 */

import type { ReactNode } from 'react';
import {
  BOOKING_DETAIL_TABS,
  bookingDetailTabCount,
  type BookingDetailTabId,
} from '@/lib/booking-detail-tabs';

export type BookingDetailShellProps = {
  activeTab: BookingDetailTabId;
  onTabChange: (tab: BookingDetailTabId) => void;
  counts?: Partial<Record<BookingDetailTabId, number | null | undefined>>;
  /** Plan Money Back — last tab when ACL allows. Never between Referrer and Documents. */
  showMoneyBack?: boolean;
  disabled?: boolean;
  tablistLabel?: string;
  className?: string;
  /** Active tab body only (shell wraps one tabpanel). */
  children: ReactNode;
};

/** Shared Expanded card + tab strip used by saved View and entry Expand. */
export default function BookingDetailShell({
  activeTab,
  onTabChange,
  counts = {},
  showMoneyBack = false,
  disabled = false,
  tablistLabel = 'Booking details',
  className,
  children,
}: BookingDetailShellProps) {
  const tabs = BOOKING_DETAIL_TABS.filter((tab) => {
    if (tab.id === 'money_back') return showMoneyBack;
    return true;
  });
  const activeLabel = tabs.find((t) => t.id === activeTab)?.label || 'Details';

  return (
    <div
      className={
        className
          ? `booking-expanded-card booking-detail-shell ${className}`
          : 'booking-expanded-card booking-detail-shell'
      }
      data-booking-detail-shell="1"
    >
      <div className="booking-detail-tabs" role="tablist" aria-label={tablistLabel}>
        {tabs.map((tab) => {
          const count = bookingDetailTabCount(tab.id, counts);
          const on = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={on}
              className={on ? 'booking-detail-tab is-active' : 'booking-detail-tab'}
              disabled={disabled}
              onClick={() => onTabChange(tab.id)}
            >
              {tab.label}
              {count != null ? <span className="booking-detail-tab-count">{count}</span> : null}
            </button>
          );
        })}
      </div>
      <div
        className="booking-expanded-tab-body"
        role="tabpanel"
        aria-label={activeLabel}
        data-booking-detail-tab={activeTab}
      >
        {children}
      </div>
    </div>
  );
}
