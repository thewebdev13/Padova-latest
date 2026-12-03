'use client';
import TravelCalendar from '@/components/travel-calendar';
import { bookingShortName, calendarBookingSharePath, tripTitle } from '@/lib/travel-presentation';
import { listDisplayText } from '@/lib/list-text';
import { flightRouteChain, isTravelDateSpan } from '@/lib/booking-ux';
import QAReports from '@/components/qa-reports';
import Partnerships from '@/components/partnerships/workspace';
import TravelerSourceReview from '@/components/traveler-source-review';
import SourceAccount from '@/components/source-account';
import {
  bookingMatchesSearch,
  bookingSearchTerms,
  saleMatchesSearch,
} from '@/lib/booking-search';
import { draftKind, draftMatchesSearch } from '@/lib/draft-kind';
import { transactionList, transactionIndicators } from '@/lib/transaction-list';
import { dateLabel, dateTimeLabel } from '@/lib/display-date';
import { auditMatchesSearch } from '@/lib/audit-channel';
import { countLabel } from '@/lib/count-label';
import { travelDatesDisplay } from '@/lib/travel-dates-display';
import {
  paymentAllocationStatus,
  paymentMatchesAllocationFilter,
  paymentMatchesSearch,
  paymentUnallocatedCents,
  paymentUnallocatedColumnLabel,
} from '@/lib/expected-commissions';
import {
  buildApplyHeldCreditDefaults,
  heldCustomerCreditCents,
  pickBookingForHeldCreditApply,
} from '@/lib/customer-wallet';
import { buildPayReferralPaymentDefaults } from '@/lib/referrer-payout-defaults';
import { authorizedPayersEmptyHint } from '@/lib/booking-payers';
import {
  customerTaxesDisplay,
  standingDealNeedsTaxesHint,
  standingDealUnknownAmountHint,
} from '@/lib/booking-customer-taxes';
import {
  buildInvoicePreview,
  canApproveInvoice,
  canMarkInvoiceSent,
  canSendInvoiceEmail,
  canVoidInvoice,
  formatInvoicePaymentReceiptLines,
  formatInvoicePreviewPlainText,
  formatInvoiceWhatsAppOwnerCopy,
  invoiceStatusLabel,
  pickInvoicePaymentReceipt,
  type InvoicePreview,
} from '@/lib/invoice-preview';
import {
  buildCustomerStatementPreview,
  formatCustomerStatementPlainText,
  type CustomerStatementPreview,
} from '@/lib/customer-statement';
import { customerOwesListLabel, partyCustomerOwes } from '@/lib/customer-owes';
import {
  cardFeeCentsByPaymentId,
  customerPaymentsForParty,
} from '@/lib/customer-payments';
import {
  paymentLooksRepeated,
  paymentLooksRepeatedLabel,
  possibleDuplicatePaymentPeers,
} from '@/lib/payment-duplicate-flag';
import { assetSaleEconomics } from '@/lib/asset-sale-economics';
import {
  chargebackStatusLabel,
  customerRefundStatus,
  customerRefundStatusLabel,
  parseChargebackStatus,
} from '@/lib/customer-refund-status';
import {
  refundIsOutstanding,
  refundOutstandingStatusLabel,
} from '@/lib/refund-outstanding-status';
import {
  companyAlsoKnownAsLabel,
  companyMergedBadgeLabel,
  companyMergeHistoryLength,
  companySearchAliases,
} from '@/lib/company-merge';
import {
  assetMatchesCap1ProfileFilter,
  cap1CreditHolderLabel,
  cap1ProfileBalanceLabel,
  listCap1ProfileBalances,
  toggleCap1ProfileFilter,
} from '@/lib/credit-ledger';
import { buildAddReferrerDefaults } from '@/lib/add-referrer-defaults';
import {
  editPartyContactDefaults,
  personContactSubtitle,
} from '@/lib/edit-party-contact';
import { pointsBatchListLabel, pointsBatchSummary } from '@/lib/points-batch';
import { formatReferralRateLabel, partyReferralRateBps } from '@/lib/referrer-defaults';
import { formatStandingDealLabel, partyStandingDeals } from '@/lib/standing-deals';
import {
  buildProfitByMonth,
  buildYearEndExportPack,
  rowsToCsv,
  yearEndFileNames,
} from '@/lib/year-end-export';
import { bookingTicketingDeadline, heldDeadlineUrgency } from '@/lib/held-pnr';
import {
  buildSidebarNavModel,
  sidebarCapsFromActor,
  sidebarPageIsActive,
  sidebarPageLabel,
} from '@/lib/sidebar-nav';
import { reservationStatusLabel } from '@/lib/booking-status';
import {
  SUPPLIER_REFUND_DENIED_FORM,
  supplierRefundStatus,
  supplierRefundStatusLabel,
} from '@/lib/supplier-refund-status';
import {
  bookingDocumentKindLabel,
  bookingItineraryDrafts,
  bookingStoredFiles,
  hiddenBookingDocuments,
  visibleBookingDocuments,
} from '@/lib/booking-documents';
import BookingDocumentsPanel from '@/components/booking-documents-panel';
import MessagesPanel from '@/components/messages-panel';
import {
  buildInternalNote,
  isInternalCommunicationNote,
  taskFromMessage,
} from '@/lib/communication-place';
import {
  bookingProfitListLabels,
  bookingProfitPair,
  buildPlanTodoList,
  buildPlanTodoOpenList,
  filterPlanTodoList,
  planTodoCategoryCounts,
  planTodoDefaultTab,
  planTodoMatchesSearch,
  planTodoRecordUrl,
  PLAN_TODO_CATEGORIES,
  PLAN_TODO_CATEGORY_LABELS,
  teamTaskMatchesSearch,
  type PlanTodoCategory,
  type PlanTodoTab,
} from '@/lib/dashboard-todo';
import {
  buildDashboardAnalytics,
  type DashboardRangePreset,
} from '@/lib/dashboard-analytics';
import {
  DashboardAnalyticsPanel,
  DashboardDateFilter,
} from '@/components/dashboard-analytics';
import { incompleteProfitReason, supplierCostIncomplete } from '@/lib/financial-display';
import { Fragment, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import CommandForm from '@/components/command-form';
import BookingEntry from '@/components/booking-entry';
import MoneyCameIn from '@/components/money-came-in';
import MatchQueue from '@/components/match-queue';
import {
  readMoneyCameInMode,
  readMoneyCameInSeed,
  withMoneyCameInMode,
  type MoneyCameInSeed,
} from '@/lib/money-came-in';
import {
  MATCH_PAGE_COPY,
  buildMatchQueue,
  matchReviewSeed,
  matchSourceIdsAlreadyPosted,
  syntheticMatchSources,
  type MatchReviewSeed,
  type MatchRow,
} from '@/lib/match-queue';
import {
  UNRESOLVED_PAGE_COPY,
  UNRESOLVED_SECTION_LABELS,
  buildUnresolvedRegister,
  type UnresolvedRow,
  type UnresolvedSectionId,
} from '@/lib/unresolved-register';
import {
  UNLINKED_GAP_LABEL,
  findSourceForGap,
  linkCandidateMatchSource,
  linkCandidatesFromMatchSources,
  oneBookingLinkOnly,
  type LinkCandidate,
} from '@/lib/sale-unlinked';
import {
  BOOKING_DETAIL_TABS,
  bookingDetailTabCount,
  type BookingDetailTabId,
} from '@/lib/booking-detail-tabs';
import HistoricalDraftDetails from '@/components/historical-draft-details';
import HistoricalRecordEditor from '@/components/historical-record-editor';
import { historicalRecordPresentation } from '@/lib/historical-record-presentation';
import HistoricalSourceDetails from '@/components/historical-source-details';
import { csvCell } from '@/lib/csv';
import { travelsBetween, upcomingBookings, nextTravelDate } from '@/lib/travel-schedule';
import { assetUnit, formatQuantity, refundQuantityUnit } from '@/lib/asset-units';
import { cancelFormMoneyDefaults } from '@/lib/refund-card-fee';
import {
  compareRefundFollowUpDue,
  refundFollowUpDueOn,
  refundFollowUpUrgency,
  refundFollowUpUrgencyLabel,
  refundMatchesSearch,
} from '@/lib/refund-follow-up-due';
import { latestCreditRequests, sourceConfirmationLabel } from '@/lib/v1-entry';
import AuthScreen from '@/components/auth-screen';
import { FormAlert } from '@/components/form-feedback';
import CommissionsPage from '@/components/commissions-page';
import OperationalViews from '@/components/operational-views';
import {
  attentionMoneyCount,
  filterAttentionByScope,
  type AttentionScope,
} from '@/lib/attention-scope';
import { followupRowMatchesSearch } from '@/lib/operational-views';
import {
  bookingRecoveryContinueDefaults,
  clearBookingRecovery,
  clearBookingRecoverySnooze,
  localBookingRecoveryOffer,
  type LocalBookingRecoveryOffer,
  readBookingRecovery,
  shouldAutoOpenBookingRecovery,
} from '@/lib/booking-recovery';
import {
  extractTextFromEml,
  INTAKE_BATCH_SIZE,
  INTAKE_EMAIL_MAILBOXES,
  INTAKE_MAX_ENTRIES,
  looksLikeEml,
  parseEmlEnvelope,
  splitIntakeEntries,
} from '@/lib/booking-intake-split';
import {
  formatIntakeProvenanceLine,
  intakeChannelBadge,
  intakeChannelFilterKey,
  intakeSourceTableTag,
} from '@/lib/intake-channel-label';
import { formatIntakeMissingSummary } from '@/lib/intake-confidence';
import {
  applyIntakeFieldOverrides,
  buildIntakeMappingPreview,
  INTAKE_REQUIRED_ROWS,
  INTAKE_SAMPLE_PASTE,
  UNREAD_FILE_MESSAGE,
  intakePreviewMark,
  intakePreviewMarkLabel,
  type IntakeFieldOverrides,
  type IntakeMappingPreview,
} from '@/lib/intake-preview';
import {
  bookingCommissionsEmptyMessage,
  hasExpectedCommissionOnBooking,
} from '@/lib/commission-line-label';
import { commissionOutstandingCents } from '@/lib/expected-commissions';
import {
  buildMoneyBackLines,
  moneyBackAmountBasisLabel,
  moneyBackFormLabel,
  moneyBackIsAdmCorrection,
  moneyBackStatusLabel,
} from '@/lib/money-back';
import { buildConfirmCommissionDefaults } from '@/lib/confirm-commission';
import {
  isTravelerLockedVoucher,
  voucherLockDisplayLabel,
} from '@/lib/voucher-traveler-lock';
import { isVoucherAsset } from '@/lib/voucher-ledger';
import { fundingCostKindLabel, fundingVoucherNote } from '@/lib/funding-cost-label';
import {
  BOOKING_COST_QUICK_ADDS,
  BOOKING_COST_CANCEL_DISPOSITIONS,
  bookingCostHasDetailLines,
  bookingCostSimpleSummaryCents,
} from '@/lib/booking-cost-quick-adds';
import {
  bookingTravelerAddReviseDefaults,
  bookingTravelerPasteMatch,
  bookingTravelerTags,
} from '@/lib/booking-travelers-tab';
import {
  bookingVoucherCreditAddDefaults,
  bookingVoucherCreditCount,
  bookingVoucherCreditRows,
} from '@/lib/booking-vouchers-tab';
import {
  bookingExtraAddDefaults,
  bookingExtraTabCount,
  bookingExtraTabRows,
} from '@/lib/booking-extras-tab';
import { bookingHistoryRows } from '@/lib/booking-documents-tab';
import { bookingMoneySumItems } from '@/lib/booking-money-sum';
import { bookingFactsStripItems } from '@/lib/booking-facts-strip';
import { bookingHowBookedCostFacts } from '@/lib/booking-how-booked-facts';
import {
  bookingReferrerStatusLabel,
  bookingReferrerTabRows,
} from '@/lib/booking-referrer-tab';
import { buildBookingReviseEntryDefaults } from '@/lib/booking-revise-entry';
import { bookingPaymentsFooter } from '@/lib/booking-payments-footer';
import {
  bookingPaymentInlineDefaultAmount,
  bookingPaymentTabRows,
} from '@/lib/booking-payments-tab';
import { PAYMENT_METHODS } from '@/lib/entry-options';
import {
  fundingCostLineSettlement,
  fundingSettlementBadgeTone,
  fundingSettlementSummary,
  fundingSellerPayPaymentDefaults,
  fundingSellerPayDetailItems,
} from '@/lib/funding-settlement';
import { fundingCostNumberRows } from '@/lib/funding-cost-numbers';
import { fundingCostCardTitle, fundingCostFactItems } from '@/lib/funding-cost-facts';
import {
  tripSharedChargeSummary,
  type TripSharedCharge,
} from '@/lib/trip-shared-charges';
import { parseExpiryRuleFromRestrictions } from '@/lib/expiry-rules';
import {
  parsePointsBatchSourceFromRestrictions,
  pointsBatchSourceLabel,
} from '@/lib/points-batch-source';
import { pointsOwningAccountLabel } from '@/lib/points-owning-account';
import {
  assetMatchesSearch,
  expectedEventBookingSharePath,
  expectedEventMatchesSearch,
  filterCreditsAndPointsAssets,
} from '@/lib/credits-points';
import {
  listTradesToComplete,
  parseTradeStatus,
  parseTradeToComplete,
  tradeStatusLabel,
  tradeToCompleteMatchesSearch,
} from '@/lib/trade-desk';
import {
  buildExpireAssetDefaults,
  canExpireAsset,
  expireAssetLossLabel,
} from '@/lib/expire-asset';
import { assetSourceBookingLabel } from '@/lib/asset-chain';
import {
  bookingListBookedOn,
  bookingListColumnCount,
  bookingListExpandFacts,
  bookingListHowBooked,
  bookingListBookingSubline,
  BOOKING_LIST_SORT_OPTIONS,
  bookingListActiveCount,
  bookingListCancelledCount,
  bookingListCompletedCount,
  bookingListHeldCount,
  bookingListHowBookedOptions,
  bookingListIsCancelled,
  BOOKING_PRIMARY_FILTERS,
  bookingListNeedsReviewCount,
  bookingListOwedCount,
  bookingListOwedTotal,
  bookingListOwedTotalLabel,
  bookingListPrimaryFollowUp,
  bookingListPnr,
  bookingListRefundPendingCount,
  bookingListSellerUnpaidCount,
  bookingListYearOptions,
  bookingMatchesHowBookedFilter,
  bookingMatchesPrimaryFilter,
  bookingMatchesYearFilter,
  compareBookingsForList,
  draftListBookingSummary,
  draftListCostCents,
  draftListPaidCents,
  draftListSaleCents,
  draftListSourceChip,
  draftListStatusLabel,
  toggleBookingActiveFilter,
  toggleBookingCancelledFilter,
  toggleBookingCompletedFilter,
  toggleBookingHeldFilter,
  toggleBookingRefundPendingFilter,
  toggleExpandedBookingId,
  type BookingListSort,
  type BookingPrimaryFilter,
} from '@/lib/booking-list';
import {
  listPageForRecordId,
  readWorkspaceInvoiceId,
  readWorkspaceLocation,
  readWorkspaceRecord,
  WORKSPACE_HOME_PAGE,
  workspaceInvoiceUrl,
  workspacePageForRecord,
  workspaceRecordUrl,
  workspaceUrl,
} from '@/lib/workspace-routes';
import ListPager, { DEFAULT_LIST_PAGE_SIZE, pageSlice } from '@/components/list-pager';
import {
  FilterPills,
  ListBootLoading,
  ListEmpty,
  ListEnter,
  ListSearch,
} from '@/components/list-chrome';
import {
  directoryEmptyMessage,
  directoryFilterLabel,
  directoryFilterOptions,
  directoryPageSubtitle,
  directoryPageTitle,
  directoryRoleLabels,
  filterDirectoryParties,
  isDirectoryPage,
  type DirectoryPage,
} from '@/lib/directory-list';
import { useConfirmDialog } from '@/components/confirm-dialog';
import UserAdministration, {
  PasswordChange,
  PersonalRecoveryCodes,
} from '@/components/user-administration';
import { hasPermission, commandPermission, Permission } from '@/lib/permissions';
import { eligibleParty } from '@/lib/directory-eligibility';
import {
  LayoutDashboard,
  Plane,
  Users,
  Building2,
  Wallet,
  CreditCard,
  Ticket,
  CalendarDays,
  ClipboardList,
  ChartNoAxesCombined,
  History,
  Settings,
  Search,
  Bell,
  Plus,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  AlertCircle,
  Clock,
  Hotel,
  Car,
  MoreVertical,
  Menu,
  X,
  LogOut,
  Copy,
  FileText,
  Download,
  Upload,
  ShieldCheck,
  Landmark,
  Handshake,
  Store,
  UserCog,
  Coins,
  Mail,
  MessageCircle,
  Trash2,
} from 'lucide-react';
type R = Record<string, any>;
function draftProductIcon(product: unknown) {
  const p = String(product || '').toLowerCase();
  if (p.includes('hotel')) return Hotel;
  if (p.includes('car')) return Car;
  if (p.includes('flight')) return Plane;
  if (p.includes('voucher')) return Ticket;
  return FileText;
}
function draftChannelIcon(draft: R) {
  if (draft.kind === 'voucher_sale') return Ticket;
  if (draft.kind === 'historical_booking') return History;
  const source = String(draft.intake_source || '').toLowerCase();
  if (source.includes('email') || source.includes('gmail')) return Mail;
  if (source.includes('whatsapp')) return MessageCircle;
  if (source.includes('file') || source.includes('upload') || source.includes('staff'))
    return Upload;
  return FileText;
}
const refundValue = (refund: R, value: any) =>
  formatQuantity(Number(value), refund.unit ?? 'money');
const money = (v: any) =>
  v === null
    ? 'Unknown'
    : v === undefined || !Number.isFinite(Number(v))
      ? 'Restricted'
      : new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          maximumFractionDigits: 2,
        }).format(Number(v ?? 0) / 100);
const pretty = (v: string) => v.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const initials = (s: string) =>
  s
    .split(' ')
    .slice(0, 2)
    .map((v) => v[0])
    .join('');
const isPoints = (a: R) => assetUnit(a) === 'points';
const assetQuantity = (a: R, value: any) => formatQuantity(value, assetUnit(a));
const Icon = ({ name, size = 16 }: { name?: string; size?: number }) =>
  name === 'Hotel' ? (
    <Hotel size={size} />
  ) : name === 'Car' || name === 'Limo' ? (
    <Car size={size} />
  ) : (
    <Plane size={size} />
  );
function Badge({
  children,
  tone = '',
  title,
}: {
  children: React.ReactNode;
  tone?: string;
  title?: string;
}) {
  return (
    <span className={`badge ${tone}`} title={title}>
      {children}
    </span>
  );
}
function Card({
  title,
  count,
  action,
  children,
  className,
}: {
  /** Omit for mock Expanded tab panels (tab label is the only section title). */
  title?: string;
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const showHeader = Boolean(title) || count !== undefined || action != null;
  return (
    <section className={className ? `card ${className}` : 'card'}>
      {showHeader ? (
        <div className="card-header">
          <div className="title">
            {title ? <h2>{title}</h2> : null}
            {count !== undefined && <span className="count">{count}</span>}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}
function Empty({ children = 'No records to show.' }: { children?: React.ReactNode }) {
  return <div className="empty">{children}</div>;
}
function Metric({
  label,
  value,
  foot,
  icon: IconComponent,
}: {
  label: string;
  value: string;
  foot: string;
  icon: any;
}) {
  return (
    <div className="metric">
      <div className="metric-label">
        {label}
        <span className="metric-icon">
          <IconComponent size={15} />
        </span>
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-foot">
        <span className="dot" />
        {foot}
      </div>
    </div>
  );
}
const nav = [
  ['Dashboard', LayoutDashboard],
  ['Bookings', Plane],
  ['New booking', Plus],
  ['People & Families', Users],
  ['Companies', Building2],
  ['Suppliers', Landmark],
  ['Sources & Brokers', Store],
  ['Partnerships', Handshake],
  ['Payments', Wallet],
  ['Credits & points', Ticket],
  ['Trade desk', ArrowLeftRight],
  ['Travel Assets', Ticket],
  ['Expected commissions', Coins],
  ['Refunds', ArrowDownLeft],
  ['Calendar', CalendarDays],
  ['To-do', ClipboardList],
  ['Unresolved', ClipboardList],
  ['Tasks', ClipboardList],
  ['Accounting', ChartNoAxesCombined],
  ['Users & Permissions', UserCog],
  ['Activity', History],
  ['Settings', Settings],
] as const;
const navIconByPage = Object.fromEntries(nav) as Record<
  (typeof nav)[number][0],
  (typeof nav)[number][1]
>;

export default function Workspace({ synthetic = false }: { synthetic?: boolean }) {
  const { confirm: askConfirm, dialog: confirmDialog } = useConfirmDialog();
  const [authReset, setAuthReset] = useState(() =>
    typeof window === 'undefined' ? false : readWorkspaceLocation().reset,
  );
  const [s, setS] = useState<R | null>(null),
    [page, setPage] = useState(() =>
      typeof window === 'undefined'
        ? WORKSPACE_HOME_PAGE
        : (readWorkspaceLocation().page ?? WORKSPACE_HOME_PAGE),
    ),
    [selected, setSelected] = useState<R | null>(null),
    [detail, setDetail] = useState<R | null>(null),
    [modal, setModal] = useState<R | null>(null),
    [bookingEntry, setBookingEntry] = useState<R | null>(null),
    [bookingRevise, setBookingRevise] = useState<R | null>(null),
    [bookingDetailTab, setBookingDetailTab] = useState<BookingDetailTabId>('payments'),
    [personDetailTab, setPersonDetailTab] = useState<'bookings' | 'payments' | 'more'>(
      'bookings',
    ),
    [bookingTravelerPaste, setBookingTravelerPaste] = useState(''),
    [bookingPayDraft, setBookingPayDraft] = useState({
      amount: '',
      method: 'Zelle',
      reference: '',
      date: '',
    }),
    [invoicePreview, setInvoicePreview] = useState<{
      customer_id: string;
      preview: InvoicePreview;
    } | null>(null),
    [statementPreview, setStatementPreview] = useState<CustomerStatementPreview | null>(null),
    [invoiceBusy, setInvoiceBusy] = useState(false),
    [query, setQuery] = useState(''),
    [historicalQuery, setHistoricalQuery] = useState(''),
    [directoryQuery, setDirectoryQuery] = useState(''),
    [directoryPage, setDirectoryPage] = useState(1),
    [directoryType, setDirectoryType] = useState('All'),
    [directorySort, setDirectorySort] = useState('name'),
    [bookingStatus, setBookingStatus] = useState('All'),
    [bookingPrimaryFilter, setBookingPrimaryFilter] = useState<BookingPrimaryFilter>('All'),
    [bookingHowBooked, setBookingHowBooked] = useState('All'),
    [bookingYear, setBookingYear] = useState('All'),
    [bookingQuery, setBookingQuery] = useState(''),
    [bookingSort, setBookingSort] = useState<BookingListSort>('booked_desc'),
    [expandedBookingId, setExpandedBookingId] = useState<string | null>(null),
    [focusPaymentId, setFocusPaymentId] = useState<string | null>(null),
    [focusRefundId, setFocusRefundId] = useState<string | null>(null),
    [focusInvoiceId, setFocusInvoiceId] = useState<string | null>(null),
    [historicalStatus, setHistoricalStatus] = useState('Prepared booking'),
    [filter, setFilter] = useState('All'),
    [cap1ProfileFilter, setCap1ProfileFilter] = useState('All'),
    [assetQuery, setAssetQuery] = useState(''),
    [paymentQuery, setPaymentQuery] = useState(''),
    /** Payments page: Receipts (allocate) vs ledger activity — tabs avoid stacked scroll. */
    [paymentsListTab, setPaymentsListTab] = useState<'receipts' | 'activity'>('receipts'),
    [moneyCameInMode, setMoneyCameInMode] = useState(() =>
      typeof window === 'undefined' ? false : readMoneyCameInMode(),
    ),
    [moneyCameInSeed, setMoneyCameInSeed] = useState<MoneyCameInSeed | null>(() =>
      typeof window === 'undefined' ? null : (() => {
        const seed = readMoneyCameInSeed();
        return seed.booking_id || seed.party_id ? seed : null;
      })(),
    ),
    [matchDismissed, setMatchDismissed] = useState<string[]>([]),
    [matchHeld, setMatchHeld] = useState<string[]>([]),
    [matchPosted, setMatchPosted] = useState<string[]>([]),
    [bookingMatchSeed, setBookingMatchSeed] = useState<MatchReviewSeed | null>(null),
    [matchSourceFilter, setMatchSourceFilter] = useState<string[] | null>(null),
    [linkAllocateSeed, setLinkAllocateSeed] = useState<{
      payment_id: string;
      booking_id: string;
      amount_cents: number;
      source_id: string;
      date: string;
    } | null>(null),
    [saleUnlinkedReview, setSaleUnlinkedReview] = useState<string[]>([]),
    [unresolvedSection, setUnresolvedSection] = useState<'default' | UnresolvedSectionId>('default'),
    [refundQuery, setRefundQuery] = useState(''),
    [activityQuery, setActivityQuery] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [toast, setToast] = useState(''),
    [recoveryOffer, setRecoveryOffer] = useState<LocalBookingRecoveryOffer | null>(null),
    [mobile, setMobile] = useState(false),
    [unauth, setUnauth] = useState(false),
    [horizon, setHorizon] = useState(7),
    [travelTab, setTravelTab] = useState<'today' | 'upcoming'>('today'),
    [dashboardTravelQuery, setDashboardTravelQuery] = useState(''),
    [dashboardRangePreset, setDashboardRangePreset] = useState<DashboardRangePreset>('all'),
    [dashboardCustomStart, setDashboardCustomStart] = useState(''),
    [dashboardCustomEnd, setDashboardCustomEnd] = useState(''),
    [month, setMonth] = useState(new Date().toISOString().slice(0, 7)),
    [followupSelected, setFollowupSelected] = useState('Needs Attention'),
    /** null = Feedback #7 auto-pick highest-priority non-empty tab on land. */
    [todoCategory, setTodoCategory] = useState<PlanTodoTab | null>(null),
    [todoQuery, setTodoQuery] = useState(''),
    [todoPage, setTodoPage] = useState(1),
    /** null = follow role default (Super Admin open; Admin collapsed). */
    [sidebarMoreOpen, setSidebarMoreOpen] = useState<boolean | null>(null),
    [taskQuery, setTaskQuery] = useState(''),
    [attentionQuery, setAttentionQuery] = useState(''),
    /** Plan QA #8: default money-critical; soft practice noise under All. */
    [attentionScope, setAttentionScope] = useState<AttentionScope>('money'),
    [tradeQuery, setTradeQuery] = useState(''),
    [bookingPage, setBookingPage] = useState(1),
    [tablePage, setTablePage] = useState(1),
    [activityPage, setActivityPage] = useState(1),
    [expectedPage, setExpectedPage] = useState(1),
    [expectedQuery, setExpectedQuery] = useState(''),
    [calendarMonth, setCalendarMonth] = useState(new Date().toISOString().slice(0, 7)),
    [day, setDay] = useState(''),
    [intakeOpen, setIntakeOpen] = useState(false),
    [intakeText, setIntakeText] = useState(''),
    [intakeFile, setIntakeFile] = useState<File | null>(null),
    [intakePreview, setIntakePreview] = useState<IntakeMappingPreview | null>(null),
    [intakeOverrides, setIntakeOverrides] = useState<IntakeFieldOverrides>({}),
    [intakeRemapRow, setIntakeRemapRow] = useState<string | null>(null),
    [intakeStatus, setIntakeStatus] = useState(''),
    [intakeBusy, setIntakeBusy] = useState(false),
    intakeAbortRef = useRef<AbortController | null>(null),
    [intakeDrag, setIntakeDrag] = useState(false),
    [intakeProgress, setIntakeProgress] = useState<{
      processed: number;
      total: number;
      remaining: number;
    } | null>(null),
    [intakeAsEmail, setIntakeAsEmail] = useState(false),
    [intakeAsWhatsApp, setIntakeAsWhatsApp] = useState(false),
    [intakeMailbox, setIntakeMailbox] = useState<(typeof INTAKE_EMAIL_MAILBOXES)[number]>(
      INTAKE_EMAIL_MAILBOXES[0],
    ),
    [intakeEmailSubject, setIntakeEmailSubject] = useState(''),
    [intakeEmailFrom, setIntakeEmailFrom] = useState(''),
    [intakeWaChat, setIntakeWaChat] = useState(''),
    [intakeWaFrom, setIntakeWaFrom] = useState(''),
    [intakeChannelStatus, setIntakeChannelStatus] = useState<{
      email?: string;
      whatsapp?: string;
    } | null>(null),
    [draftChannelFilter, setDraftChannelFilter] = useState('All'),
    [draftQuery, setDraftQuery] = useState(''),
    [draftPage, setDraftPage] = useState(1);
  const resetIntakeChannels = (clearText = false) => {
    setIntakeFile(null);
    setIntakePreview(null);
    setIntakeOverrides({});
    setIntakeRemapRow(null);
    setIntakeDrag(false);
    setIntakeProgress(null);
    setIntakeStatus('');
    setIntakeAsEmail(false);
    setIntakeAsWhatsApp(false);
    setIntakeEmailSubject('');
    setIntakeEmailFrom('');
    setIntakeWaChat('');
    setIntakeWaFrom('');
    if (clearText) setIntakeText('');
  };
  const closeIntake = () => {
    // Plan v1: Escape/Cancel must always abort — never trap the user during file read.
    try {
      intakeAbortRef.current?.abort();
    } catch {
      /* ignore */
    }
    intakeAbortRef.current = null;
    setIntakeBusy(false);
    setIntakeProgress(null);
    setIntakeOpen(false);
    // Keep pasted text on cancel; clear channel toggles / file so reopen is clean.
    resetIntakeChannels(false);
  };
  useEffect(() => {
    if (!intakeOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      closeIntake();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [intakeOpen]);
  // Draft card ⋮ menus: close on outside click / Escape (do not leave open).
  useEffect(() => {
    const closeDraftMenus = () => {
      document.querySelectorAll('details.intake-draft-menu[open]').forEach((el) => {
        (el as HTMLDetailsElement).open = false;
      });
    };
    const onPointer = (e: PointerEvent) => {
      const open = document.querySelector('details.intake-draft-menu[open]');
      if (!open) return;
      const target = e.target as Node | null;
      if (target && open.contains(target)) return;
      closeDraftMenus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (!document.querySelector('details.intake-draft-menu[open]')) return;
      e.preventDefault();
      closeDraftMenus();
    };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, []);
  // Keep unread preview from binary extract until staff pastes real text.
  useEffect(() => {
    if (!intakeOpen) return;
    if (intakeText.trim() && intakePreview?.unread) {
      setIntakePreview(
        buildIntakeMappingPreview(intakeText, {
          parties: s?.parties ?? [],
          overrides: intakeOverrides,
        }),
      );
    }
  }, [intakeOpen, intakeText, intakePreview?.unread, intakeOverrides, s?.parties]);
  const liveIntakePreview = useMemo(() => {
    if (!intakeOpen) return null;
    if (intakePreview?.unread && !intakeText.trim()) return intakePreview;
    return buildIntakeMappingPreview(intakeText, {
      parties: s?.parties ?? [],
      overrides: intakeOverrides,
    });
  }, [intakeOpen, intakeText, intakeOverrides, intakePreview, s?.parties]);
  const chooseIntakeFile = async (file: File | null) => {
    setIntakeFile(file);
    setIntakeOverrides({});
    setIntakeStatus('');
    if (!file) {
      setIntakePreview(null);
      return;
    }
    const binary =
      !/\.(txt|csv|md|eml|json)$/i.test(file.name) && !/^text\//i.test(file.type || '');
    if (binary) {
      // Clear prior paste so a failed read cannot show a stale mapped preview.
      setIntakeText('');
      setIntakePreview(null);
      setIntakeBusy(true);
      const abort = new AbortController();
      intakeAbortRef.current = abort;
      const previewOnce = async () => {
        const data = new FormData();
        data.append('preview_only', '1');
        data.append('source', 'staff_upload');
        data.append('file', file);
        data.append('filename', file.name);
        const response = await fetch('/api/booking-intake', {
          method: 'POST',
          body: data,
          signal: abort.signal,
        });
        const raw = await response.text();
        let result: Record<string, any> = {};
        try {
          result = raw ? JSON.parse(raw) : {};
        } catch {
          throw new Error(
            response.ok
              ? UNREAD_FILE_MESSAGE
              : `Intake preview failed (${response.status}). Retry after the page finishes loading.`,
          );
        }
        if (!response.ok) throw new Error(result.error || UNREAD_FILE_MESSAGE);
        return result;
      };
      try {
        let result = await previewOnce();
        // Same file often works after refresh — auto-retry once while PDF libs warm up.
        if (result.unread && /\.pdf$/i.test(file.name)) {
          await new Promise((r) => setTimeout(r, 500));
          result = await previewOnce();
        }
        if (result.unread) {
          setIntakeText('');
          setIntakePreview(
            buildIntakeMappingPreview('', {
              unread: true,
              unreadMessage: result.unread_message || UNREAD_FILE_MESSAGE,
            }),
          );
        } else {
          const extracted = String(result.text || '');
          setIntakeText(extracted);
          setIntakePreview(
            result.mapping ||
              buildIntakeMappingPreview(extracted, { parties: s?.parties ?? [] }),
          );
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          setIntakeStatus('Cancelled.');
        } else {
          // One more attempt after a compile/network blip (matches “works after refresh”).
          try {
            await new Promise((r) => setTimeout(r, 600));
            const result = await previewOnce();
            if (result.unread) throw new Error(result.unread_message || UNREAD_FILE_MESSAGE);
            const extracted = String(result.text || '');
            setIntakeText(extracted);
            setIntakePreview(
              result.mapping ||
                buildIntakeMappingPreview(extracted, { parties: s?.parties ?? [] }),
            );
          } catch (retryErr) {
            if ((retryErr as Error)?.name === 'AbortError') {
              setIntakeStatus('Cancelled.');
            } else {
              setIntakeText('');
              setIntakeStatus(
                retryErr instanceof Error ? retryErr.message : UNREAD_FILE_MESSAGE,
              );
              setIntakePreview(
                buildIntakeMappingPreview('', {
                  unread: true,
                  unreadMessage: UNREAD_FILE_MESSAGE,
                }),
              );
            }
          }
        }
      } finally {
        if (intakeAbortRef.current === abort) intakeAbortRef.current = null;
        setIntakeBusy(false);
      }
      return;
    }
    try {
      const raw = await file.text();
      if (/\.eml$/i.test(file.name) || file.type === 'message/rfc822') {
        const envelope = parseEmlEnvelope(raw);
        const body = extractTextFromEml(raw);
        setIntakeAsEmail(true);
        setIntakeAsWhatsApp(false);
        if (envelope.mailbox) setIntakeMailbox(envelope.mailbox);
        if (envelope.from_address) setIntakeEmailFrom(envelope.from_address);
        if (envelope.subject) setIntakeEmailSubject(envelope.subject);
        setIntakeText(body.trim() || raw);
      } else {
        setIntakeText(raw);
      }
    } catch {
      setIntakeStatus('Could not read that file. Paste the text instead.');
    }
  };
  const stateRevision = useRef('');
  const snapshotRef = useRef<R | null>(null);
  const refreshInFlight = useRef<Promise<void> | null>(null);
  const lastFullRefresh = useRef(0);
  const [historicalPreparation, setHistoricalPreparation] = useState<R | null>(null);
  const [historicalOffset, setHistoricalOffset] = useState(0);
  const loadState = useCallback(async () => {
    const attempt = async () => {
      const r = await fetch('/api/state', {
        cache: 'no-store',
        // Prefer a clear retry over an endless “Opening…” spinner when hosted state is slow.
        signal: AbortSignal.timeout(55000),
      });
      if (r.status === 401) {
        setS(null);
        setSelected(null);
        setDetail(null);
        setModal(null);
        setQuery('');
        setPage(WORKSPACE_HOME_PAGE);
        setUnauth(true);
        // Keep booking/person deep link in the URL so it opens after login.
        return null;
      }
      const data = await r.json().catch(() => {
        throw new Error('Padova could not load. Please retry shortly.');
      });
      if (!r.ok) throw new Error(data.error || 'Unable to load record');
      return data;
    };
    let data;
    try {
      data = await attempt();
    } catch (first) {
      const timedOut =
        first instanceof Error &&
        (first.name === 'TimeoutError' || /timed out|aborted/i.test(first.message));
      // One quiet retry covers transient local-DB lock races after HMR / second server.
      await new Promise((resolve) => setTimeout(resolve, 400));
      try {
        data = await attempt();
      } catch {
        throw timedOut
          ? new Error('Padova is taking too long to open. Please retry shortly.')
          : first;
      }
    }
    if (!data) return;
    const { hydrateWorkspaceSnapshot } = await import('@/lib/snapshot-wire');
    const hydrated = hydrateWorkspaceSnapshot(data);
    stateRevision.current = hydrated.revision;
    lastFullRefresh.current = Date.now();
    setS(hydrated);
    setUnauth(false);
    setError('');
  }, []);
  const refresh = useCallback(async () => {
    // A command must get a read started AFTER its commit, even if a poll was running.
    const pending = (refreshInFlight.current ?? Promise.resolve()).catch(() => {}).then(loadState);
    refreshInFlight.current = pending;
    try {
      await pending;
    } finally {
      if (refreshInFlight.current === pending) refreshInFlight.current = null;
    }
  }, [loadState]);
  useEffect(() => {
    setHistoricalOffset(0);
  }, [historicalQuery, historicalStatus]);
  useEffect(() => {
    if (page !== 'Attention' || s?.actor?.role !== 'OWNER') {
      setHistoricalPreparation(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          historical: '1',
          search: historicalQuery,
          status: historicalStatus,
          offset: String(historicalOffset),
        });
        const response = await fetch(`/api/state?${params}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Unable to load historical preparations');
        setHistoricalPreparation(await response.json());
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [page, s?.actor?.id, s?.actor?.role, historicalQuery, historicalStatus, historicalOffset]);
  const initialBusinessMonth = useRef(false);
  useEffect(() => {
    snapshotRef.current = s;
  }, [s]);
  const selectedRef = useRef<R | null>(null);
  const bookingReviseRef = useRef<R | null>(null);
  const editorSeededRef = useRef('');
  selectedRef.current = selected;
  bookingReviseRef.current = bookingRevise;
  const refreshRecoveryOffer = useCallback(() => {
    const actorId = s?.actor?.id;
    if (!actorId) {
      setRecoveryOffer(null);
      return;
    }
    const draft = readBookingRecovery(actorId);
    // Plan Do-now: never auto-popup unfinished booking. Server drafts → Drafts list only.
    if (draft?.values?.draft_id) {
      clearBookingRecovery(actorId);
      setRecoveryOffer(null);
      return;
    }
    // Keep dead-path guard so shouldAutoOpen cannot regress into a popup.
    if (shouldAutoOpenBookingRecovery(actorId, draft)) return;
    setRecoveryOffer(localBookingRecoveryOffer(actorId, draft));
  }, [s?.actor?.id]);
  useEffect(() => {
    refreshRecoveryOffer();
  }, [refreshRecoveryOffer]);
  useEffect(() => {
    if (page !== 'New booking') return;
    setBookingEntry((prev) =>
      prev ?? { kind: 'booking', defaults: {}, key: crypto.randomUUID() },
    );
  }, [page]);
  useEffect(() => {
    if (s?.today && !initialBusinessMonth.current) {
      const businessMonth = s.today.slice(0, 7);
      setMonth(businessMonth);
      setCalendarMonth(businessMonth);
      initialBusinessMonth.current = true;
    }
  }, [s?.today]);
  useEffect(() => {
    refresh().catch((e) => setError(e.message));
  }, [refresh]);
  useEffect(() => {
    document.title = 'Padova · Travel Operations';
  }, []);
  useEffect(() => {
    // Do not poll revision while signed out — avoids /api/state 401 console noise and
    // competing requests during login.
    if (unauth || !s) return;
    let checking = false;
    const check = async () => {
      if (document.visibilityState !== 'visible' || checking || refreshInFlight.current) return;
      checking = true;
      try {
        const response = await fetch('/api/state?revision=1', { cache: 'no-store' });
        if (response.status === 401) {
          // Session gone — show sign-in; do not kick another full /api/state storm.
          setS(null);
          setUnauth(true);
          return;
        }
        if (!response.ok) return;
        const { revision } = await response.json();
        // Audited financial changes refresh immediately; periodic full reads also cover
        // administrative changes outside application commands. No balance cache.
        if (revision !== stateRevision.current || Date.now() - lastFullRefresh.current >= 1800000)
          await refresh();
      } catch {
        /* Existing visible data remains until the next check/manual refresh. */
      } finally {
        checking = false;
      }
    };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    const timer = setInterval(check, 30000);
    return () => {
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
      clearInterval(timer);
    };
  }, [refresh, unauth, s]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(''), 4000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  const closeRecord = () => {
    setSelected(null);
    setDetail(null);
    setBookingRevise(null);
    setBookingDetailTab('payments');
    setBookingTravelerPaste('');
    setBookingPayDraft({ amount: '', method: 'Zelle', reference: '', date: '' });
    setFocusPaymentId(null);
    setFocusRefundId(null);
    setFocusInvoiceId(null);
    if (typeof window !== 'undefined') {
      const loc = readWorkspaceLocation();
      const page = loc.page || WORKSPACE_HOME_PAGE;
      const next = workspaceUrl(page, window.location.hash);
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (current !== next) window.history.replaceState(null, '', next);
    }
  };
  const copyWorkspacePath = async (path: string) => {
    if (!path) return;
    await navigator.clipboard.writeText(`${window.location.origin}${path}`);
    setToast('Link copied');
    if (typeof window !== 'undefined') {
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (current !== path) window.history.replaceState(null, '', path);
    }
  };
  const focusListRecord = (
    type: 'payment' | 'refund',
    id: string,
    opts?: { replaceUrl?: boolean },
  ) => {
    setSelected(null);
    setDetail(null);
    setQuery('');
    setError('');
    setMobile(false);
    setFilter('All');
    if (type === 'payment') {
      setFocusPaymentId(id);
      setFocusRefundId(null);
      setFocusInvoiceId(null);
      setPage('Payments');
    } else {
      setFocusRefundId(id);
      setFocusPaymentId(null);
      setFocusInvoiceId(null);
      setPage('Refunds');
    }
    if (typeof window !== 'undefined') {
      const next = workspaceRecordUrl(type, id);
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (current !== next) {
        if (opts?.replaceUrl) window.history.replaceState(null, '', next);
        else window.history.pushState(null, '', next);
      }
    }
  };
  const openRecord = async (
    type: string,
    id: string,
    opts?: {
      replaceUrl?: boolean;
      keepTab?: boolean;
      /** Prompt 25: open BookingEntry Simple/Expand (same chrome as New booking). */
      entryDepth?: 'simple' | 'expand';
      /** Refresh this booking in place. Do not blank the form or change page. */
      keepVisible?: boolean;
    },
  ): Promise<R | null> => {
    // Plan: payment/refund deep-links focus the list row (no separate detail fetch).
    if (type === 'payment' || type === 'refund') {
      focusListRecord(type, id, opts);
      return null;
    }
    setFocusPaymentId(null);
    setFocusRefundId(null);
    const hashPerson =
      typeof window !== 'undefined' ? readWorkspaceRecord() : null;
    const invoiceFocus =
      type === 'person' &&
      hashPerson?.type === 'person' &&
      hashPerson.id === id
        ? readWorkspaceInvoiceId()
        : null;
    setFocusInvoiceId(invoiceFocus);
    const stayOnBooking =
      !!opts?.keepVisible &&
      type === 'booking' &&
      selected?.type === 'booking' &&
      String(selected.id) === id;
    setSelected({ type, id });
    if (!stayOnBooking) setDetail(null);
    if (type === 'booking') {
      if (!stayOnBooking) {
        if (!opts?.keepTab) setBookingDetailTab('payments');
        setBookingTravelerPaste('');
        // Fresh open into entry shell clears a stale revise; keepTab refreshes keep it.
        if (!opts?.keepTab && !opts?.entryDepth) setBookingRevise(null);
      }
    } else setBookingRevise(null);
    if (type === 'person' && !opts?.keepTab) {
      setPersonDetailTab(invoiceFocus ? 'more' : 'bookings');
    }
    setQuery('');
    setError('');
    if (
      !stayOnBooking &&
      typeof window !== 'undefined' &&
      (type === 'booking' || type === 'person' || type === 'asset' || type === 'draft')
    ) {
      const page = workspacePageForRecord(type);
      setPage(page);
      const next =
        type === 'person' && invoiceFocus
          ? workspaceInvoiceUrl(id, invoiceFocus)
          : workspaceRecordUrl(type as 'booking' | 'person' | 'asset' | 'draft', id);
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (current !== next) {
        if (opts?.replaceUrl) window.history.replaceState(null, '', next);
        else window.history.pushState(null, '', next);
      }
    }
    try {
      const r = await fetch(`/api/state?type=${type}&id=${id}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setDetail(d);
      // Prompt 25: list/hash/Save-and-open → same BookingEntry chrome as New booking.
      if (
        type === 'booking' &&
        opts?.entryDepth &&
        d?.booking &&
        s?.actor &&
        hasPermission(s.actor, commandPermission('revise'))
      ) {
        const booking = d.booking as R;
        const todayIso = String(s.today || new Date().toISOString().slice(0, 10));
        const travelEnd = String(booking.travel_end || '');
        const completedLocked =
          (booking.reservation_status === 'Traveled' ||
            (travelEnd !== '' && travelEnd < todayIso)) &&
          !hasPermission(s.actor, 'edit_completed_bookings');
        if (
          !completedLocked &&
          booking.reservation_status !== 'Cancelled'
        ) {
          const travelerIds = (Array.isArray(d.travelers) ? d.travelers : [])
            .map((t: R) => String(t.id || t.person_id || ''))
            .filter(Boolean);
          const primaryTravel =
            (Array.isArray(d.travelComponents) ? d.travelComponents : []).find(
              (t: R) => t && t.status !== 'Cancelled',
            ) ||
            (Array.isArray(d.travelComponents) ? d.travelComponents[0] : null) ||
            null;
          const seeded = buildBookingReviseEntryDefaults({
            booking,
            travelerIds,
            primaryTravel,
            allocations: d.allocations,
          });
          setBookingRevise({
            kind: 'revise',
            defaults: { ...seeded, entry_depth: opts.entryDepth },
            key: crypto.randomUUID(),
            title: 'Edit booking',
          });
        }
      }
      return d as R;
    } catch (e) {
      setError((e as Error).message);
      return null;
    }
  };
  const openRecordFromHash = useCallback(async (opts?: { replaceUrl?: boolean }) => {
    const record = readWorkspaceRecord();
    if (!record) return false;
    if (record.type === 'payment' || record.type === 'refund') {
      focusListRecord(record.type, record.id, opts);
      return true;
    }
    setFocusPaymentId(null);
    setFocusRefundId(null);
    const invoiceFocus =
      record.type === 'person' ? readWorkspaceInvoiceId() : null;
    setFocusInvoiceId(invoiceFocus);
    setPage(workspacePageForRecord(record.type));
    setSelected({ type: record.type, id: record.id });
    setDetail(null);
    if (record.type !== 'booking') setBookingRevise(null);
    setQuery('');
    setError('');
    setMobile(false);
    if (opts?.replaceUrl && typeof window !== 'undefined') {
      const next =
        record.type === 'person' && invoiceFocus
          ? workspaceInvoiceUrl(record.id, invoiceFocus)
          : workspaceRecordUrl(record.type, record.id);
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (current !== next) window.history.replaceState(null, '', next);
    }
    try {
      const r = await fetch(`/api/state?type=${record.type}&id=${record.id}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setDetail(d);
      // Prompt 25: shared booking URL opens the same BookingEntry chrome as list click.
      if (record.type === 'booking' && d?.booking) {
        const snap = snapshotRef.current;
        const actor = snap?.actor;
        if (actor && hasPermission(actor, commandPermission('revise'))) {
          const booking = d.booking as R;
          const todayIso = String(snap?.today || new Date().toISOString().slice(0, 10));
          const travelEnd = String(booking.travel_end || '');
          const completedLocked =
            (booking.reservation_status === 'Traveled' ||
              (travelEnd !== '' && travelEnd < todayIso)) &&
            !hasPermission(actor, 'edit_completed_bookings');
          if (!completedLocked && booking.reservation_status !== 'Cancelled') {
            const travelerIds = (Array.isArray(d.travelers) ? d.travelers : [])
              .map((t: R) => String(t.id || t.person_id || ''))
              .filter(Boolean);
            const primaryTravel =
              (Array.isArray(d.travelComponents) ? d.travelComponents : []).find(
                (t: R) => t && t.status !== 'Cancelled',
              ) ||
              (Array.isArray(d.travelComponents) ? d.travelComponents[0] : null) ||
              null;
            const seeded = buildBookingReviseEntryDefaults({
              booking,
              travelerIds,
              primaryTravel,
              allocations: d.allocations,
            });
            setBookingRevise({
              kind: 'revise',
              defaults: { ...seeded, entry_depth: 'simple' },
              key: crypto.randomUUID(),
              title: 'Edit booking',
            });
          } else {
            setBookingRevise(null);
          }
        } else {
          setBookingRevise(null);
        }
      }
    } catch (e) {
      setError((e as Error).message);
    }
    return true;
  }, []);
  useEffect(() => {
    const applyLocation = async (opts?: { replaceLegacy?: boolean; initial?: boolean }) => {
      const loc = readWorkspaceLocation();
      if (loc.reset) {
        setAuthReset(true);
        setS(null);
        setSelected(null);
        setDetail(null);
        setModal(null);
        setPage(WORKSPACE_HOME_PAGE);
        return;
      }
      const opened = await openRecordFromHash({ replaceUrl: true });
      if (opened) {
        if (opts?.replaceLegacy !== false && !loc.reset) {
          // Record URL already normalized inside openRecordFromHash.
        }
        return;
      }
      if (loc.page) {
        setPage(loc.page);
        if (!opts?.initial) {
          setSelected(null);
          setDetail(null);
          setMobile(false);
        }
        const onPayments = loc.page === 'Payments' && readMoneyCameInMode();
        setMoneyCameInMode(onPayments);
        if (onPayments) {
          const seed = readMoneyCameInSeed();
          setMoneyCameInSeed(seed.booking_id || seed.party_id ? seed : null);
        } else setMoneyCameInSeed(null);
      }
      // Migrate / and legacy #page= → /w/<slug>; never rewrite while #reset= is present.
      if (opts?.replaceLegacy !== false && loc.page && !loc.reset) {
        const next = workspaceUrl(loc.page, window.location.hash);
        const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        if (current !== next) {
          window.history.replaceState(null, '', next);
        }
      }
    };
    void applyLocation({ replaceLegacy: true, initial: true });
    const onPop = () => {
      void applyLocation({ replaceLegacy: false });
    };
    const onHash = () => {
      const loc = readWorkspaceLocation();
      if (loc.reset) {
        void applyLocation({ replaceLegacy: false });
        return;
      }
      const record = readWorkspaceRecord();
      if (record) {
        const open = selectedRef.current;
        const revising = bookingReviseRef.current;
        // Already editing this booking. A hash tweak must not reload or leave the page.
        if (
          revising &&
          open?.type === record.type &&
          String(open.id) === record.id
        ) {
          return;
        }
        void openRecordFromHash({ replaceUrl: true });
        return;
      }
      // Legacy bookmark #page=… while already on a path — migrate once.
      if (loc.fromLegacyHash && loc.page) {
        setPage(loc.page);
        setSelected(null);
        setDetail(null);
        setMobile(false);
        window.history.replaceState(null, '', workspaceUrl(loc.page, window.location.hash));
      }
      const onPayments = loc.page === 'Payments' && readMoneyCameInMode();
      setMoneyCameInMode(onPayments);
      if (onPayments) {
        const seed = readMoneyCameInSeed();
        setMoneyCameInSeed(seed.booking_id || seed.party_id ? seed : null);
      } else setMoneyCameInSeed(null);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onHash);
    };
  }, [openRecordFromHash]);
  useEffect(() => {
    if (!s?.actor?.id) return;
    // After login, open a bookmarked booking/person/asset/payment/refund deep link once.
    const record = readWorkspaceRecord();
    if (!record) return;
    if (record.type === 'payment') {
      if (focusPaymentId !== record.id) void openRecordFromHash({ replaceUrl: true });
      return;
    }
    if (record.type === 'refund') {
      if (focusRefundId !== record.id) void openRecordFromHash({ replaceUrl: true });
      return;
    }
    if (!selected) {
      void openRecordFromHash({ replaceUrl: true });
      return;
    }
    // Hash open can finish before the signed-in user is loaded and leave the read-only view.
    // Once the user is known, open the same booking's edit page instead of staying on that view.
    const bookingNeedsEditor =
      record.type === 'booking' &&
      selected.type === 'booking' &&
      String(selected.id) === record.id &&
      !bookingRevise;
    const seedKey = `${s.actor.id}:${record.id}`;
    if (bookingNeedsEditor && editorSeededRef.current !== seedKey) {
      editorSeededRef.current = seedKey;
      void openRecordFromHash({ replaceUrl: true });
    }
  }, [s?.actor?.id, selected, bookingRevise, focusPaymentId, focusRefundId, openRecordFromHash]);
  useEffect(() => {
    if (page !== 'Payments' || !focusPaymentId || !s?.payments) return;
    setPaymentsListTab('receipts');
    const ids = (s.payments as R[]).map((p) => String(p.id));
    setTablePage(listPageForRecordId(ids, focusPaymentId, 12));
  }, [page, focusPaymentId, s?.payments]);
  useEffect(() => {
    if (page !== 'Payments' || !focusPaymentId || paymentsListTab !== 'receipts') return;
    const el = document.getElementById(`payment-row-${focusPaymentId}`);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [page, focusPaymentId, tablePage, paymentsListTab]);
  useEffect(() => {
    if (page !== 'Refunds' || !focusRefundId || !s?.refunds) return;
    const ids = (s.refunds as R[]).map((r) => String(r.id));
    setTablePage(listPageForRecordId(ids, focusRefundId, 12));
  }, [page, focusRefundId, s?.refunds]);
  useEffect(() => {
    if (page !== 'Refunds' || !focusRefundId) return;
    const el = document.getElementById(`refund-row-${focusRefundId}`);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [page, focusRefundId, tablePage]);
  useEffect(() => {
    if (!focusInvoiceId || !detail?.invoiceDrafts) return;
    const el = document.getElementById(`invoice-row-${focusInvoiceId}`);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [focusInvoiceId, detail?.invoiceDrafts, selected?.id]);
  const go = (name: string) => {
    setDirectoryQuery('');
    setDirectoryPage(1);
    setDirectoryType('All');
    setDirectorySort('name');
    setPage(name);
    setSelected(null);
    setDetail(null);
    setFocusPaymentId(null);
    setFocusRefundId(null);
    setFocusInvoiceId(null);
    setFilter(name === 'Refunds' ? 'Outstanding' : 'All');
    setQuery('');
    setMobile(false);
    setError('');
    if (name !== 'New booking') setBookingEntry(null);
    if (name !== 'Payments') {
      setMoneyCameInMode(false);
      setMoneyCameInSeed(null);
    }
    setBookingMatchSeed(null);
    setBookingRevise(null);
    if (name === 'Bookings') {
      setDraftPage(1);
      setBookingPage(1);
    }
    // Feedback #7: re-land on a non-empty To-do tab each time the page is opened.
    if (name === 'To-do') {
      setTodoCategory(null);
      setTodoQuery('');
      setTodoPage(1);
    }
    setTablePage(1);
    if (typeof window !== 'undefined') {
      const next = workspaceUrl(name, window.location.hash);
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      // Same section: keep history clean (no duplicate entries).
      if (current !== next) {
        const samePath = window.location.pathname === workspaceUrl(name).split('#')[0];
        if (samePath) window.history.replaceState(null, '', next);
        else window.history.pushState(null, '', next);
      }
    }
  };
  const action = (kind: string, defaults: R = {}) => {
    if (s && !hasPermission(s.actor, commandPermission(kind))) {
      setError('This action requires an Owner-granted permission.');
      return;
    }
    if (kind === 'revise' || kind === 'booking_change') {
      if (kind === 'revise') {
        const trips = (s?.travelComponents ?? []).filter(
          (t: R) => t.booking_id === defaults.booking_id && t.status !== 'Cancelled',
        );
        if (trips.length === 1)
          defaults = {
            ...defaults,
            provider_id: trips[0].provider_id,
            itinerary: {
              ...trips[0].details,
              ...defaults.itinerary,
              ...(trips[0].product === 'Flight' && trips[0].provider_id
                ? { airline_id: trips[0].provider_id }
                : {}),
            },
          };
      }
      const sources = [
        ...new Set(
          (s?.fundingComponents ?? [])
            .filter((f: R) => f.booking_id === defaults.booking_id && !f.reversed && f.seller_id)
            .map((f: R) => f.seller_id),
        ),
      ];
      defaults = {
        ...defaults,
        change_seller_id: sources.length === 1 ? sources[0] : defaults.supplier_id,
      };
    }
    if (['receive_refund', 'pay_refund'].includes(kind)) {
      const r = s?.refunds.find((r: R) => r.id === defaults.refund_id);
      if (r) {
        const f = s?.fundingComponents.find((f: R) => f.id === r.funding_component_id);
        const remainingSupplier = Number(r.supplier_expected) - Number(r.received);
        const amountCents =
          defaults.amount != null && defaults.amount !== ''
            ? Number(defaults.amount)
            : kind === 'pay_refund'
              ? Number(r.customer_due) - Number(r.paid) - Number(r.handed_over ?? 0)
              : remainingSupplier;
        defaults = {
          ...defaults,
          amount: (
            amountCents /
            (kind === 'receive_refund' && ['points', 'count'].includes(r.unit) ? 1 : 100)
          ).toFixed(2),
          ...(kind === 'receive_refund'
            ? {
                form:
                  defaults.form ||
                  (r.unit === 'points'
                    ? 'points'
                    : r.unit === 'count'
                      ? 'Certificate'
                      : f?.asset_id
                        ? 'Voucher'
                        : 'cash'),
                ...(defaults.form === SUPPLIER_REFUND_DENIED_FORM
                  ? {}
                  : {
                      asset_id: f?.asset_id,
                      account_id: f?.account_id,
                      ...(f?.account_id
                        ? {
                            method:
                              s?.paymentAccounts.find((a: R) => a.id === f.account_id)?.kind ===
                              'Card'
                                ? 'Card'
                                : 'ACH',
                          }
                        : {}),
                    }),
              }
            : {}),
        };
      }
    }
    if (kind === 'cancel' && defaults.booking_id) {
      const b = s?.bookings.find((b: R) => b.id === defaults.booking_id);
      const funding = (s?.fundingComponents ?? []).filter(
        (f: R) => f.booking_id === defaults.booking_id && !f.reversed,
      );
      if (b) {
        const f = funding.length === 1 ? funding[0] : null;
        const unit = f ? refundQuantityUnit(f) : 'money';
        const recoverable = f ? (f.asset_id ? f.face_amount : f.cost) : null;
        const supplierExpected =
          recoverable == null
            ? null
            : Number(recoverable);
        const money = cancelFormMoneyDefaults(b, {
          quantity_unit: unit,
          supplier_expected_cents: unit === 'money' ? supplierExpected : null,
          original_cost_cents: unit === 'money' ? supplierExpected : null,
        });
        defaults = {
          ...defaults,
          refund_card_fee: false,
          charge_reduction: money.charge_reduction,
          customer_due: money.customer_due,
          ...(f
            ? {
                funding_component_id: f.id,
                supplier_expected:
                  recoverable == null
                    ? ''
                    : unit === 'money'
                      ? (Number(recoverable) / 100).toFixed(2)
                      : String(Number(recoverable)),
              }
            : {}),
        };
      }
    }
    if (kind === 'booking' && s?.actor?.id) {
      clearBookingRecoverySnooze(s.actor.id);
      // Explicit New Booking starts blank — do not reuse prior paste/form recovery.
      // Continue Draft / intake apply still pass draft_id or intake fields in defaults.
      const continuing =
        Boolean(defaults.draft_id) ||
        Boolean(defaults.intake_apply_on_open) ||
        Boolean(defaults.intake_raw_text) ||
        Boolean(defaults.recovery_paste) ||
        defaults.resume_recovery === true;
      if (!continuing) clearBookingRecovery(s.actor.id);
      // Plan/mock: dedicated New booking page — never modal popup.
      setSelected(null);
      setDetail(null);
      setBookingEntry({
        kind: 'booking',
        defaults,
        key: crypto.randomUUID(),
      });
      go('New booking');
      return;
    }
    // Plan/mock rule 07: Edit booking stays on #booking=<id> — full page, no popup.
    if (kind === 'revise') {
      const bookingId = String(defaults.booking_id || defaults.id || '');
      if (!bookingId) {
        setError('Open a booking before editing.');
        return;
      }
      const bookingRow =
        (s?.bookings ?? []).find((x: R) => x.id === bookingId) ||
        (detail?.booking?.id === bookingId ? detail.booking : null) ||
        defaults;
      const travelerIds = (
        detail?.booking?.id === bookingId && Array.isArray(detail.travelers)
          ? detail.travelers
          : []
      )
        .map((t: R) => String(t.id || t.person_id || ''))
        .filter(Boolean);
      const primaryTravel =
        (detail?.booking?.id === bookingId
          ? detail.travelComponents?.[0]
          : (s?.travelComponents ?? []).find(
              (t: R) => t.booking_id === bookingId && t.status !== 'Cancelled',
            )) || null;
      const entryDepth =
        defaults.entry_depth === 'expand' || defaults.entry_depth === 'simple'
          ? defaults.entry_depth
          : 'simple';
      const seeded = buildBookingReviseEntryDefaults({
        booking: { ...bookingRow, ...defaults, id: bookingId, booking_id: bookingId },
        travelerIds,
        primaryTravel,
        allocations:
          detail?.booking?.id === bookingId && Array.isArray(detail.allocations)
            ? detail.allocations
            : defaults.allocations,
        reason: defaults.reason,
      });
      setBookingRevise({
        kind: 'revise',
        defaults: { ...seeded, entry_depth: entryDepth },
        key: crypto.randomUUID(),
        title: 'Edit booking',
      });
      void openRecord('booking', bookingId, { entryDepth });
      return;
    }
    const {
      title: modalTitle,
      submit_label: modalSubmit,
      contact_only: modalContactOnly,
      description: modalDescription,
      ...modalDefaults
    } = defaults;
    setModal({
      kind,
      defaults: modalDefaults,
      key: crypto.randomUUID(),
      ...(modalTitle ? { title: modalTitle } : {}),
      ...(modalSubmit ? { submit_label: modalSubmit } : {}),
      ...(modalContactOnly ? { contact_only: true } : {}),
      ...(modalDescription ? { description: modalDescription } : {}),
      ...(kind === 'note' && defaults.call_note
        ? {
            title: modalTitle || 'Refund call note',
            description:
              modalDescription ||
              'Plan: chase notes stay on the refund follow-up until it is settled.',
          }
        : {}),
    });
  };
  const command = async (kind: string, data: R, key = crypto.randomUUID()) => {
    const r = await fetch('/api/commands', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: key, kind, data }),
    });
    const result = await r.json().catch(() => {
      throw new Error(
        'The save could not be confirmed. Your form has not been cleared. Retry to check the saved result.',
      );
    });
    if (r.status === 401) await refresh();
    if (!r.ok) throw new Error(result.error);
    return result.result;
  };
  const perform = async (kind: string, data: R) => {
    setBusy(true);
    try {
      await command(kind, data);
      await refresh();
      setToast('Saved with audit history.');
      if (selected) await openRecord(selected.type, selected.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (unauth || authReset)
    return (
      <AuthScreen
        synthetic={synthetic}
        onLogin={async () => {
          await refresh();
          setAuthReset(false);
        }}
      />
    );
  if (!s)
    return (
      <ListBootLoading
        title={error ? error : 'Opening your Padova workspace…'}
        detail={
          error
            ? 'Retrying does not clear a saved unfinished booking. If this keeps failing on QA, hard-refresh https://qa.padovatravel.com and sign in again. Locally, open http://127.0.0.1:3000 (not localhost) — a second local server can lock the database.'
            : 'Loading bookings and balances. On QA this can take up to a minute the first time.'
        }
        error={error || null}
        onRetry={
          error
            ? () => {
                setError('');
                void refresh().catch((e) => setError(e.message));
              }
            : undefined
        }
        secondaryAction={
          error ? (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setError('');
                setUnauth(true);
              }}
            >
              Back to sign in
            </button>
          ) : null
        }
      />
    );
  const can = (p: Permission) => hasPermission(s.actor, p);
  const finance = can('view_accounting'),
    canPay = can('edit_payments'),
    canSale = can('view_sale_price'),
    canCosts = can('view_supplier_cost'),
    canBookingProfit = can('view_booking_profit'),
    canTotalProfit = can('view_total_profit'),
    canAssetBasis = can('view_asset_basis'),
    canAssets = can('manage_assets') || canAssetBasis,
    canCommissions = can('view_commissions') || can('manage_commissions'),
    canRefunds = can('view_refunds') || can('issue_refunds');
  const canAction = (kind: string) => can(commandPermission(kind));
  // Defensive: incomplete AI/intake rows must never crash Transactions / sidebar.
  const bks: R[] = Array.isArray(s.bookings) ? s.bookings : [];
  const parties: R[] = Array.isArray(s.parties) ? s.parties : [];
  const journalRows: R[] = Array.isArray(s.journal) ? s.journal : [];
  const refundRowsAll: R[] = Array.isArray(s.refunds) ? s.refunds : [];
  const movementRows: R[] = Array.isArray(s.movements) ? s.movements : [];
  const assetRows: R[] = Array.isArray(s.assets) ? s.assets : [];
  const paymentRows: R[] = Array.isArray(s.payments) ? s.payments : [];
  const commissionRows: R[] = Array.isArray(s.commissions) ? s.commissions : [];
  const taskRows: R[] = Array.isArray(s.tasks) ? s.tasks : [];
  const attentionAll: R[] = Array.isArray(s.attention) ? s.attention : [];
  const attentionMoney = filterAttentionByScope(attentionAll, 'money');
  const attentionMoneyBadge = attentionMoneyCount(attentionAll);
  // Feedback #7: one Open definition for Dashboard metric, card, badge, Open tab.
  // Do not also pass Needs Attention as followups — same rows double-counted before.
  const planTodosOpen = buildPlanTodoOpenList({
    tasks: taskRows,
    attention: attentionMoney,
  });
  const openTodoCount = planTodosOpen.length;
  // All = full incomplete inventory (ops views). Never cap — badge uses Open, not All.
  const planTodosAll = buildPlanTodoList({
    tasks: taskRows,
    attention: attentionMoney,
    operationalViews: (s.operationalViews ?? {}) as Record<string, R[]>,
  });
  const planTodoCats = planTodoCategoryCounts(planTodosAll);
  const today = String(s.today || new Date().toISOString().slice(0, 10));
  /**
   * Prompt 25: opening a booking uses the same BookingEntry Simple/Expand chrome as New booking.
   * Falls back to saved View only when revise is not allowed (permissions / completed lock).
   */
  const openBookingEntryShell = async (
    bookingId: string,
    opts?: { depth?: 'simple' | 'expand'; replaceUrl?: boolean; keepVisible?: boolean },
  ) => {
    const depth = opts?.depth === 'expand' ? 'expand' : 'simple';
    await openRecord('booking', bookingId, {
      replaceUrl: opts?.replaceUrl,
      entryDepth: depth,
      keepVisible: opts?.keepVisible,
    });
  };
  const person = (id: string) => parties.find((p) => p.id === id)?.name ?? '—';
  const currentMonth = today.slice(0, 7);
  const owed = bks.reduce((a, b) => a + Math.max(0, Number(b.customer_balance)), 0);
  const owing =
    journalRows
      .filter((r: R) =>
        ['supplier_payable', 'asset_acquisition_payable', 'referral_payable'].includes(r.account),
      )
      .reduce((a: number, r: R) => a + Number(r.credit) - Number(r.debit), 0) +
    refundRowsAll.reduce(
      (a: number, r: R) => a + Math.max(0, Number(r.customer_due) - Number(r.paid)),
      0,
    );
  const monthProfit = movementRows
    .filter((m: R) => String(m.effective_on || '').slice(0, 7) === currentMonth)
    .reduce((a: number, m: R) => a + Number(m.amount), 0);
  const monthSale = bks
    .filter((b) => String(b.booked_on || '').slice(0, 7) === currentMonth)
    .reduce((a, b) => a + Number(b.sale), 0);
  const travelMatches = (b: R, start: string, end = start, product = 'All') =>
    travelsBetween(
      b as Parameters<typeof travelsBetween>[0],
      s.travelComponents ?? [],
      start,
      end,
      product,
    );
  const todayTravelAll = bks.filter(
    (b) => b.reservation_status !== 'Traveled' && travelMatches(b, today),
  );
  const upcomingAll = upcomingBookings(
    bks as (R & Parameters<typeof travelsBetween>[0])[],
    s.travelComponents ?? [],
    today,
    new Date(new Date(today).getTime() + horizon * 86400000).toISOString().slice(0, 10),
  );
  const todayTravel = todayTravelAll.filter((b) =>
    bookingMatchesSearch(b, s, dashboardTravelQuery),
  );
  const upcoming = upcomingAll.filter((b) => bookingMatchesSearch(b, s, dashboardTravelQuery));
  const matches = (r: R) =>
    Object.values(r)
      .filter((v) => typeof v === 'string')
      .concat(r.details?.search_aliases ?? r.details?.aliases ?? [])
      .concat(
        r.itinerary
          ? [
              r.itinerary.origin,
              r.itinerary.destination,
              r.itinerary.hotel_name,
              ...bookingSearchTerms(r, s),
              ...(r.itinerary.flight_numbers ?? []),
              ...(r.itinerary.ticket_numbers ?? []),
              person(r.itinerary.acquisition_source_id),
              person(r.itinerary.airline_id),
              ...(s.fundingComponents ?? [])
                .filter((f: R) => f.booking_id === r.id)
                .flatMap((f: R) => [f.reference ?? '', person(f.seller_id)]),
              ...(s.travelComponents ?? [])
                .filter((t: R) => t.booking_id === r.id)
                .flatMap((t: R) => [
                  t.summary,
                  t.channel,
                  person(t.provider_id),
                  person(t.acquisition_source_id),
                  t.details?.route,
                  t.details?.origin,
                  t.details?.destination,
                  t.details?.hotel,
                  t.details?.hotel_name,
                  ...(t.details?.confirmations ?? []),
                  ...(t.details?.ticket_numbers ?? []),
                ]),
            ].filter(Boolean)
          : [],
      )
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase());
  const openDraftFromSearch = async (draft: R) => {
    setQuery('');
    setError('');
    try {
      if (draft.kind === 'voucher_sale' || draft.kind === 'historical_booking') {
        await openRecord('draft', draft.id);
        return;
      }
      const response = await fetch(
        `/api/state?type=draft&id=${encodeURIComponent(draft.id)}`,
        { cache: 'no-store' },
      );
      if (!response.ok) throw new Error('Unable to open this draft');
      const loaded = await response.json();
      if (
        draftKind({
          summary: loaded.entry?.summary,
          historical_status: loaded.entry?.itinerary?.historical_reconciliation_status,
        }) !== 'booking'
      ) {
        setSelected({ type: 'draft', id: loaded.id });
        setDetail(loaded);
      } else
        action('booking', {
          ...loaded.entry,
          draft_id: loaded.id,
          intake_apply_on_open: true,
          intake_provenance: loaded.entry?.intake_provenance,
          recovery_paste:
            loaded.entry?.intake_raw_text || loaded.entry?.recovery_paste || undefined,
        });
    } catch (err) {
      setError((err as Error).message);
    }
  };
  const draftMatches = (d: R) =>
    [
      d.display_title,
      d.title,
      d.summary,
      d.intake_source,
      d.intake_from,
      d.intake_subject,
      d.intake_mailbox,
      d.intake_customer,
      d.intake_product,
      d.intake_route,
      d.intake_pnr,
      d.kind,
    ]
      .filter((v) => typeof v === 'string' && v)
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase());
  const tripView = (b: R) => {
    const travels = (s.travelComponents ?? []).filter((t: R) => t.booking_id === b.id);
    return travels.length === 1
      ? { ...b, details: travels[0].details, provider: person(travels[0].provider_id) }
      : b;
  };
  const searchHits = query.trim()
    ? [
        ...(s.bookingDrafts ?? []).filter(draftMatches).map((d: R) => ({
          id: d.id,
          label: `Draft · ${d.display_title || d.title || d.summary || 'Untitled'}`,
          sub: [
            d.kind === 'voucher_sale'
              ? 'Voucher sale'
              : d.kind === 'historical_booking'
                ? 'Historical'
                : intakeChannelBadge(d.intake_source),
            d.intake_from || d.intake_mailbox || d.intake_customer || '',
          ]
            .filter(Boolean)
            .join(' · '),
          open: () => {
            void openDraftFromSearch(d);
          },
        })),
        ...bks.filter(matches).map((b) => ({
          type: 'booking',
          id: b.id,
          label: `${b.code} · ${bookingShortName(tripView(b))}`,
          sub: `${b.customer} · ${b.confirmations}`,
        })),
        ...parties.filter(matches).map((p) => ({
          type: 'person',
          id: p.id,
          label: p.name,
          sub: `${pretty(p.kind)} · ${p.email ?? p.phone ?? ''}`,
        })),
        ...assetRows.filter(matches).map((a: R) => ({
          page: 'Travel Assets',
          label: a.name,
          sub: `${a.kind} · ${a.reference}`,
        })),
        ...paymentRows.filter(matches).map((p: R) => ({
          page: 'Payments',
          label: `${p.party} · ${money(p.current_amount)}`,
          sub: p.reference,
        })),
        ...commissionRows.filter(matches).map((c: R) => ({
          type: 'booking',
          id: c.booking_id,
          label: `Commission · ${c.code}`,
          sub: c.collector ?? c.payer,
        })),
      ].slice(0, 14)
    : [];
  const transactions = transactionList(
    bks as (R & { id: string })[],
    (s.sales ?? []) as (R & { id: string })[],
  );
  const transactionTable = (items: typeof transactions) =>
    items.length ? (
      <div className="table-wrap booking-table transaction-table">
        <table>
          <thead>
            <tr>
              <th>Booked / sold</th>
              <th>Transaction</th>
              <th>Customer / traveler</th>
              <th>Source</th>
              <th>Status</th>
              <th>Payment / follow-up</th>
              {canSale && <th className="money">Price</th>}
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map(({ kind, record: r, date }) => (
              <tr
                key={kind + ':' + r.id}
                className={`clickable${
                  kind === 'booking' &&
                  bookingListIsCancelled(r as { reservation_status?: string | null })
                    ? ' is-cancelled'
                    : ''
                }`}
                onClick={() =>
                  openRecord(
                    kind === 'booking' ? 'booking' : 'asset',
                    kind === 'booking' ? r.id : r.asset_id,
                  )
                }
              >
                <td className="transaction-date-cell">
                  {date ? dateLabel(date) : 'Unknown date'}
                </td>
                <td>
                  <span
                    className="transaction-description"
                    title={kind === 'booking' ? tripTitle(tripView(r)) : r.asset}
                  >
                    <strong>{kind === 'booking' ? tripTitle(tripView(r)) : r.asset}</strong>
                    <small className="transaction-meta">
                      {kind === 'booking'
                        ? [r.product, r.code, r.confirmations].filter(Boolean).join(' · ')
                        : 'Voucher / asset sale'}
                    </small>
                  </span>
                </td>
                <td>
                  <span
                    className="transaction-person"
                    title={[kind === 'booking' ? r.customer : r.buyer, r.travelers]
                      .filter(Boolean)
                      .join(' · ')}
                  >
                    <strong>{kind === 'booking' ? r.customer : r.buyer}</strong>
                    {kind === 'booking' && r.travelers ? (
                      <small className="transaction-meta">{r.travelers}</small>
                    ) : null}
                  </span>
                </td>
                <td>
                  <span className="transaction-indicators">
                    {(() => {
                      const src =
                        kind === 'booking'
                          ? r.intake_source ||
                            r.itinerary?.intake_source ||
                            r.itinerary?.operational_entry?.intake_source ||
                            null
                          : 'manual';
                      const tag = intakeSourceTableTag(src);
                      const aiMade =
                        kind === 'booking' &&
                        (r.ai_created ||
                          r.itinerary?.ai_created ||
                          r.itinerary?.created_by === 'ai');
                      return (
                        <>
                          <Badge tone={tag.tone} title="How this booking entered Padova">
                            {tag.label}
                          </Badge>
                          {aiMade ? (
                            <Badge
                              tone="amber"
                              title="AI-assisted intake. Verify money and parties before treating as staff-entered books."
                            >
                              AI
                            </Badge>
                          ) : null}
                        </>
                      );
                    })()}
                  </span>
                </td>
                <td>
                  <Badge>
                    {kind === 'booking' ? reservationStatusLabel(r.reservation_status) : 'Sale'}
                  </Badge>
                </td>
                <td className="transaction-followup-cell">
                  <span className="transaction-indicators">
                    {(() => {
                      const flags = transactionIndicators(kind, r, s.operationalViews ?? {}, {
                        sale: canSale,
                        cost: canCosts,
                      });
                      const shown = flags.slice(0, 3);
                      const extra = flags.length - shown.length;
                      return (
                        <>
                          {shown.map((flag) => (
                            <Badge key={flag.label} tone={flag.tone}>
                              {flag.label}
                            </Badge>
                          ))}
                          {extra > 0 ? (
                            <Badge
                              tone="gray"
                              title={flags
                                .slice(3)
                                .map((f) => f.label)
                                .join(', ')}
                            >
                              +{extra}
                            </Badge>
                          ) : null}
                        </>
                      );
                    })()}
                  </span>
                </td>
                {canSale && (
                  <td className="money">{money(kind === 'booking' ? r.sale : r.proceeds)}</td>
                )}
                <td className="transaction-open-cell">
                  <button
                    type="button"
                    className="transaction-open-icon"
                    aria-label={'Open ' + (kind === 'booking' ? r.code : r.asset)}
                    title="Open"
                    onClick={(e) => {
                      e.stopPropagation();
                      openRecord(
                        kind === 'booking' ? 'booking' : 'asset',
                        kind === 'booking' ? r.id : r.asset_id,
                      );
                    }}
                  >
                    <MoreVertical size={16} aria-hidden />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <Empty>No transactions match these filters.</Empty>
    );
  const bookingTable = (items: R[], opts?: { layout?: 'home' | 'detail' | 'person' }) => {
    const home = opts?.layout === 'home';
    const personLayout = opts?.layout === 'person';
    if (!items.length) return <Empty>No bookings match these filters.</Empty>;
    if (personLayout) {
      return (
        <div className="table-wrap booking-table booking-table-home person-booking-table">
          <table>
            <thead>
              <tr>
                <th>Booking</th>
                {canSale && <th className="money">Sale</th>}
                {canSale && <th className="money">Balance</th>}
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((b) => {
                const follow = bookingListPrimaryFollowUp(b);
                const tripLabel = bookingShortName(tripView(b));
                const statusTone =
                  b.reservation_status === 'Refund Pending'
                    ? 'amber'
                    : b.reservation_status === 'Cancelled'
                      ? 'red'
                      : '';
                const followTone = follow.primary
                  ? /Balance|Seller|Refund|Needs/.test(follow.primary)
                    ? 'red'
                    : 'amber'
                  : '';
                const booked = bookingListBookedOn(b);
                const subline =
                  [b.code, booked ? dateLabel(booked) : null].filter(Boolean).join(' · ') || '—';
                return (
                  <tr
                    key={b.id}
                    className={`clickable${bookingListIsCancelled(b) ? ' is-cancelled' : ''}`}
                    onClick={() => void openBookingEntryShell(b.id, { depth: 'simple' })}
                  >
                    <td>
                      <div className="booking-home-stack">
                        <strong title={tripLabel} className="booking-home-trip">
                          <Icon name={b.product} /> {tripLabel}
                        </strong>
                        <small title={subline}>{subline}</small>
                      </div>
                    </td>
                    {canSale && (
                      <td className="money">
                        {b.sale == null ? (
                          <span className="text-amber">Incomplete</span>
                        ) : (
                          money(b.sale)
                        )}
                      </td>
                    )}
                    {canSale && (
                      <td className="money">
                        {b.customer_balance == null ? (
                          <span className="text-amber">Incomplete</span>
                        ) : Number(b.customer_balance) > 0 ? (
                          <span className="booking-home-owed">{money(b.customer_balance)}</span>
                        ) : (
                          <span className="text-green">Paid</span>
                        )}
                      </td>
                    )}
                    <td>
                      <div className="booking-home-status">
                        {follow.primary ? (
                          <Badge tone={followTone}>{follow.primary}</Badge>
                        ) : (
                          <Badge tone={statusTone}>
                            {reservationStatusLabel(b.reservation_status)}
                          </Badge>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }
    if (home) {
      return (
        <div className="table-wrap booking-table booking-table-home">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Booking</th>
                {canSale && <th className="money">Sale</th>}
                {canCosts && <th className="money">Cost</th>}
                {canSale && <th className="money">Paid</th>}
                {canSale && <th className="money">Balance</th>}
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((b) => {
                const follow = bookingListPrimaryFollowUp(b);
                const span = travelDatesDisplay(
                  b,
                  (s?.travelComponents ?? []).find(
                    (t: R) => t.booking_id === b.id && t.status !== 'Cancelled',
                  ),
                );
                const customer = String(b.customer || '—');
                const travelers = String(b.travelers || '').trim();
                const travelersSame =
                  travelers && travelers.toLowerCase() === customer.toLowerCase();
                const booked = bookingListBookedOn(b);
                const subline = [
                  bookingListBookingSubline(b),
                  booked ? `Booked ${dateLabel(booked)}` : 'Booked Unknown',
                  span.missing ? span.missing : span.label,
                ]
                  .filter(Boolean)
                  .join(' · ');
                const statusTone =
                  b.reservation_status === 'Refund Pending'
                    ? 'amber'
                    : b.reservation_status === 'Cancelled'
                      ? 'red'
                      : '';
                const followTone = follow.primary
                  ? /Balance|Seller|Refund|Needs/.test(follow.primary)
                    ? 'red'
                    : 'amber'
                  : '';
                return (
                  <tr
                    key={b.id}
                    className={`clickable${bookingListIsCancelled(b) ? ' is-cancelled' : ''}`}
                    onClick={() => void openBookingEntryShell(b.id, { depth: 'simple' })}
                  >
                    <td>
                      <div className="booking-home-stack">
                        <strong title={listDisplayText(customer)}>
                          {listDisplayText(customer)}
                        </strong>
                        <small className={!travelers ? 'text-amber' : undefined}>
                          {travelers && !travelersSame
                            ? listDisplayText(travelers)
                            : travelers
                              ? null
                              : 'Traveler missing'}
                        </small>
                      </div>
                    </td>
                    <td>
                      <div className="booking-home-stack">
                        <strong title={listDisplayText(b.summary)} className="booking-home-trip">
                          <Icon name={b.product} /> {bookingShortName(tripView(b))}
                        </strong>
                        <small title={subline}>{subline}</small>
                      </div>
                    </td>
                    {canSale && (
                      <td className="money">
                        {b.sale == null ? (
                          <span className="text-amber">Incomplete</span>
                        ) : (
                          money(b.sale)
                        )}
                      </td>
                    )}
                    {canCosts && (
                      <td className="money">
                        {supplierCostIncomplete(b) ? (
                          <span className="text-amber">Incomplete</span>
                        ) : (
                          money(b.funding_cost)
                        )}
                      </td>
                    )}
                    {canSale && (
                      <td className="money">
                        {b.paid == null ? (
                          <span className="muted">—</span>
                        ) : (
                          money(b.paid)
                        )}
                      </td>
                    )}
                    {canSale && (
                      <td className="money">
                        {b.customer_balance == null ? (
                          <span className="text-amber">Incomplete</span>
                        ) : Number(b.customer_balance) > 0 ? (
                          <span className="booking-home-owed">{money(b.customer_balance)}</span>
                        ) : (
                          <span className="text-green">Paid</span>
                        )}
                      </td>
                    )}
                    <td>
                      <div className="booking-home-status">
                        {follow.primary ? (
                          <Badge tone={followTone}>{follow.primary}</Badge>
                        ) : (
                          <Badge tone={statusTone}>
                            {reservationStatusLabel(b.reservation_status)}
                          </Badge>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }
    return (
      <div className="table-wrap booking-table">
        <table>
          <thead>
            <tr>
              <th>Date booked</th>
              <th>Trip / booking</th>
              <th>Customer / traveler</th>
              <th>Travel date</th>
              <th>PNR</th>
              <th>How booked</th>
              <th>Status</th>
              {canSale && (
                <>
                  <th className="money">Price / balance</th>
                </>
              )}
              {canCosts && <th className="money">Cost</th>}
              {canBookingProfit && <th className="money">Confirmed / expected</th>}
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((b) => {
              const expanded = expandedBookingId === b.id;
              const colCount = bookingListColumnCount({
                canSale,
                canCosts,
                canBookingProfit,
              });
              return (
                <Fragment key={b.id}>
                  <tr
                    className={`clickable${bookingListIsCancelled(b) ? ' is-cancelled' : ''}${expanded ? ' is-expanded' : ''}`}
                    aria-expanded={expanded}
                    onClick={() =>
                      setExpandedBookingId((cur) => toggleExpandedBookingId(cur, b.id))
                    }
                  >
                    <td className="booking-booked-on">
                      <small className="mobile-cell-label">Date booked</small>
                      {bookingListBookedOn(b) ? (
                        dateLabel(bookingListBookedOn(b))
                      ) : (
                        <span className="muted">Unknown</span>
                      )}
                    </td>
                    <td>
                      <strong className="booking-trip">
                        <Icon name={b.product} />{' '}
                        <span title={b.summary}>{tripTitle(tripView(b))}</span>
                      </strong>
                      <small className="booking-code">
                        {tripView(b).provider && tripView(b).provider !== '—'
                          ? `${tripView(b).provider} · `
                          : b.supplier
                            ? `${b.supplier} · `
                            : ''}
                        {b.code || '—'}
                      </small>
                    </td>
                    <td>
                      <strong>{b.customer}</strong>
                      <small>{b.travelers || <Badge tone="amber">Traveler missing</Badge>}</small>
                    </td>
                    <td>
                      {(() => {
                        const primary = (s?.travelComponents ?? []).find(
                          (t: R) => t.booking_id === b.id && t.status !== 'Cancelled',
                        );
                        const span = travelDatesDisplay(b, primary);
                        return (
                          <>
                            {span.label}
                            {span.missing ? (
                              <>
                                {' '}
                                <Badge tone="amber">{span.missing}</Badge>
                              </>
                            ) : null}
                            <small>{b.itinerary?.trip_type || b.product}</small>
                          </>
                        );
                      })()}
                    </td>
                    <td className="booking-pnr">
                      <small className="mobile-cell-label">PNR</small>
                      {(() => {
                        const pnr = bookingListPnr(b);
                        return pnr ? (
                          <span className="booking-pnr-value">{pnr}</span>
                        ) : (
                          <span className="muted">Unknown</span>
                        );
                      })()}
                    </td>
                    <td>
                      <small className="mobile-cell-label">How booked</small>
                      {bookingListHowBooked(b) || (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>
                      <Badge
                        tone={
                          b.reservation_status === 'Refund Pending'
                            ? 'amber'
                            : b.reservation_status === 'Cancelled'
                              ? 'red'
                              : ''
                        }
                      >
                        {reservationStatusLabel(b.reservation_status)}
                      </Badge>
                    </td>
                    {canSale && (
                      <>
                        {' '}
                        <td className="money">
                          <strong>{money(b.sale)}</strong>
                          <small>
                            Balance:{' '}
                            {b.customer_balance == null ? (
                              money(b.customer_balance)
                            ) : Number(b.customer_balance) > 0 ? (
                              <span style={{ color: '#ae8553' }}>{money(b.customer_balance)}</span>
                            ) : (
                              <span className="text-green">{money(b.customer_balance)}</span>
                            )}
                          </small>
                        </td>
                      </>
                    )}
                    {canCosts && (
                      <td className="money">
                        <small className="mobile-cell-label">Cost</small>
                        {supplierCostIncomplete(b) ? (
                          <span className="text-amber">Incomplete</span>
                        ) : (
                          money(b.funding_cost)
                        )}
                      </td>
                    )}
                    {canBookingProfit &&
                      (() => {
                        const pair = bookingProfitPair({
                          profit: b.profit == null ? null : Number(b.profit),
                          current_profit:
                            b.current_profit == null ? null : Number(b.current_profit),
                          expected_commission:
                            b.expected_commission == null ? null : Number(b.expected_commission),
                          received_commission:
                            b.received_commission == null ? null : Number(b.received_commission),
                          cost_incomplete: b.cost_incomplete,
                          itinerary: b.itinerary,
                        });
                        const labels = bookingProfitListLabels(
                          pair,
                          incompleteProfitReason(b) ?? 'Incomplete',
                          money,
                        );
                        return (
                          <td className={`money ${pair.incomplete ? 'text-amber' : 'text-green'}`}>
                            <small className="mobile-cell-label">Confirmed / expected</small>
                            <strong>{labels.confirmed}</strong>
                            <small>Exp {labels.expected}</small>
                          </td>
                        );
                      })()}
                    <td>{expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</td>
                  </tr>
                  {expanded ? (
                    <tr className="booking-expand-row">
                      <td colSpan={colCount}>
                        <div className="booking-expand-panel">
                          {(() => {
                            const primary = (s?.travelComponents ?? []).find(
                              (t: R) => t.booking_id === b.id && t.status !== 'Cancelled',
                            );
                            const travel = travelDatesDisplay(b, primary);
                            const booked = bookingListBookedOn(b);
                            const facts = bookingListExpandFacts({
                              code: b.code || 'Booking',
                              customer: b.customer || null,
                              travelers: b.travelers || null,
                              travelLabel: travel.label || null,
                              bookedOnLabel: booked ? dateLabel(booked) : null,
                              howBooked: bookingListHowBooked(b),
                              pnr: bookingListPnr(b),
                              statusLabel: reservationStatusLabel(b.reservation_status),
                              priceLabel: canSale ? money(b.sale) : null,
                              balanceLabel: canSale ? money(b.customer_balance) : null,
                              costLabel: canCosts
                                ? supplierCostIncomplete(b)
                                  ? 'Incomplete'
                                  : money(b.funding_cost)
                                : null,
                            });
                            return (
                              <dl className="booking-expand-facts">
                                {facts.map((f) => (
                                  <div key={f.label} className="booking-expand-fact">
                                    <dt>{f.label}</dt>
                                    <dd>{f.value}</dd>
                                  </div>
                                ))}
                              </dl>
                            );
                          })()}
                          <div className="booking-expand-actions">
                            <button
                              type="button"
                              className="btn primary small"
                              onClick={(e) => {
                                e.stopPropagation();
                                void openBookingEntryShell(b.id, { depth: 'simple' });
                              }}
                            >
                              Open booking
                            </button>
                            <button
                              type="button"
                              className="btn small ghost"
                              onClick={async (e) => {
                                e.stopPropagation();
                                const path = workspaceRecordUrl('booking', b.id);
                                await navigator.clipboard.writeText(
                                  `${window.location.origin}${path}`,
                                );
                                setToast('Booking link copied');
                                if (typeof window !== 'undefined') {
                                  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
                                  if (current !== path)
                                    window.history.replaceState(null, '', path);
                                }
                              }}
                            >
                              Copy link
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };
  const attentionRows = (items: R[], limit = 100) =>
    items.slice(0, limit).map((a) => {
      const sharePath = planTodoRecordUrl({
        booking_id: a.booking_id,
        record_type: a.record_type,
        record_id: a.record_id,
      });
      return (
        <div className="attention-row" key={a.key}>
          <span className="alert-icon">
            <AlertCircle size={15} />
          </span>
          <div className="attention-text">
            <button
              style={{ textAlign: 'left', padding: 0 }}
              onClick={() =>
                a.booking_id
                  ? openRecord('booking', a.booking_id)
                  : a.record_type && a.record_id
                    ? openRecord(a.record_type, a.record_id)
                    : go(
                        a.kind === 'Payment allocation'
                          ? 'Payments'
                          : 'Credits & points',
                      )
              }
            >
              <strong>{a.title}</strong>
              <small>{a.detail}</small>
            </button>
          </div>
          {a.amount !== undefined && <span className="row-amount">{money(a.amount)}</span>}
          {sharePath ? (
            <button
              type="button"
              className="btn small ghost"
              onClick={async () => {
                await navigator.clipboard.writeText(`${window.location.origin}${sharePath}`);
                setToast('Link copied');
                if (typeof window !== 'undefined') {
                  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
                  if (current !== sharePath)
                    window.history.replaceState(null, '', sharePath);
                }
              }}
            >
              Copy link
            </button>
          ) : null}
          <button
            className="icon-button"
            title="Acknowledge with a note; outstanding balances remain open"
            onClick={() => action('resolve_attention', { key: a.key, fingerprint: a.fingerprint })}
          >
            <Check size={14} />
          </button>
        </div>
      );
    });
  const heading = (title: string, sub: string, button?: React.ReactNode) => (
    <div className="page-heading">
      <div>
        <div className="eyebrow">PADOVA WORKSPACE</div>
        <h1>{title}</h1>
        {sub.trim() ? <p className="subtitle">{sub}</p> : null}
      </div>
      <div className="heading-actions">{button}</div>
    </div>
  );
  const setMoneyCameIn = (on: boolean, seed?: MoneyCameInSeed | null) => {
    setMoneyCameInMode(on);
    const nextSeed =
      on && seed && (String(seed.booking_id || '').trim() || String(seed.party_id || '').trim())
        ? {
            booking_id: String(seed.booking_id || '').trim() || undefined,
            party_id: String(seed.party_id || '').trim() || undefined,
          }
        : on
          ? moneyCameInSeed
          : null;
    if (!on || seed !== undefined) setMoneyCameInSeed(on ? nextSeed : null);
    if (typeof window === 'undefined') return;
    const hashSeed = !on ? null : seed !== undefined ? nextSeed : undefined;
    const next = workspaceUrl('Payments', withMoneyCameInMode(window.location.hash, on, hashSeed));
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (current !== next) window.history.replaceState(null, '', next);
  };
  /** Match Review: Money came in stays on this booking. Nothing is posted here. */
  const reviewMatchSuggestion = (row: MatchRow) => {
    const seed = matchReviewSeed(row);
    if (!seed?.booking_id) return;
    setLinkAllocateSeed(null);
    setBookingMatchSeed(seed);
    setBookingDetailTab('payments');
    void openRecord('booking', seed.booking_id);
  };
  const markSaleUnlinkedReview = (bookingId: string) => {
    setSaleUnlinkedReview((ids) => (ids.includes(bookingId) ? ids : [...ids, bookingId]));
  };
  /** Find source opens one booking’s candidates. It does not post. */
  const openSaleUnlinkedSource = (bookingId: string) => {
    const only = oneBookingLinkOnly([bookingId]);
    if (only) {
      setToast(only);
      return;
    }
    const row = bks.find((item: R) => String(item.id) === bookingId);
    if (!row) {
      markSaleUnlinkedReview(bookingId);
      setToast('This booking is not on the list. It stays in review.');
      return;
    }
    const matchBookings = bks.map((item: R) => ({
      id: String(item.id),
      code: item.code == null ? null : String(item.code),
      customer: item.customer == null ? null : String(item.customer),
      customer_id: item.customer_id == null ? null : String(item.customer_id),
      customer_balance: item.customer_balance,
      booked_on: item.booked_on == null ? null : String(item.booked_on),
      confirmation: item.confirmations || item.pnr || null,
    }));
    const candidates: LinkCandidate[] = linkCandidatesFromMatchSources(
      syntheticMatchSources(matchBookings),
      matchBookings,
    ).map((candidate) => {
      const pay = paymentRows.find((payment: R) => {
        if (String(payment.direction || '') !== 'customer') return false;
        const reference = payment.reference == null ? '' : String(payment.reference);
        return reference === candidate.id || reference === String(candidate.reference || '');
      });
      return pay ? { ...candidate, existing_receipt_id: String(pay.id) } : candidate;
    });
    const found = findSourceForGap(
      { id: bookingId, code: row.code == null ? null : String(row.code) },
      candidates,
    );
    if (found.action !== 'open') {
      markSaleUnlinkedReview(bookingId);
      setToast(found.reason);
      return;
    }
    if (found.candidates.length !== 1) {
      setMatchSourceFilter(found.candidates.map((candidate) => candidate.id));
      setSelected(null);
      setDetail(null);
      setPage('Match');
      return;
    }
    const candidate = found.candidates[0];
    if (candidate.existing_receipt_id) {
      const pay = paymentRows.find((payment: R) => String(payment.id) === candidate.existing_receipt_id);
      const current = Number(pay?.current_amount);
      const allocated = Number(pay?.allocated);
      const commission = Number(pay?.commission_allocated || 0);
      const left = current - allocated - commission;
      const sale = row.sale == null ? null : Number(row.sale);
      const paid = row.paid == null ? null : Number(row.paid);
      const gap =
        sale == null || paid == null || !Number.isFinite(sale) || !Number.isFinite(paid)
          ? null
          : sale - paid;
      const amount =
        gap == null
          ? null
          : Math.min(left, gap, candidate.amount_cents == null ? left : Number(candidate.amount_cents));
      const paidOn = String(pay?.paid_on || candidate.date || '').slice(0, 10);
      if (
        !pay ||
        gap == null ||
        gap <= 0 ||
        !Number.isFinite(left) ||
        left <= 0 ||
        amount == null ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(paidOn)
      ) {
        markSaleUnlinkedReview(bookingId);
        setToast('This receipt is already fully allocated. A second receipt is not created.');
        return;
      }
      setBookingMatchSeed(null);
      setLinkAllocateSeed({
        payment_id: String(pay.id),
        booking_id: bookingId,
        amount_cents: Math.trunc(amount),
        source_id: candidate.id,
        date: paidOn,
      });
      setBookingDetailTab('payments');
      void openRecord('booking', bookingId);
      return;
    }
    const source = linkCandidateMatchSource(candidate);
    const suggestion = source ? buildMatchQueue([source], matchBookings)[0] : null;
    if (!suggestion || !matchReviewSeed(suggestion)) {
      markSaleUnlinkedReview(bookingId);
      setToast('No source payment, bank line, or owner-confirmed invoice. This row stays in review.');
      return;
    }
    reviewMatchSuggestion(suggestion);
  };
  // Navigation only — never posts.
  const openUnresolvedRow = (row: UnresolvedRow) => {
    const target = row.target;
    if (target.kind === 'booking') {
      setBookingDetailTab(target.tab || 'payments');
      void openRecord('booking', target.booking_id);
      return;
    }
    if (target.kind === 'payment') {
      void openRecord('payment', target.payment_id);
      return;
    }
    if (target.kind === 'credits') go('Credits & points');
    else if (target.kind === 'refunds') go('Refunds');
    else if (target.kind === 'todo') go('To-do');
  };
  /** Payments Money came in mode; optional booking seed (never a second ledger). */
  const openMoneyCameIn = (seed?: MoneyCameInSeed | null) => {
    setSelected(null);
    setDetail(null);
    setFocusPaymentId(null);
    setFocusRefundId(null);
    setPage('Payments');
    setMoneyCameIn(true, seed ?? null);
  };
  const newButton = (label: string, kind: string, defaults: R = {}) =>
    canAction(kind) ? (
      <button className="btn primary" onClick={() => action(kind, defaults)}>
        <Plus size={15} />
        {label}
      </button>
    ) : null;
  let view: React.ReactNode;
  if (selected) {
    if (!detail)
      view = (
        <>
          <button
            className="back"
            onClick={() => {
              setSelected(null);
              setError('');
            }}
          >
            <ChevronLeft size={14} />
            Back to {page}
          </button>
          <Empty>{error || 'Loading record…'}</Empty>
        </>
      );
    else if (selected.type === 'draft') {
      const held = historicalRecordPresentation(detail.entry ?? {}, detail.review);
      const heldSale =
        draftKind({
          summary: detail.entry?.summary,
          historical_status: detail.entry?.itinerary?.historical_reconciliation_status,
        }) === 'voucher_sale';
      view = (
        <>
          <button className="back" onClick={closeRecord}>
            <ChevronLeft size={14} />
            Back to Bookings
          </button>
          {heading(
            heldSale ? 'Voucher sale' : held.route ? `Flight · ${held.route}` : 'Booking details',
            [person(detail.entry?.customer_id), (detail.entry?.confirmations ?? []).join(' · ')]
              .filter(Boolean)
              .join(' · '),
            <Badge tone="amber">Needs review</Badge>,
          )}
          <div className="detail-actions">
            <button
              className="btn"
              onClick={async () => {
                const path = workspaceRecordUrl('draft', detail.id);
                await navigator.clipboard.writeText(`${window.location.origin}${path}`);
                setToast('Draft link copied');
              }}
            >
              <Copy size={13} />
              Copy link
            </button>
          </div>
          <Card title={heldSale ? 'Sale details' : 'Trip details'}>
            <dl className="historical-facts section-body">
              <div>
                <dt>Billed to</dt>
                <dd>{person(detail.entry?.customer_id)}</dd>
              </div>
              {!heldSale && (
                <>
                  <div>
                    <dt>Travelers</dt>
                    <dd>
                      {held.travelers ||
                        (detail.entry?.traveler_ids ?? []).map(person).join(', ') ||
                        'Not yet identified'}
                    </dd>
                  </div>
                  <div>
                    <dt>Route</dt>
                    <dd>{held.route || 'Not yet identified'}</dd>
                  </div>
                  <div>
                    <dt>Flights</dt>
                    <dd>{held.flights || 'Not recorded'}</dd>
                  </div>
                  <div>
                    <dt>Recorded travel dates</dt>
                    <dd>{held.travelDates || 'Not confirmed'}</dd>
                  </div>
                </>
              )}
              <div>
                <dt>{heldSale ? 'Voucher reference' : 'Confirmations / PNRs'}</dt>
                <dd>{(detail.entry?.confirmations ?? []).join(' · ') || 'Not recorded'}</dd>
              </div>
              <div>
                <dt>{heldSale ? 'Sold on' : 'Booked on'}</dt>
                <dd>
                  {held.bookedOn
                    ? `${dateLabel(held.bookedOn)}${held.dateCertainty === 'Approximate' ? ' · Approximate' : ''}`
                    : 'Not confirmed'}
                </dd>
              </div>
            </dl>
          </Card>
          <Card title="Price & payment">
            <dl className="historical-facts section-body">
              <div>
                <dt>Recorded customer price</dt>
                <dd>{held.sale == null ? held.recordedSale || 'Unknown' : money(held.sale)}</dd>
              </div>
              <div>
                <dt>{held.cost == null ? 'Recorded cost · unverified' : 'Confirmed cost'}</dt>
                <dd>{held.cost == null ? held.recordedCost || 'Unknown' : money(held.cost)}</dd>
              </div>
              <div>
                <dt>Customer payment</dt>
                <dd>
                  <Badge tone="amber">{held.paymentStatus}</Badge>
                </dd>
              </div>
              <div>
                <dt>Seller payment</dt>
                <dd>
                  <Badge tone="amber">{held.paymentStatus}</Badge>
                </dd>
              </div>
            </dl>
            <p className="section-body muted">
              Historical amounts are awaiting reconciliation and are not included in posted
              balances.
            </p>
          </Card>
          {s.actor.role === 'OWNER' && detail.review && (
            <HistoricalRecordEditor
              key={detail.id + detail.review.fingerprint}
              record={detail}
              save={async (data, key) => {
                await command('review_resolution', data, key);
                await openRecord('draft', detail.id);
                setToast('Record updated.');
              }}
            />
          )}
          {s.actor.role === 'OWNER' && (
            <details className="card section-body">
              <summary>Original records</summary>
              <p style={{ whiteSpace: 'pre-wrap' }}>{detail.entry?.itinerary?.notes}</p>
              <HistoricalDraftDetails sources={detail.entry?.itinerary?.historical_sources ?? []} />
              <HistoricalSourceDetails
                sources={detail.entry?.itinerary?.historical_sources ?? []}
              />
            </details>
          )}
        </>
      );
    } else if (selected.type === 'historical') {
      const m = detail.mapping;
      view = (
        <>
          <button className="back" onClick={closeRecord}>
            <ChevronLeft size={14} />
            Back to {page}
          </button>
          {heading(
            'Historical booking preparation',
            `${m.source.workbook_title} · ${m.source.tab} · row ${m.source.row}`,
            <Badge tone="amber">{m.status}</Badge>,
          )}
          <Card title={m.facts.customer?.name ?? 'Identity needs review'}>
            <div className="section-body">
              <p>
                {m.facts.route_or_property ?? 'Route / property not confirmed'} ·{' '}
                {(m.facts.confirmations ?? []).join(' · ')}
              </p>
              <p>{m.rationale}</p>
              <p>
                Travel date: {m.facts.travel_on ?? 'Unknown, original text preserved'} · Cost:{' '}
                {m.facts.source_cost_cents === null
                  ? 'Unknown'
                  : `${money(m.facts.source_cost_cents)} (unverified source claim)`}
              </p>
              <p>
                Customer sale:{' '}
                {m.facts.customer_sale_cents === null
                  ? 'Unknown'
                  : `${money(m.facts.customer_sale_cents)} (staged)`}
              </p>
              <p>
                Prepared operational record. No live charge, payment, balance, inventory or profit
                has been posted.
              </p>
            </div>
          </Card>
          <HistoricalSourceDetails sources={detail.sources} />
        </>
      );
    } else if (selected.type === 'booking') {
      if (bookingRevise) {
        // Same page shell as New booking (BookingEntry) — no extra Back/× chrome.
        view = (
          <div className="page-stack booking-revise-route booking-entry-route">
            <CommandForm
              key={bookingRevise.key}
              presentation="page"
              config={bookingRevise}
              state={s}
              onClose={() => {
                // Prompt 25: leave entry shell → Bookings list (not the old Messages View).
                setBookingRevise(null);
                closeRecord();
                go('Bookings');
              }}
              onCreateParty={async (data: R, key: string) => command('party', data, key)}
              onInlineCommand={async (kind: string, data: R, key: string) => {
                const result = await command(kind, data, key);
                if (kind !== 'party') await refresh();
                return result;
              }}
              onSubmit={async (data: R) => {
                const bookingId = String(bookingRevise.defaults.booking_id);
                const depth = data.entry_depth === 'expand' ? 'expand' : 'simple';
                const followups = Array.isArray(data.money_followups)
                  ? data.money_followups
                  : [];
                const {
                  money_followups: _moneyFollowups,
                  entry_depth: _entryDepth,
                  ...reviseBody
                } = data;
                await command('revise', reviseBody, bookingRevise.key);
                for (const step of followups) {
                  const row = step as R;
                  const kind = String(row.kind || '');
                  if (!kind) continue;
                  await command(kind, (row.data ?? {}) as R, crypto.randomUUID());
                }
                await refresh();
                // Same booking, same Simple/Expand. New receipts are already posted,
                // so the re-seed shows them without a trip back to the list.
                await openBookingEntryShell(bookingId, {
                  depth,
                  replaceUrl: true,
                  keepVisible: true,
                });
                setToast('Saved. Linked balances and history updated.');
              }}
            />
          </div>
        );
      } else if (!detail?.booking) {
        view = (
          <>
            <button className="back" onClick={closeRecord}>
              <ChevronLeft size={14} />
              Back
            </button>
            <Empty>Booking details unavailable. Reload, or go back to Bookings.</Empty>
          </>
        );
      } else {
      const primaryTravel = detail.travelComponents?.[0];
      const b = detail.booking,
        c = bks.find((x) => x.id === b.id) ?? b;
      const recordedHistoricalCost = historicalRecordPresentation(b).recordedCost;
      const travelerTags = bookingTravelerTags(
        Array.isArray(detail.travelers) ? detail.travelers : [],
      );
      const openBookingTravelerAdd = () => {
        const match = bookingTravelerPasteMatch({
          paste: bookingTravelerPaste,
          parties,
          linkedIds: travelerTags.map((t) => t.id),
        });
        if (match.message) setToast(match.message);
        if (!canAction('revise')) {
          setError('Edit booking requires permission.');
          return;
        }
        const seed = bookingTravelerAddReviseDefaults(b.id, match.traveler_ids);
        action('revise', { ...b, ...seed });
      };
      const travelersPanel = (
        <div className="detail-section">
          <div className="section-body">
            {travelerTags.length ? (
              <div className="booking-traveler-tags" aria-label="Travelers on this booking">
                {travelerTags.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`booking-traveler-tag${t.cancelled ? ' is-cancelled' : ''}`}
                    onClick={() => openRecord('person', t.id)}
                  >
                    {t.name}
                    {t.cancelled ? ' (cancelled)' : ''}
                  </button>
                ))}
              </div>
            ) : (
              <Empty>No travelers linked yet.</Empty>
            )}
            {canAction('revise') && b.reservation_status !== 'Cancelled' ? (
              <div className="booking-traveler-add">
                <label className="booking-traveler-paste-label">
                  Add travelers
                  <textarea
                    rows={2}
                    value={bookingTravelerPaste}
                    placeholder="Paste a list"
                    onChange={(e) => setBookingTravelerPaste(e.target.value)}
                    onBlur={() => {
                      if (!String(bookingTravelerPaste || '').trim()) return;
                      openBookingTravelerAdd();
                    }}
                  />
                </label>
              </div>
            ) : null}
            <p className="muted booking-traveler-hint">
              Passport, date of birth, frequent flyer numbers are optional and go here, one traveler
              at a time.
            </p>
          </div>
        </div>
      );
      const customerName = person(b.customer_id) || 'Customer';
      const storedRoute = String(primaryTravel?.details?.route || '').trim();
      const summaryText = String(b.summary || '').trim();
      const routeOrStay =
        (storedRoute && !isTravelDateSpan(storedRoute) ? storedRoute : '') ||
        (summaryText && !isTravelDateSpan(summaryText) ? summaryText : '');
      view = (
        <>
          <div className="booking-expanded-head">
            <button type="button" className="back" onClick={closeRecord}>
              <ChevronLeft size={14} />
              Back
            </button>
            <h1 className="booking-expanded-customer">{customerName}</h1>
            <span className="booking-expanded-meta">
              {routeOrStay ? `${b.product || 'Booking'} · ${routeOrStay}` : b.product || 'Booking'}
            </span>
            <div
              className="booking-expanded-depth"
              role="group"
              aria-label="Booking view depth"
            >
              <button
                type="button"
                className="booking-expanded-seg"
                aria-pressed={false}
                disabled={
                  !canAction('revise') ||
                  ((b.reservation_status === 'Traveled' || b.travel_end < today) &&
                    !can('edit_completed_bookings'))
                }
                title="Open Simple booking entry (same shell as New booking)"
                onClick={() =>
                  action('revise', { ...b, booking_id: b.id, entry_depth: 'simple' })
                }
              >
                Simple
              </button>
              <button
                type="button"
                className="booking-expanded-seg on"
                aria-pressed={true}
                disabled={
                  !canAction('revise') ||
                  ((b.reservation_status === 'Traveled' || b.travel_end < today) &&
                    !can('edit_completed_bookings'))
                }
                title="Open Expanded booking entry (same shell as New booking)"
                onClick={() =>
                  action('revise', { ...b, booking_id: b.id, entry_depth: 'expand' })
                }
              >
                Expanded
              </button>
            </div>
          </div>
          {(() => {
            const pair = canBookingProfit
              ? bookingProfitPair({
                  profit: b.profit == null ? null : Number(b.profit),
                  current_profit:
                    b.current_profit == null ? null : Number(b.current_profit),
                  expected_commission:
                    b.expected_commission == null ? null : Number(b.expected_commission),
                  received_commission:
                    b.received_commission == null ? null : Number(b.received_commission),
                  cost_incomplete: b.cost_incomplete,
                  itinerary: b.itinerary,
                })
              : null;
            const incompleteLabel = incompleteProfitReason(b) ?? 'Incomplete';
            const sumItems = bookingMoneySumItems({
              sale: b.sale,
              paid: b.paid,
              funding_cost: b.funding_cost,
              customer_balance: b.customer_balance,
              sale_known: b.itinerary?.sale_known,
              cost_incomplete: supplierCostIncomplete(b),
              profit_cents: pair?.confirmed_cents,
              expected_profit_cents: pair?.expected_cents,
              profit_incomplete: !canBookingProfit || Boolean(pair?.incomplete),
              profit_incomplete_label: incompleteLabel,
              canSale,
              canCosts,
              canProfit: canBookingProfit,
            });
            if (!sumItems.length) return null;
            return (
              <div className="booking-money-sum-wrap">
                <div
                  className="booking-money-sum"
                  aria-label="Booking money summary — Confirmed and Expected profit"
                >
                  {sumItems.map((item) => {
                    const value =
                      item.display === 'Paid'
                        ? 'Paid'
                        : item.display === 'Incomplete' || item.display === '—'
                          ? item.display
                          : item.cents == null
                            ? item.display || 'Incomplete'
                            : money(item.cents);
                    return (
                      <div
                        key={item.id}
                        className={`booking-money-sum-item tone-${item.tone}${
                          item.tone === 'loss' ||
                          (item.id === 'profit' && item.cents != null && item.cents < 0)
                            ? ' is-loss'
                            : ''
                        }`}
                      >
                        <span className="booking-money-sum-label">{item.label}</span>{' '}
                        <strong>{value}</strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
          {(() => {
            const facts = bookingFactsStripItems({
              product: b.product,
              trip_type:
                primaryTravel?.details?.trip_type ||
                b.itinerary?.trip_type ||
                b.itinerary?.operational_entry?.trip_type,
              channel: b.channel,
              // Travel supplier (airline/property) — separate from Booked through.
              // Prefer list row (joined name); fall back to detail enrichment.
              travel_supplier: c.supplier || b.supplier,
              route: primaryTravel?.details?.route || b.itinerary?.route,
              travel_start: b.travel_start,
              travel_end: b.travel_end,
              source_confirmation:
                primaryTravel?.details?.booking_source_confirmation ||
                b.itinerary?.booking_source_confirmation,
              type_confirmation:
                primaryTravel?.details?.primary_reference ||
                primaryTravel?.details?.confirmations ||
                b.itinerary?.primary_reference ||
                b.itinerary?.confirmations ||
                (Array.isArray(b.confirmations) ? b.confirmations : null),
            });
            return (
              <div
                className={
                  facts.some((f) => /return|check-out|drop-off/i.test(f.label))
                    ? 'booking-facts-strip has-return'
                    : 'booking-facts-strip'
                }
                aria-label="Booking facts"
              >
                {facts.map((item) => (
                  <span
                    key={item.id}
                    className={
                      item.incomplete
                        ? 'booking-facts-strip-item is-incomplete is-empty'
                        : 'booking-facts-strip-item'
                    }
                  >
                    <span className="booking-facts-strip-label">{item.label}</span>
                    <b>{item.value}</b>
                  </span>
                ))}
              </div>
            );
          })()}
          {/* Code / Copy after facts — mock is money → facts → tabs (no mid-strip chrome). */}
          <details className="booking-expanded-more muted">
            <summary>
              {b.code}
              {c.confirmations ? ` · ${c.confirmations}` : ''}
              {' · '}
              {reservationStatusLabel(b.reservation_status)}
            </summary>
            <button
              type="button"
              className="btn small ghost"
              onClick={async () => {
                const path = workspaceRecordUrl('booking', b.id);
                await navigator.clipboard.writeText(`${window.location.origin}${path}`);
                setToast('Booking link copied');
              }}
            >
              Copy link
            </button>
          </details>
          {/* Prompt 25: Payments first (same order as New Expand). Messages stay available below. */}
          <div className="booking-expanded-card">
          {(() => {
            const paymentCount = (Array.isArray(detail.allocations) ? detail.allocations : []).filter(
              (r: R) => r.direction === 'customer',
            ).length;
            const travelerCount = (Array.isArray(detail.travelers) ? detail.travelers : []).length;
            const voucherCount = bookingVoucherCreditCount(
              Array.isArray(detail.funding) ? detail.funding : [],
              s.assets,
            );
            const extraCount = bookingExtraTabCount({
              charges: Array.isArray(detail.charges) ? detail.charges : [],
              funding: Array.isArray(detail.funding) ? detail.funding : [],
              tripShared: detail.bookingFamily?.trip_shared_charges ?? [],
            });
            // Prefer this booking's payables from detail (critical boot defers s.referrals).
            const referrerCount = bookingReferrerTabRows(
              [
                ...(Array.isArray(b.commission_payables) ? b.commission_payables : []),
                ...(Array.isArray(s.referrals) ? s.referrals : []),
              ],
              String(b.id),
            ).length;
            const moneyBackCount =
              (Array.isArray(detail.commissions) ? detail.commissions.length : 0) +
              referrerCount;
            const docCount =
              visibleBookingDocuments(b.itinerary?.operational_entry).length +
              bookingStoredFiles(b.itinerary?.operational_entry).length +
              bookingItineraryDrafts(b.itinerary?.operational_entry).length +
              (Array.isArray(detail.notes) ? detail.notes.length : 0);
            const tabCounts: Partial<Record<BookingDetailTabId, number>> = {
              payments: paymentCount,
              costs: (Array.isArray(detail.fundingComponents) ? detail.fundingComponents : []).filter(
                (f: R) => f.booking_id === b.id && !f.reversed,
              ).length,
              travelers: travelerCount,
              vouchers: voucherCount,
              extras: extraCount,
              referrer: referrerCount,
              money_back: moneyBackCount,
              documents: docCount,
            };
            return (
              <div className="booking-detail-tabs" role="tablist" aria-label="Booking sections">
                {BOOKING_DETAIL_TABS.filter((tab) => {
                  // Plan Money Back — hide empty tab when staff lacks commission/refund ACL.
                  if (tab.id === 'money_back') return canCommissions || canRefunds;
                  return true;
                }).map((tab) => {
                  const count = bookingDetailTabCount(tab.id, tabCounts);
                  const on = bookingDetailTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      className={on ? 'booking-detail-tab is-active' : 'booking-detail-tab'}
                      onClick={() => setBookingDetailTab(tab.id)}
                    >
                      {tab.label}
                      {count != null ? <span className="booking-detail-tab-count">{count}</span> : null}
                    </button>
                  );
                })}
              </div>
            );
          })()}
          {bookingDetailTab === 'payments' ? (
          <div className="booking-expanded-tab-body" role="tabpanel" aria-label="Payments">
                {(() => {
                  const payRows = bookingPaymentTabRows(
                    Array.isArray(detail.allocations) ? detail.allocations : [],
                  );
                  const defaultAmt = bookingPaymentInlineDefaultAmount(b.customer_balance);
                  const amountValue = bookingPayDraft.amount || defaultAmt;
                  return (
                    <>
                      <div className="table-wrap booking-payments-table-wrap">
                        <table className="booking-payments-table">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th className="num">Amount</th>
                              <th>Method</th>
                              <th>Reference</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {payRows.length ? (
                              payRows.map((row) => (
                                <tr key={row.id}>
                                  <td>
                                    {row.date
                                      ? dateLabel(row.date)
                                      : 'Not added'}
                                  </td>
                                  <td className="num">
                                    {row.amount_cents == null
                                      ? 'Incomplete'
                                      : money(row.amount_cents)}
                                  </td>
                                  <td>{row.method}</td>
                                  <td>{row.reference || '—'}</td>
                                  <td>
                                    {canPay && row.payment_id ? (
                                      <button
                                        type="button"
                                        className="btn small"
                                        onClick={() =>
                                          action('correct_payment', {
                                            payment_id: row.payment_id,
                                            amount:
                                              row.amount_cents == null
                                                ? undefined
                                                : Number(row.amount_cents) / 100,
                                          })
                                        }
                                      >
                                        Correct
                                      </button>
                                    ) : (
                                      '—'
                                    )}
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={5} className="muted">
                                  No payments yet. Use + Add payment to record a receipt.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                      {canPay && linkAllocateSeed?.booking_id === String(b.id) ? (
                        <div
                          className="booking-payments-inline-mci"
                          data-link-allocate="open"
                          aria-label="Allocate existing receipt"
                        >
                          <p className="muted">{MATCH_PAGE_COPY}</p>
                          <p>
                            This source is already one receipt. Save allocates it to this booking. A
                            second receipt is not created.
                          </p>
                          <div className="heading-actions">
                            <button
                              type="button"
                              className="btn primary"
                              data-link-allocate-save={linkAllocateSeed.source_id}
                              disabled={busy}
                              onClick={async () => {
                                const seed = linkAllocateSeed;
                                const result = await command('allocate', {
                                  payment_id: seed.payment_id,
                                  booking_id: seed.booking_id,
                                  amount: seed.amount_cents,
                                  date: seed.date,
                                  link_source_id: seed.source_id,
                                });
                                setLinkAllocateSeed(null);
                                await refresh();
                                await openRecord('booking', seed.booking_id);
                                setToast(
                                  result?.link_source_replayed
                                    ? 'This source was already allocated. No second receipt.'
                                    : 'Allocated the existing receipt. No second receipt.',
                                );
                              }}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              className="btn"
                              onClick={() => setLinkAllocateSeed(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : null}
                      {canPay && bookingMatchSeed?.booking_id === String(b.id) ? (
                        <div
                          className="booking-payments-inline-mci"
                          data-match-confirm="open"
                          aria-label="Money came in"
                        >
                          <p className="muted">{MATCH_PAGE_COPY}</p>
                          <MoneyCameIn
                            key={`match:${bookingMatchSeed.source_id}:${b.id}`}
                            embeddedOnBooking
                            today={s.today || new Date().toISOString().slice(0, 10)}
                            parties={(s.parties as R[])
                              .filter(
                                (p) =>
                                  p?.id &&
                                  Array.isArray(p.roles) &&
                                  p.roles.includes('customer'),
                              )
                              .map((p) => ({
                                id: String(p.id),
                                name: p.name == null ? null : String(p.name),
                              }))}
                            bookings={bks.map((row: R) => ({
                              id: String(row.id),
                              booked_on: row.booked_on,
                              code: row.code,
                              customer: row.customer,
                              customer_id: row.customer_id,
                              customer_balance: row.customer_balance,
                              confirmation: row.confirmations || row.pnr || null,
                            }))}
                            seed={bookingMatchSeed}
                            methodExtras={(s.payments as R[]).map((p) => p.method)}
                            feeSettings={s.feeSettings}
                            money={money}
                            onCancel={() => setBookingMatchSeed(null)}
                            onSave={async (data) => {
                              const sourceId = bookingMatchSeed.source_id;
                              const result = await command('payment', {
                                party_id: data.party_id,
                                direction: 'customer',
                                amount: data.amount,
                                date: data.date,
                                method: data.method,
                                reference: data.reference,
                                allocations: data.allocations,
                                match_source_id: sourceId,
                                ...(data.customer_card_fee != null
                                  ? { customer_card_fee: data.customer_card_fee }
                                  : {}),
                                ...(data.padova_card_cost != null
                                  ? { padova_card_cost: data.padova_card_cost }
                                  : {}),
                                ...(data.card_fee_splits?.length
                                  ? { card_fee_splits: data.card_fee_splits }
                                  : {}),
                              });
                              setMatchPosted((ids) =>
                                ids.includes(sourceId) ? ids : [...ids, sourceId],
                              );
                              setBookingMatchSeed(null);
                              await refresh();
                              await openRecord('booking', String(b.id));
                              setToast(
                                result?.match_source_replayed
                                  ? 'This bank or ScanPay line was already saved as one receipt.'
                                  : data.allocations.length
                                    ? 'Receipt saved and allocated. Leftover (if any) is customer credit.'
                                    : 'Receipt saved as customer credit — allocate when a booking is ready.',
                              );
                            }}
                          />
                        </div>
                      ) : canPay ? (
                        <div
                          className="booking-payments-inline"
                          aria-label="Add payment on this booking"
                        >
                          <label className="booking-pay-field">
                            <span>Amount $</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              aria-label="Payment amount"
                              value={amountValue}
                              onChange={(e) =>
                                setBookingPayDraft((old) => ({
                                  ...old,
                                  amount: e.target.value,
                                }))
                              }
                            />
                          </label>
                          <label className="booking-pay-field">
                            <span>Method</span>
                            <select
                              aria-label="Payment method"
                              value={bookingPayDraft.method}
                              onChange={(e) =>
                                setBookingPayDraft((old) => ({
                                  ...old,
                                  method: e.target.value,
                                }))
                              }
                            >
                              {PAYMENT_METHODS.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="booking-pay-field">
                            <span>Reference</span>
                            <input
                              type="text"
                              aria-label="Payment reference"
                              placeholder="optional"
                              value={bookingPayDraft.reference}
                              onChange={(e) =>
                                setBookingPayDraft((old) => ({
                                  ...old,
                                  reference: e.target.value,
                                }))
                              }
                            />
                          </label>
                          <button
                            type="button"
                            className="btn primary booking-pay-add"
                            title="Opens Money came in for this booking (receipt + allocate)"
                            onClick={() => {
                              // Plan/mock: full Payments Money came in (receipt + allocate), not a second ledger.
                              openMoneyCameIn({
                                booking_id: String(b.id),
                                party_id: b.customer_id ? String(b.customer_id) : undefined,
                                amount_text: String(amountValue || '').trim() || undefined,
                                method: bookingPayDraft.method || undefined,
                                reference: String(bookingPayDraft.reference || '').trim() || undefined,
                                date:
                                  String(bookingPayDraft.date || s.today || '').trim() || undefined,
                              });
                              setBookingPayDraft({
                                amount: '',
                                method: bookingPayDraft.method,
                                reference: '',
                                date: bookingPayDraft.date || s.today || '',
                              });
                            }}
                          >
                            + Add payment
                          </button>
                        </div>
                      ) : null}
                    </>
                  );
                })()}
                {(() => {
                  const foot = bookingPaymentsFooter({
                    paid: b.paid,
                    customer_balance: b.customer_balance,
                    canSale,
                  });
                  if (!foot) return null;
                  const paidLabel =
                    foot.paid_display === 'Incomplete'
                      ? 'Incomplete'
                      : foot.paid_cents == null
                        ? 'Incomplete'
                        : money(foot.paid_cents);
                  const balanceLabel =
                    foot.balance_display === 'Paid'
                      ? 'Paid'
                      : foot.balance_display === 'Incomplete'
                        ? 'Incomplete'
                        : foot.balance_cents == null
                          ? 'Incomplete'
                          : money(foot.balance_cents);
                  return (
                    <p className="muted booking-payments-footer">
                      Paid <strong>{paidLabel}</strong>
                      {' · '}
                      Balance{' '}
                      <strong className={`booking-payments-balance tone-${foot.balance_tone}`}>
                        {balanceLabel}
                      </strong>
                      . {foot.credit_hint}
                    </p>
                  );
                })()}
                <details className="optional-block booking-payments-plan-more">
                  <summary>Sale, payers &amp; charges</summary>
                  <div className="heading-actions booking-payments-plan-actions">
                  {canPay &&
                    canAction('allocate') &&
                    (() => {
                      const apply = buildApplyHeldCreditDefaults({
                        payments: s.payments,
                        partyId: b.customer_id,
                        bookingId: b.id,
                        bookingBalanceCents: b.customer_balance,
                      });
                      if (!apply) return null;
                      return (
                        <button
                          type="button"
                          className="btn small"
                          title="Apply oldest held customer credit to this booking’s balance"
                          onClick={() =>
                            action('allocate', {
                              payment_id: apply.payment_id,
                              booking_id: apply.booking_id,
                              amount: apply.amount,
                            })
                          }
                        >
                          Apply held credit
                        </button>
                      );
                    })()}
                  {b.itinerary?.sale_known === false && can('edit_customer_charges') && (
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => action('confirm_sale', { booking_id: b.id })}
                    >
                      Set sale price
                    </button>
                  )}
                  {canAction('charge') &&
                    newButton('Adjust charge', 'charge', { booking_id: b.id })}
                  {canAction('authorize_payer') &&
                    newButton('Authorize payer', 'authorize_payer', { booking_id: b.id })}
                  </div>
                <div className="detail-label">Authorized payers</div>
                {(Array.isArray(detail.authorizedPayers) ? detail.authorizedPayers : []).length ===
                0 ? (
                  <p className="muted" style={{ fontSize: 11, marginBottom: 12 }}>
                    {authorizedPayersEmptyHint()}
                  </p>
                ) : (
                  <ul className="plain-list" style={{ marginBottom: 12 }}>
                    {(detail.authorizedPayers as R[]).map((p: R) => (
                      <li key={p.party_id}>
                        <button
                          type="button"
                          className="booking-code"
                          onClick={() => openRecord('person', p.party_id)}
                        >
                          {p.name}
                        </button>
                        {p.reason ? <small> · {p.reason}</small> : null}
                      </li>
                    ))}
                  </ul>
                )}
                {can('view_sale_price') &&
                  (() => {
                    const tax = customerTaxesDisplay({
                      taxes: b.itinerary?.operational_entry?.taxes,
                      saleCents: b.sale,
                    });
                    const taxHint = standingDealNeedsTaxesHint(
                      b.itinerary?.operational_entry?.standing_deals,
                      b.itinerary?.operational_entry?.taxes,
                    );
                    const canEditTaxes = canAction('booking_taxes');
                    if (!tax && !taxHint && !canEditTaxes) return null;
                    return (
                      <div style={{ marginBottom: 12 }}>
                        <div
                          className="detail-label"
                          style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}
                        >
                          <span>Taxes (part of customer price)</span>
                          {canEditTaxes ? (
                            <button
                              type="button"
                              className="btn small ghost"
                              onClick={() =>
                                action('booking_taxes', {
                                  booking_id: b.id,
                                  tax_amount:
                                    tax?.amount_cents != null
                                      ? (tax.amount_cents / 100).toFixed(2)
                                      : '',
                                })
                              }
                            >
                              Edit taxes
                            </button>
                          ) : null}
                        </div>
                        {tax ? (
                          <p style={{ margin: '0 0 4px' }}>
                            <strong>{money(tax.amount_cents)}</strong>
                            <small>
                              {' '}
                              · Included in price
                              {tax.sale_ex_tax_cents != null
                                ? ` · Sale excluding taxes ${money(tax.sale_ex_tax_cents)}`
                                : ''}
                            </small>
                          </p>
                        ) : (
                          <p className="muted" style={{ fontSize: 11, margin: '0 0 4px' }}>
                            Not entered
                          </p>
                        )}
                        {taxHint ? (
                          <p className="note" style={{ fontSize: 11, margin: 0 }}>
                            {taxHint}
                          </p>
                        ) : null}
                      </div>
                    );
                  })()}
                <ul className="plain-list">
                  {(Array.isArray(detail.charges) ? detail.charges : []).map((r: R) => (
                    <li key={r.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>
                        {pretty(r.kind)} <small>· {dateLabel(r.effective_on)}</small>
                      </span>
                      <strong>{money(r.amount)}</strong>
                    </li>
                  ))}
                </ul>
                {can('view_sale_price') &&
                  detail.cardFeeSpread?.has_any &&
                  (() => {
                    const fee = detail.cardFeeSpread as {
                      customer_charged_cents: number | null;
                      padova_cost_cents: number | null;
                      spread_cents: number | null;
                      incomplete: boolean;
                    };
                    return (
                      <div style={{ marginTop: 10 }}>
                        <div className="detail-label">Card fee (separate line)</div>
                        <p style={{ margin: '0 0 4px', fontSize: 12 }}>
                          Customer charged{' '}
                          {fee.customer_charged_cents == null
                            ? 'Unknown'
                            : money(fee.customer_charged_cents)}
                          {' · '}
                          Padova cost{' '}
                          {fee.padova_cost_cents == null
                            ? 'Unknown'
                            : money(fee.padova_cost_cents)}
                          {' · '}
                          Spread{' '}
                          {fee.incomplete || fee.spread_cents == null
                            ? 'Incomplete'
                            : money(fee.spread_cents)}
                        </p>
                        <p className="muted" style={{ fontSize: 11, margin: 0 }}>
                          Difference is Padova profit on the card fee. Unknown stays Incomplete — never
                          $0 invented.
                        </p>
                      </div>
                    );
                  })()}
                {can('view_sale_price') &&
                  detail.retainedCardFee?.visible &&
                  (() => {
                    const fee = detail.retainedCardFee as {
                      retained_cents: number | null;
                      refunded: boolean;
                      incomplete: boolean;
                    };
                    return (
                      <div style={{ marginTop: 10 }}>
                        <div className="detail-label">Retained card fee (after cancel)</div>
                        {fee.refunded ? (
                          <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                            Card fee was refunded to the customer — nothing retained as profit.
                          </p>
                        ) : (
                          <p style={{ margin: 0, fontSize: 12 }}>
                            Padova keeps{' '}
                            <strong>
                              {fee.incomplete || fee.retained_cents == null
                                ? 'Incomplete'
                                : money(fee.retained_cents)}
                            </strong>
                            <small> · Booking profit (not refunded)</small>
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </details>
          </div>
          ) : null}
          {bookingDetailTab === 'costs' ? (
          <div className="detail-section seller-cost-card">
              {canCosts || can('manage_funding') || can('issue_refunds') ? (
                <div className="section-body seller-cost-body">
                  {supplierCostIncomplete(b) && recordedHistoricalCost ? (
                    <p className="muted booking-cost-historical-note">
                      Recorded historical cost {recordedHistoricalCost} — reconciliation pending
                      (Unknown ≠ invent).
                    </p>
                  ) : null}
                  <ul className="plain-list booking-cost-lines">
                    {(Array.isArray(detail.funding) ? detail.funding : []).map((f: R, costIndex: number) => {
                      const linkedAsset = s.assets.find((a: R) => a.id === f.asset_id);
                      const costKind = fundingCostKindLabel({
                        kind: f.kind,
                        asset_kind: linkedAsset?.kind ?? f.asset_kind,
                        notes: f.notes,
                      });
                      const voucherNote = fundingVoucherNote({
                        kind: f.kind,
                        asset_kind: linkedAsset?.kind ?? f.asset_kind,
                        asset_id: f.asset_id,
                        notes: f.notes,
                      });
                      const sellerLabel =
                        f.seller_name ||
                        (f.seller_id ? person(f.seller_id) : null);
                      const inventoryUse = Boolean(
                        f.asset_id &&
                          (linkedAsset?.ownership || f.asset_ownership) === 'Padova' &&
                          f.obligation_amount == null &&
                          f.obligation_remaining == null,
                      );
                      const settlement = fundingCostLineSettlement({
                        cost_cents: f.cost,
                        reversed: f.reversed,
                        asset_id: f.asset_id,
                        inventory_use: inventoryUse,
                        seller_name: sellerLabel,
                        effective_on: f.effective_on,
                        obligation_amount_cents: f.obligation_amount,
                        obligation_remaining_cents: f.obligation_remaining,
                        paid_on: f.paid_on,
                      });
                      const sellerPayDefaults = fundingSellerPayPaymentDefaults({
                        settlement,
                        seller_id: f.seller_id,
                        booking_id: String(b.id),
                        obligation_remaining_cents: f.obligation_remaining,
                      });
                      const costFacts = fundingCostFactItems({
                        kind_label: costKind,
                        effective_on: f.effective_on,
                        seller_name: sellerLabel,
                        program: f.asset || linkedAsset?.name || null,
                        inventory_use: inventoryUse,
                        formatDate: dateLabel,
                      });
                      return (
                      <li key={f.id} className="booking-cost-line">
                        <div className="booking-cost-line-head">
                          <strong>{fundingCostCardTitle(costIndex, costKind)}</strong>
                          <span className="muted booking-cost-on-booking">
                            On this booking{' '}
                            <b>
                              {f.cost == null || !Number.isFinite(Number(f.cost))
                                ? 'Incomplete'
                                : money(f.cost)}
                            </b>
                          </span>
                        </div>
                        {voucherNote && (
                          <Badge tone="amber">{voucherNote}</Badge>
                        )}
                        <Badge tone={fundingSettlementBadgeTone(settlement.status)}>
                          {fundingSettlementSummary(settlement)}
                        </Badge>
                        {f.reversed && (
                          <Badge tone="gray">Reversed · excluded from current cost</Badge>
                        )}
                        <dl className="booking-cost-facts" aria-label="Cost facts">
                          {costFacts.map((item) => (
                            <div key={item.id} className="booking-cost-facts-item">
                              <dt>{item.label}</dt>
                              <dd className={item.incomplete ? 'incomplete' : undefined}>
                                {item.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                        {(() => {
                          const numberRows = fundingCostNumberRows({
                            kind: f.kind,
                            asset_kind: linkedAsset?.kind ?? f.asset_kind,
                            face_amount: f.face_amount,
                            cost_cents: f.cost,
                            unit: f.unit ?? linkedAsset?.unit,
                            asset_balance: f.asset_id
                              ? linkedAsset?.balance ?? null
                              : undefined,
                            asset_remaining_basis_cents: f.asset_id
                              ? linkedAsset?.remaining_basis ?? null
                              : undefined,
                            asset_unit: linkedAsset?.unit ?? f.unit,
                            reversed: f.reversed,
                          });
                          if (!numberRows.length) return null;
                          return (
                            <div className="booking-cost-numbers">
                              <p className="muted booking-cost-numbers-title">The numbers</p>
                              <dl className="booking-cost-numbers-grid">
                                {numberRows.map((row) => (
                                  <div key={row.label} className="booking-cost-numbers-item">
                                    <dt>{row.label}</dt>
                                    <dd>{row.value}</dd>
                                  </div>
                                ))}
                              </dl>
                            </div>
                          );
                        })()}
                        {!f.reversed ? (
                          <div className="booking-cost-seller-pay">
                            <p className="muted booking-cost-seller-pay-title">
                              Paying the seller
                            </p>
                            <div className="booking-cost-seller-pay-row">
                              <span>
                                Status <strong>{settlement.status}</strong>
                                {settlement.paid_to ? ` · ${settlement.paid_to}` : ''}
                              </span>
                              {can('manage_funding') && sellerPayDefaults ? (
                                <button
                                  type="button"
                                  className="btn small"
                                  onClick={() => action('payment', sellerPayDefaults)}
                                >
                                  Pay seller
                                </button>
                              ) : null}
                            </div>
                            <dl
                              className="booking-cost-seller-pay-details"
                              aria-label="Seller payment details"
                            >
                              {fundingSellerPayDetailItems({
                                settlement,
                                obligation_remaining_cents: f.obligation_remaining,
                                paid_amount_cents: f.paid_amount_cents,
                                paid_method: f.paid_method,
                                paid_reference: f.paid_reference,
                                formatMoney: money,
                                formatDate: dateLabel,
                              }).map((item) => (
                                <div key={item.id} className="booking-cost-seller-pay-detail">
                                  <dt>{item.label}</dt>
                                  <dd className={item.incomplete ? 'incomplete' : undefined}>
                                    {item.value}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </div>
                        ) : null}
                      </li>
                      );
                    })}
                  </ul>
                  {(() => {
                    const hasDetail = bookingCostHasDetailLines(
                      Array.isArray(detail.funding) ? detail.funding : [],
                    );
                    const simpleCents = bookingCostSimpleSummaryCents(
                      hasDetail,
                      b.funding_cost,
                      supplierCostIncomplete(b),
                    );
                    if (hasDetail) return null;
                    return (
                      <p className="muted booking-cost-simple-note">
                        {supplierCostIncomplete(b) ? (
                          <>
                            No detail cost lines yet. Cost is Incomplete — add lines only if you
                            want the detail.
                          </>
                        ) : simpleCents != null ? (
                          <>
                            Cost on the simple screen: <strong>{money(simpleCents)}</strong>. No
                            detail lines. Add them only if you want the detail.
                          </>
                        ) : (
                          <>No detail cost lines yet. Add them only if you want the detail.</>
                        )}
                      </p>
                    );
                  })()}
                  {canAction('fund') && b.reservation_status !== 'Cancelled' ? (
                    <div className="booking-cost-quick-adds" role="group" aria-label="Add cost">
                      {BOOKING_COST_QUICK_ADDS.map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          className="btn small"
                          onClick={() =>
                            action('fund', { booking_id: b.id, ...q.fundDefaults })
                          }
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <details className="booking-tab-plan-more">
                    <summary>How booked, more cost actions</summary>
                    <div className="details-grid seller-cost-grid" aria-label="How booked">
                      {bookingHowBookedCostFacts({
                        how_booked: b.itinerary?.operational_entry?.how_booked,
                        hotel_paid_by: b.itinerary?.operational_entry?.hotel_paid_by,
                        gds_commissionable: b.itinerary?.operational_entry?.gds_commissionable,
                        program_rate_name: b.itinerary?.operational_entry?.program_rate_name,
                        program_perks: b.itinerary?.operational_entry?.program_perks,
                        source_profile_name: s.bookingSourceProfiles?.find(
                          (p: R) => p.id === b.itinerary?.operational_entry?.source_profile_id,
                        )?.name,
                        award_program_name: s.programs?.find(
                          (p: R) => p.id === b.itinerary?.operational_entry?.award_program_id,
                        )?.name,
                      }).map((fact) => (
                        <div key={fact.id}>
                          <div className="detail-label">{fact.label}</div>
                          <strong className={fact.incomplete ? 'is-incomplete' : undefined}>
                            {fact.value}
                          </strong>
                        </div>
                      ))}
                    </div>
                    <div className="heading-actions booking-cost-plan-actions">
                      {canAction('fund') &&
                        b.reservation_status !== 'Cancelled' &&
                        newButton('Record cost', 'fund', { booking_id: b.id })}
                      {['Cancelled', 'Refund Pending'].includes(b.reservation_status) &&
                        canAction('cancellation_cost') &&
                        newButton('Add cancellation cost', 'cancellation_cost', {
                          booking_id: b.id,
                        })}
                      {canAction('booking_source_profile_link') &&
                        newButton('Set source profile', 'booking_source_profile_link', {
                          booking_id: b.id,
                        })}
                    </div>
                    {(canAction('fund') ||
                      canAction('sell_asset') ||
                      canAction('cancel') ||
                      canAction('note')) && (
                      <div className="booking-cost-cancel-disposition">
                        <p className="muted booking-cost-cancel-disposition-title">
                          If the booking is cancelled
                        </p>
                        <p className="muted booking-cost-cancel-disposition-hint">
                          Purchase stays in stock at its cost. Pick a next step — amounts stay
                          Incomplete until you enter them (Unknown ≠ $0).
                        </p>
                        <div
                          className="booking-cost-quick-adds"
                          role="group"
                          aria-label="After cancel cost options"
                        >
                          {BOOKING_COST_CANCEL_DISPOSITIONS.map((d) => {
                            const allowed =
                              (d.kind === 'fund' && canAction('fund')) ||
                              (d.kind === 'sell_asset' && canAction('sell_asset')) ||
                              (d.kind === 'cancel' && canAction('cancel')) ||
                              (d.kind === 'note' && canAction('note'));
                            if (!allowed) return null;
                            return (
                              <button
                                key={d.id}
                                type="button"
                                className="btn small"
                                title={d.hint}
                                onClick={() => action(d.kind, d.defaults(String(b.id)))}
                              >
                                {d.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {canCosts &&
                      (b.itinerary?.price_match_history ?? []).map((event: R) => (
                        <div className="note" key={event.id}>
                          <strong>Price match · {event.status}</strong> · {dateLabel(event.date)}
                          {event.request_id && (
                            <>
                              <p>
                                Request ·{' '}
                                {s.bookingSourceProfiles?.find((p: R) => p.id === event.profile_id)
                                  ?.name || 'Profile unknown'}{' '}
                                · Expected{' '}
                                {money(event.expected_credit ?? event.requested_amount ?? 0)} ·
                                Received {money(event.received_amount ?? 0)}
                              </p>
                              {latestCreditRequests(b.itinerary.price_match_history).some(
                                (r) =>
                                  r.id === event.id &&
                                  !['Received', 'Denied', 'Cancelled'].includes(r.status),
                              ) &&
                                can('manage_funding') && (
                                  <button
                                    className="btn small"
                                    onClick={() =>
                                      action('price_match_event', {
                                        ...event,
                                        ...Object.fromEntries(
                                          [
                                            'requested_amount',
                                            'expected_credit',
                                            'approved_amount',
                                            'original_rate',
                                            'final_rate',
                                          ]
                                            .filter((key) => event[key] !== undefined)
                                            .map((key) => [key, (event[key] / 100).toFixed(2)]),
                                        ),
                                        booking_id: b.id,
                                        request_id: event.request_id,
                                        date: s.today,
                                        reason: '',
                                      })
                                    }
                                  >
                                    Update this request
                                  </button>
                                )}
                            </>
                          )}
                          {event.original_rate !== undefined && (
                            <p>
                              Original rate {money(event.original_rate)} · New rate{' '}
                              {money(event.final_rate)}
                            </p>
                          )}
                          {event.amount !== undefined && (
                            <p>Verified generated value {money(event.amount)}</p>
                          )}
                          <p>
                            {event.reference} {event.reason}
                          </p>
                        </div>
                      ))}
                  </details>
                </div>
              ) : (
                <Empty>Financial details require permission.</Empty>
              )}
          </div>
          ) : null}
          {bookingDetailTab === 'travelers' ? travelersPanel : null}
          {bookingDetailTab === 'referrer' ? (
            <div className="detail-section">
              <div className="section-body" data-booking-panel="referrer">
                {(() => {
                  // Detail economics carries this booking's payables; s.referrals is deferred.
                  const referralSource = [
                    ...(Array.isArray(b.commission_payables) ? b.commission_payables : []),
                    ...(Array.isArray(s.referrals) ? s.referrals : []),
                  ];
                  const rows = bookingReferrerTabRows(referralSource, String(b.id));
                  const primary = rows[0] ?? null;
                  const openAddReferrer = () => {
                    if (!canAction('referral') || b.reservation_status === 'Cancelled') {
                      setError('Add referrer requires permission.');
                      return;
                    }
                    action('referral', buildAddReferrerDefaults(b.id));
                  };
                  return (
                    <>
                      <div className="booking-referrer-fields" aria-label="Referrer">
                        <label className="booking-referrer-field">
                          Referrer
                          <input
                            readOnly
                            value={primary?.name ?? ''}
                            placeholder="Off by default"
                            onClick={primary ? undefined : openAddReferrer}
                            onFocus={primary ? undefined : openAddReferrer}
                          />
                        </label>
                        <label className="booking-referrer-field">
                          Share of profit
                          <input
                            readOnly
                            value={primary ? primary.share : ''}
                            placeholder="—"
                            className={primary?.shareIncomplete ? 'is-incomplete' : undefined}
                            onClick={primary ? undefined : openAddReferrer}
                            onFocus={primary ? undefined : openAddReferrer}
                          />
                        </label>
                        <label className="booking-referrer-field">
                          Amount
                          <input
                            readOnly
                            className="booking-referrer-amount"
                            value={
                              !canCommissions
                                ? '—'
                                : !primary
                                  ? ''
                                  : primary.amountCents == null
                                    ? 'Incomplete'
                                    : money(primary.amountCents)
                            }
                            placeholder="—"
                            onClick={primary ? undefined : openAddReferrer}
                            onFocus={primary ? undefined : openAddReferrer}
                          />
                        </label>
                      </div>
                      <p className="muted booking-referrer-hint">
                        Shown in the referrer’s statement. Off by default.
                      </p>
                      {primary ? (
                        <details className="booking-tab-plan-more">
                          <summary>Status and pay</summary>
                          <div className="table-wrap">
                            <table>
                              <thead>
                                <tr>
                                  <th>Referrer</th>
                                  <th>Share of profit</th>
                                  {canCommissions ? <th className="num">Amount</th> : null}
                                  <th>When payable</th>
                                  <th>Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {rows.map((row) => {
                                  const source = referralSource.find(
                                    (r: R) => String(r.id) === row.id,
                                  );
                                  const pay = buildPayReferralPaymentDefaults({
                                    referral_id: row.id,
                                    payable_now: source?.payable_now,
                                    outstanding: source?.outstanding,
                                    today,
                                  });
                                  return (
                                    <tr key={row.id}>
                                      <td>{row.name}</td>
                                      <td className={row.shareIncomplete ? 'muted' : undefined}>
                                        {row.share}
                                      </td>
                                      {canCommissions ? (
                                        <td className="num">
                                          {row.amountCents == null
                                            ? 'Incomplete'
                                            : money(row.amountCents)}
                                        </td>
                                      ) : null}
                                      <td>{row.payableWhen}</td>
                                      <td>
                                        {bookingReferrerStatusLabel(row.status)}
                                        {pay && can('manage_commissions') ? (
                                          <>
                                            {' '}
                                            <button
                                              type="button"
                                              className="btn small"
                                              onClick={() =>
                                                action('pay_referral', {
                                                  referral_id: pay.referral_id,
                                                  amount: pay.amount,
                                                  date: pay.date,
                                                })
                                              }
                                            >
                                              Pay
                                            </button>
                                          </>
                                        ) : null}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                          {canAction('referral') && b.reservation_status !== 'Cancelled' ? (
                            <button
                              type="button"
                              className="btn small"
                              onClick={openAddReferrer}
                            >
                              + Add referrer
                            </button>
                          ) : null}
                        </details>
                      ) : null}
                    </>
                  );
                })()}
              </div>
            </div>
          ) : null}
          {bookingDetailTab === 'money_back' && (canCommissions || canRefunds) ? (
            <div className="detail-section">
              <Card
                title="Money Back"
                action={
                  <>
                    {canAction('commission') &&
                      newButton('Add commission', 'commission', { booking_id: b.id })}
                    {canAction('price_match_event') &&
                      newButton('Add price match', 'price_match_event', {
                        booking_id: b.id,
                        status: 'Pending',
                        ...(b.itinerary?.operational_entry?.source_profile_id
                          ? {
                              profile_id: b.itinerary.operational_entry.source_profile_id,
                            }
                          : {}),
                      })}
                    {canAction('benefit') &&
                      newButton('Price match credit', 'benefit', {
                        booking_id: b.id,
                        ...(b.itinerary?.operational_entry?.source_profile_id
                          ? {
                              profile_id: b.itinerary.operational_entry.source_profile_id,
                            }
                          : {}),
                      })}
                  </>
                }
              >
                <div className="section-body">
                  <p className="money-back-intro">
                    Commissions, price matches, and extra income. A referrer share stays on this
                    list as money out and is added on the Referrer tab. It becomes payable when the
                    commission is confirmed. Unknown stays Unknown.
                  </p>
                  {(() => {
                    const partyName = (id: string | null | undefined) => {
                      if (!id) return 'Unknown';
                      const p = (s.parties ?? []).find((x: R) => x.id === id);
                      return p?.name ? String(p.name) : 'Unknown';
                    };
                    const profileName = (id: string | null | undefined) => {
                      if (!id) return '';
                      const p = (s.bookingSourceProfiles ?? []).find((x: R) => x.id === id);
                      return p?.name ? String(p.name) : '';
                    };
                    const lines = buildMoneyBackLines({
                      bookingId: b.id,
                      operational: b.itinerary?.operational_entry,
                      commissions: s.commissions,
                      referrals: s.referrals,
                      referralPayments: s.referralPayments,
                      priceMatchHistory: b.itinerary?.price_match_history,
                      partyName,
                      profileName,
                    });
                    if (!lines.length) {
                      const empty = bookingCommissionsEmptyMessage({
                        hasRecordedReceivable: false,
                        hasReferral: false,
                        hasRefund: s.refunds.some((r: R) => r.booking_id === b.id),
                        hasExpectedOnBooking: hasExpectedCommissionOnBooking(
                          b.itinerary?.operational_entry,
                        ),
                      });
                      return (
                        <div className="money-back-empty">
                          {empty ? <Empty>{empty}</Empty> : <Empty>No Money Back lines yet.</Empty>}
                        </div>
                      );
                    }
                    return (
                      <div className="money-back-list">
                        {lines.map((line) => {
                          const src = line.source as R;
                          const row = src.row as R | undefined;
                          return (
                            <article
                              key={line.id}
                              className={`money-back-card is-${line.direction} is-${line.status}`}
                            >
                              <div className="money-back-card-main">
                                <div className="money-back-identity">
                                  <div className="money-back-title-row">
                                    <strong>{line.label}</strong>
                                    <span className={`money-back-status is-${line.status}`}>
                                      {moneyBackStatusLabel(line.status)}
                                    </span>
                                    <span className="money-back-dir">
                                      {line.direction === 'in' ? 'In to Padova' : 'Out from Padova'}
                                    </span>
                                    <span
                                      className={`money-back-form is-${line.form}`}
                                      title="Plan: cash remittance or credit to a ledger"
                                    >
                                      {moneyBackFormLabel(line.form)}
                                    </span>
                                    {moneyBackIsAdmCorrection(line.note) ? (
                                      <span
                                        className="money-back-form is-adm"
                                        title="Airline debit memo — earlier remittance was too high"
                                      >
                                        ADM
                                      </span>
                                    ) : null}
                                  </div>
                                  <span className="money-back-party">{line.party}</span>
                                </div>
                                <div className="money-back-metrics">
                                  {line.retainedCents != null &&
                                  line.retainedCents > 0 &&
                                  line.grossCents != null ? (
                                    <>
                                      <div className="money-back-metric">
                                        <span className="detail-label">Gross</span>
                                        <strong>{money(line.grossCents)}</strong>
                                      </div>
                                      <div className="money-back-metric">
                                        <span className="detail-label">Padova net</span>
                                        <strong>
                                          {money(line.grossCents - line.retainedCents)}
                                        </strong>
                                      </div>
                                    </>
                                  ) : null}
                                  {(() => {
                                    const basisLabel = moneyBackAmountBasisLabel(line.amountBasis);
                                    return basisLabel ? (
                                      <div className="money-back-metric">
                                        <span className="detail-label">Amount basis</span>
                                        <strong>{basisLabel}</strong>
                                      </div>
                                    ) : null;
                                  })()}
                                  <div className="money-back-metric">
                                    <span className="detail-label">Expected</span>
                                    <strong>
                                      {line.expectedCents == null
                                        ? 'Unknown'
                                        : money(line.expectedCents)}
                                    </strong>
                                  </div>
                                  {line.kind === 'standing_deal' &&
                                  line.expectedCents == null &&
                                  (() => {
                                    const hint = standingDealUnknownAmountHint(
                                      (line.source as R)?.row ?? line.source,
                                    );
                                    return hint ? (
                                      <p
                                        className="muted"
                                        style={{
                                          fontSize: 11,
                                          margin: '4px 0 0',
                                          gridColumn: '1 / -1',
                                        }}
                                      >
                                        {hint}
                                      </p>
                                    ) : null;
                                  })()}
                                  <div className="money-back-metric">
                                    <span className="detail-label">
                                      {line.direction === 'out' ? 'Paid' : 'Received'}
                                    </span>
                                    <strong
                                      className={
                                        line.receivedCents && line.receivedCents > 0
                                          ? ''
                                          : 'is-empty'
                                      }
                                    >
                                      {line.receivedCents == null
                                        ? '—'
                                        : money(line.receivedCents)}
                                    </strong>
                                  </div>
                                  {line.deductedCents != null && line.deductedCents > 0 ? (
                                    <div className="money-back-metric">
                                      <span className="detail-label">Deducted</span>
                                      <strong>{money(line.deductedCents)}</strong>
                                    </div>
                                  ) : null}
                                </div>
                                {line.retainedCents != null && line.retainedCents > 0 ? (
                                  <p className="muted" style={{ fontSize: 11, marginTop: 6 }}>
                                    Collector keeps {money(line.retainedCents)}
                                    {line.grossCents != null
                                      ? ` of ${money(line.grossCents)} gross`
                                      : ''}
                                    .
                                  </p>
                                ) : null}
                                {(line.expectedOn ||
                                  line.confirmedOn ||
                                  line.receivedOn ||
                                  line.howReceived) && (
                                  <p
                                    className="muted money-back-dates"
                                    style={{ fontSize: 11, marginTop: 6 }}
                                  >
                                    {[
                                      line.expectedOn ? `Expected ${line.expectedOn}` : null,
                                      line.confirmedOn ? `Confirmed ${line.confirmedOn}` : null,
                                      line.receivedOn
                                        ? `${line.direction === 'out' ? 'Paid' : 'Received'} ${line.receivedOn}`
                                        : null,
                                      line.howReceived ? `How ${line.howReceived}` : null,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                )}
                                {line.form === 'credit' &&
                                  (line.creditProfile || line.creditExpiresOn) && (
                                    <p
                                      className="muted money-back-credit-details"
                                      style={{ fontSize: 11, marginTop: 4 }}
                                    >
                                      Credit details:{' '}
                                      {[
                                        line.creditProfile
                                          ? `Profile ${line.creditProfile}`
                                          : null,
                                        line.creditExpiresOn
                                          ? `Expires ${line.creditExpiresOn}`
                                          : null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </p>
                                  )}
                                {line.note ? (
                                  <p
                                    className="muted money-back-note"
                                    style={{ fontSize: 11, marginTop: 4, whiteSpace: 'pre-wrap' }}
                                  >
                                    Note: {line.note}
                                  </p>
                                ) : null}
                              </div>
                              <div className="money-back-card-actions">
                                {line.status !== 'voided' &&
                                line.status !== 'denied' &&
                                line.kind === 'commission_receivable' &&
                                row?.id ? (
                                  (() => {
                                    const due = commissionOutstandingCents({
                                      ...row,
                                      deducted: line.deductedCents ?? 0,
                                    });
                                    // Plan Soon: never show Allocate / Record when left is $0.
                                    const moneyLeft = due > 0 && line.status !== 'received';
                                    return (
                                  <>
                                    {moneyLeft ? (
                                      <>
                                    <button
                                      className="btn small"
                                      disabled={!can('edit_payments')}
                                      onClick={() => {
                                        action('payment', {
                                          direction: 'commission',
                                          party_id: row.collector_id ?? row.payer_id,
                                          amount: (due / 100).toFixed(2),
                                          commission_allocations: [
                                            {
                                              commission_id: row.id,
                                              amount: (due / 100).toFixed(2),
                                            },
                                          ],
                                        });
                                      }}
                                    >
                                      Record receipt
                                    </button>
                                    <button
                                      className="btn small"
                                      onClick={() =>
                                        action('commission_receipt', { commission_id: row.id })
                                      }
                                    >
                                      Allocate existing
                                    </button>
                                      </>
                                    ) : null}
                                    {canAction('deduct_money_back') &&
                                      line.status !== 'received' && (
                                        <button
                                          className="btn small ghost"
                                          onClick={() => {
                                            action('deduct_money_back', {
                                              booking_id: b.id,
                                              target_kind: 'commission',
                                              target_id: row.id,
                                              ...(due > 0
                                                ? { amount: (due / 100).toFixed(2) }
                                                : {}),
                                            });
                                          }}
                                        >
                                          Deduct
                                        </button>
                                      )}
                                  </>
                                    );
                                  })()
                                ) : null}
                                {line.status !== 'voided' && line.kind === 'commission_expected' ? (
                                  <button
                                    className="btn small"
                                    disabled={!canAction('commission')}
                                    onClick={() => {
                                      const which =
                                        src.kind === 'expected_secondary'
                                          ? 'secondary'
                                          : 'primary';
                                      const op = b.itinerary?.operational_entry;
                                      action(
                                        'commission',
                                        buildConfirmCommissionDefaults({
                                          bookingId: b.id,
                                          which,
                                          commission: op?.commission,
                                          secondary_commission: op?.secondary_commission,
                                        }),
                                      );
                                    }}
                                  >
                                    Confirm
                                  </button>
                                ) : null}
                                {line.status !== 'voided' &&
                                line.kind === 'referral_payable' &&
                                row?.id ? (
                                  <>
                                    <button
                                      className="btn small"
                                      disabled={
                                        !can('manage_commissions') || !(row.payable_now > 0)
                                      }
                                      onClick={() => {
                                        const seeded = buildPayReferralPaymentDefaults({
                                          referral_id: row.id,
                                          payable_now: row.payable_now,
                                          outstanding: row.outstanding,
                                          today,
                                        });
                                        action(
                                          'pay_referral',
                                          seeded
                                            ? {
                                                referral_id: seeded.referral_id,
                                                amount: seeded.amount,
                                                date: seeded.date,
                                              }
                                            : { referral_id: row.id },
                                        );
                                      }}
                                    >
                                      Mark paid
                                    </button>
                                    {can('manage_commissions') &&
                                      s.payableTermsEnabled &&
                                      row.active !== false && (
                                        <button
                                          className="btn small ghost"
                                          onClick={() =>
                                            action('revise_referral', {
                                              ...row,
                                              referral_id: row.id,
                                              basis:
                                                row.calculation === 'fixed'
                                                  ? 'fixed'
                                                  : 'percentage',
                                            })
                                          }
                                        >
                                          Correct terms
                                        </button>
                                      )}
                                  </>
                                ) : null}
                                {line.status !== 'voided' &&
                                line.status !== 'denied' &&
                                line.status !== 'received' &&
                                line.kind === 'price_match' ? (
                                  <>
                                    <button
                                      className="btn small"
                                      onClick={() =>
                                        action('price_match_event', {
                                          booking_id: b.id,
                                          ...(row?.request_id
                                            ? { request_id: row.request_id }
                                            : {}),
                                        })
                                      }
                                    >
                                      Update price match
                                    </button>
                                    <button
                                      className="btn small ghost"
                                      onClick={() =>
                                        action('price_match_event', {
                                          booking_id: b.id,
                                          status: 'Denied',
                                          reason: 'Issuer denied price match',
                                          ...(row?.request_id
                                            ? { request_id: row.request_id }
                                            : {}),
                                        })
                                      }
                                    >
                                      Mark denied
                                    </button>
                                  </>
                                ) : null}
                                {line.status !== 'voided' &&
                                  line.status !== 'received' &&
                                  line.status !== 'denied' &&
                                  src.target_id &&
                                  (() => {
                                    const target_kind =
                                      src.kind === 'expected_primary'
                                        ? 'expected_primary'
                                        : src.kind === 'expected_secondary'
                                          ? 'expected_secondary'
                                          : src.kind === 'standing_deal'
                                            ? 'standing_deal'
                                            : src.kind === 'commission'
                                              ? 'commission'
                                              : src.kind === 'referral'
                                                ? 'referral'
                                                : 'price_match';
                                    return (
                                      <>
                                        {line.kind !== 'price_match' &&
                                          canAction('deny_money_back') && (
                                            <button
                                              className="btn small ghost"
                                              onClick={() =>
                                                action('deny_money_back', {
                                                  booking_id: b.id,
                                                  target_kind,
                                                  target_id: src.target_id,
                                                })
                                              }
                                            >
                                              Mark denied
                                            </button>
                                          )}
                                        {canAction('void_money_back') && (
                                          <button
                                            className="btn small ghost"
                                            onClick={() =>
                                              action('void_money_back', {
                                                booking_id: b.id,
                                                target_kind,
                                                target_id: src.target_id,
                                              })
                                            }
                                          >
                                            Void
                                          </button>
                                        )}
                                      </>
                                    );
                                  })()}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    );
                  })()}
                  {can('view_sale_price') &&
                    detail.retainedCardFee?.visible &&
                    (() => {
                      const fee = detail.retainedCardFee as {
                        retained_cents: number | null;
                        refunded: boolean;
                        incomplete: boolean;
                      };
                      return (
                        <div style={{ marginBottom: 12 }}>
                          <h4 className="money-back-subhead">Retained card fee</h4>
                          {fee.refunded ? (
                            <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                              Card fee was refunded to the customer — nothing retained as profit.
                            </p>
                          ) : (
                            <p style={{ margin: 0, fontSize: 12 }}>
                              Padova keeps{' '}
                              <strong>
                                {fee.incomplete || fee.retained_cents == null
                                  ? 'Incomplete'
                                  : money(fee.retained_cents)}
                              </strong>
                              <small> · Booking profit (card fee not refunded)</small>
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  {canRefunds &&
                    s.refunds.some((r: R) => r.booking_id === b.id) && (
                      <>
                        <h4 className="money-back-subhead">Refunds (separate from Money Back)</h4>
                        <ul className="plain-list">
                          {s.refunds
                            .filter((r: R) => r.booking_id === b.id)
                            .map((r: R) => (
                              <li key={r.id}>
                                {(() => {
                                  const supplierStatus = supplierRefundStatus({
                                    supplier_expected: r.supplier_expected,
                                    received: r.received,
                                    received_forms: r.received_forms,
                                  });
                                  const supplierOpen =
                                    Number(r.received) < Number(r.supplier_expected);
                                  const customerStatus = customerRefundStatus(r);
                                  const outstandingLabel = refundOutstandingStatusLabel(r);
                                  const chargeback = chargebackStatusLabel(
                                    parseChargebackStatus(r.reason) ||
                                      parseChargebackStatus(r.call_notes_latest),
                                  );
                                  return (
                                    <>
                                      Refund · Status{' '}
                                      <strong className="refund-outstanding-status">
                                        {outstandingLabel}
                                      </strong>
                                      {' · '}
                                      Customer {customerRefundStatusLabel(customerStatus)}
                                      {' · '}
                                      Supplier {supplierRefundStatusLabel(supplierStatus)} ·
                                      Expected {refundValue(r, r.supplier_expected)} · Received{' '}
                                      {refundValue(r, r.received)} · Customer due{' '}
                                      {money(r.customer_due)}{' '}
                                      {chargeback ? <small>{chargeback}</small> : null}
                                      <small>
                                        Supplier return form:{' '}
                                        {r.received_forms || 'Not received'}
                                      </small>
                                      {(() => {
                                        const due = refundFollowUpDueOn(r.due_on);
                                        const urg = refundFollowUpUrgency(due, today);
                                        const label = refundFollowUpUrgencyLabel(urg);
                                        if (!due) return null;
                                        return (
                                          <small>
                                            Follow-up {dateLabel(due)}
                                            {label ? ` · ${label}` : ''}
                                          </small>
                                        );
                                      })()}
                                      {r.call_notes_latest ? (
                                        <small>Call note: {r.call_notes_latest}</small>
                                      ) : null}
                                      <button
                                        className="btn small"
                                        disabled={!canAction('receive_refund') || !supplierOpen}
                                        hidden={!supplierOpen}
                                        onClick={() =>
                                          action('receive_refund', { refund_id: r.id })
                                        }
                                      >
                                        Receive
                                      </button>{' '}
                                      <button
                                        className="btn small"
                                        disabled={!canAction('receive_refund') || !supplierOpen}
                                        hidden={!supplierOpen}
                                        onClick={() =>
                                          action('receive_refund', {
                                            refund_id: r.id,
                                            form: SUPPLIER_REFUND_DENIED_FORM,
                                            amount: Math.max(
                                              0,
                                              Number(r.supplier_expected) - Number(r.received),
                                            ),
                                          })
                                        }
                                      >
                                        Deny supplier
                                      </button>{' '}
                                      <button
                                        className="btn small"
                                        disabled={
                                          !canAction('pay_refund') ||
                                          Number(r.paid) + Number(r.handed_over ?? 0) >=
                                            Number(r.customer_due)
                                        }
                                        hidden={
                                          Number(r.paid) + Number(r.handed_over ?? 0) >=
                                          Number(r.customer_due)
                                        }
                                        onClick={() =>
                                          action('pay_refund', { refund_id: r.id })
                                        }
                                      >
                                        Pay customer
                                      </button>{' '}
                                      <button
                                        className="btn small"
                                        disabled={!canAction('note')}
                                        onClick={() =>
                                          action('note', {
                                            call_note: true,
                                            record_type: 'refund',
                                            record_id: r.id,
                                          })
                                        }
                                      >
                                        Call note
                                      </button>
                                    </>
                                  );
                                })()}
                              </li>
                            ))}
                        </ul>
                      </>
                    )}
                </div>
              </Card>
            </div>
          ) : null}
          {bookingDetailTab === 'extras' ? (
            <div className="detail-section">
              <div className="section-body">
                <p className="muted booking-extras-intro">
                  Seats, bags and other extras are lines on this same booking.
                </p>
                {(() => {
                  const rows = bookingExtraTabRows({
                    charges: Array.isArray(detail.charges) ? detail.charges : [],
                    funding: Array.isArray(detail.funding) ? detail.funding : [],
                    tripShared: detail.bookingFamily?.trip_shared_charges ?? [],
                    canViewSale: canSale,
                    canViewCost: canCosts,
                  });
                  if (!rows.length) {
                    return (
                      <Empty>No extras yet. Add a seat, bag, or other line when needed.</Empty>
                    );
                  }
                  return (
                    <div className="table-wrap">
                      <table className="booking-extras-table">
                        <thead>
                          <tr>
                            <th>What</th>
                            <th className="money">Sale</th>
                            <th className="money">Cost</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row) => (
                            <tr key={row.id}>
                              <td>{row.what}</td>
                              <td className="money">
                                {!canSale
                                  ? '—'
                                  : row.sale_cents == null
                                    ? 'Incomplete'
                                    : money(row.sale_cents)}
                              </td>
                              <td className="money">
                                {!canCosts
                                  ? '—'
                                  : row.cost_cents == null
                                    ? 'Incomplete'
                                    : money(row.cost_cents)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
                {canAction('booking_extra') && b.reservation_status !== 'Cancelled' ? (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() =>
                      action('booking_extra', bookingExtraAddDefaults(b.id, b.supplier_id))
                    }
                  >
                    + Extra
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
          {bookingDetailTab === 'vouchers' ? (
            <div className="detail-section">
              <div className="section-body">
                <p className="muted booking-vouchers-intro">
                  Vouchers or credits used on this booking. Pick one from stock or type a new one.
                </p>
                {(() => {
                  const rows = bookingVoucherCreditRows({
                    funding: Array.isArray(detail.funding) ? detail.funding : [],
                    assets: s.assets,
                    canViewCost: canCosts,
                  });
                  if (!rows.length) {
                    return (
                      <Empty>
                        No vouchers or credits linked on this booking yet. Add one from stock, or
                        open Credits & points for inventory.
                      </Empty>
                    );
                  }
                  return (
                    <div className="table-wrap">
                      <table className="booking-vouchers-table">
                        <thead>
                          <tr>
                            <th>Item</th>
                            <th className="money">Face value</th>
                            <th className="money">Cost to me</th>
                            <th>From</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row) => (
                            <tr
                              key={row.id}
                              className={row.reversed ? 'is-reversed' : undefined}
                            >
                              <td>
                                {row.asset_id ? (
                                  <button
                                    type="button"
                                    className="btn small ghost"
                                    onClick={() => openRecord('asset', row.asset_id!)}
                                  >
                                    {row.item}
                                  </button>
                                ) : (
                                  row.item
                                )}
                                {row.reversed ? <Badge tone="gray">Reversed</Badge> : null}
                              </td>
                              <td className="money">
                                {row.face_cents == null ? 'Incomplete' : money(row.face_cents)}
                              </td>
                              <td className="money">
                                {!canCosts
                                  ? '—'
                                  : row.cost_cents == null
                                    ? 'Incomplete'
                                    : money(row.cost_cents)}
                              </td>
                              <td>{row.from_label}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
                {canAction('fund') && b.reservation_status !== 'Cancelled' ? (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => action('fund', bookingVoucherCreditAddDefaults(b.id))}
                  >
                    + Voucher or credit
                  </button>
                ) : null}
                {canAction('voucherize') ? (
                  <details className="booking-tab-plan-more">
                    <summary>More voucher actions</summary>
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => action('voucherize', { booking_id: b.id })}
                    >
                      Voucherize
                    </button>
                  </details>
                ) : null}
              </div>
            </div>
          ) : null}
          {bookingDetailTab === 'documents' ? (
          <div className="booking-documents-tab">
            {(() => {
              const op = b.itinerary?.operational_entry;
              const docs = visibleBookingDocuments(op);
              const hiddenDocs = hiddenBookingDocuments(op);
              const reloadDocuments = async () => {
                await refresh();
                await openRecord('booking', b.id, { replaceUrl: true, keepTab: true });
              };
              const openCreateInvoice = () => {
                if (!canSale) {
                  setError('Create invoice requires sale permission.');
                  return;
                }
                const customerName = person(b.customer_id);
                setInvoicePreview({
                  customer_id: b.customer_id,
                  preview: buildInvoicePreview({
                    customer_name: customerName,
                    bookings: [
                      {
                        id: b.id,
                        code: b.code,
                        summary: b.summary,
                        product: b.product,
                        sale: b.sale == null ? null : Number(b.sale),
                        taxes: b.taxes == null ? null : Number(b.taxes),
                        charges: Array.isArray(detail.charges) ? detail.charges : [],
                      },
                    ],
                    payment: pickInvoicePaymentReceipt({
                      payments: (s.payments ?? []).filter(
                        (pay: R) => pay.party_id === b.customer_id,
                      ),
                      payment_accounts: s.paymentAccounts ?? [],
                    }),
                  }),
                });
              };
              return (
                <BookingDocumentsPanel
                  mode="saved"
                  historyRows={bookingHistoryRows(
                    Array.isArray(detail.activity) ? detail.activity : [],
                    Array.isArray(detail.notes) ? detail.notes : [],
                  )}
                  formatWhen={dateTimeLabel}
                  busy={busy}
                  canAttach={canAction('booking_attach_file')}
                  canPrepare={canAction('booking_prepare_itinerary')}
                  canCreateInvoice={canSale}
                  files={bookingStoredFiles(op)}
                  itineraryDrafts={bookingItineraryDrafts(op)}
                  invoiceDrafts={
                    Array.isArray(detail.bookingInvoiceDrafts) ? detail.bookingInvoiceDrafts : []
                  }
                  onFileSelected={(file) => {
                    void (async () => {
                      setBusy(true);
                      setError('');
                      try {
                        const body = new FormData();
                        body.set('booking_id', b.id);
                        body.set('file', file);
                        const response = await fetch('/api/booking-files', {
                          method: 'POST',
                          body,
                        });
                        const json = await response.json().catch(() => ({}));
                        if (!response.ok) throw new Error(json.error || 'Could not attach the file');
                        setToast('File attached on this booking.');
                        await reloadDocuments();
                      } catch (e) {
                        setError((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    })();
                  }}
                  onPrepare={() => {
                    void (async () => {
                      setBusy(true);
                      setError('');
                      try {
                        await command('booking_prepare_itinerary', { booking_id: b.id });
                        setToast('Itinerary draft saved. Status Draft.');
                        await reloadDocuments();
                      } catch (e) {
                        setError((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    })();
                  }}
                  onCreateInvoice={openCreateInvoice}
                  documentsListSlot={
                    <>
                      {!docs.length ? null : (
                        <ul className="plain-list">
                          {docs.map((doc) => (
                            <li key={doc.id}>
                              <strong>{doc.label}</strong>
                              <small>
                                {' '}
                                · {bookingDocumentKindLabel(doc.kind)} · {dateLabel(doc.added_on)}
                              </small>
                              {doc.url ? (
                                <div>
                                  <a href={doc.url} target="_blank" rel="noreferrer">
                                    Open link
                                  </a>
                                </div>
                              ) : null}
                              {doc.note ? <small>{doc.note}</small> : null}
                              {canAction('booking_document_hide') ? (
                                <button
                                  type="button"
                                  className="btn small ghost"
                                  style={{ marginTop: 6 }}
                                  disabled={busy}
                                  onClick={() =>
                                    action('booking_document_hide', {
                                      booking_id: b.id,
                                      document_id: doc.id,
                                    })
                                  }
                                >
                                  Hide
                                </button>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      )}
                      {hiddenDocs.length > 0 ? (
                        <p className="muted" style={{ fontSize: 11, marginTop: 12 }}>
                          {hiddenDocs.length} hidden document
                          {hiddenDocs.length === 1 ? '' : 's'} (history kept).
                        </p>
                      ) : null}
                    </>
                  }
                />
              );
            })()}
          <details className="booking-tab-plan-more booking-documents-plan-more">
            <summary>Notes, cancel, related, sources</summary>
            <div className="heading-actions">
              {canAction('booking_change') && b.reservation_status !== 'Cancelled' ? (
                <button
                  type="button"
                  className="btn small"
                  onClick={() =>
                    action('booking_change', {
                      booking_id: b.id,
                      summary: b.summary,
                      travel_start: b.travel_start,
                      travel_end: b.travel_end,
                      supplier_id: b.supplier_id,
                    })
                  }
                >
                  Record change
                </button>
              ) : null}
              <button
                type="button"
                className="btn small"
                onClick={() => action('note', { record_type: 'booking', record_id: b.id })}
              >
                Add note
              </button>
              {canAction('cancel') ? (
                <button
                  type="button"
                  className="btn small danger"
                  onClick={() => action('cancel', { booking_id: b.id })}
                >
                  Cancel
                </button>
              ) : null}
            </div>
            {s.fulfillmentEnabled ? (
            <details className="booking-tab-plan-more">
              <summary>Travel & payment details</summary>
            <div className="detail-section">
              <div className="heading-actions">
                {newButton('Add flight / stay', 'travel_component', {
                  booking_id: b.id,
                  travel_start: b.travel_start,
                  travel_end: b.travel_end,
                })}
                {can('manage_funding') &&
                  newButton('Add cost / payment', 'fulfill', {
                    booking_id: b.id,
                    unit: 'money',
                  })}
              </div>
                <div className="section-body">
                  {!detail.travelComponents?.length && (
                    <p>
                      Add separate flights, hotel stays or other travel to link their individual
                      fulfillment. Existing booking funding remains intact.
                    </p>
                  )}
                  {(detail.travelComponents ?? []).map((t: R) => (
                    <article className="travel-detail-card" key={t.id}>
                      <header className="travel-detail-head">
                        <div className="travel-detail-title-block">
                          <div className="travel-detail-kicker">
                            <span className="travel-detail-product">{t.product}</span>
                            <Badge
                              tone={
                                t.status === 'Cancelled'
                                  ? 'red'
                                  : t.status === 'Refund Pending'
                                    ? 'amber'
                                    : 'green'
                              }
                            >
                              {reservationStatusLabel(t.status ?? 'Booked')}
                            </Badge>
                          </div>
                          <h3 className="travel-detail-title">{t.summary}</h3>
                          <p className="travel-detail-subtitle">
                            {[
                              person(t.provider_id),
                              t.channel || 'Channel unknown',
                              t.travel_start && t.travel_end
                                ? `${dateLabel(t.travel_start)} – ${dateLabel(t.travel_end)}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                        {can('operations') && (
                          <button
                            className="btn small ghost travel-detail-edit"
                            onClick={() =>
                              action('revise_travel', {
                                ...t.details,
                                ...t,
                                travel_component_id: t.id,
                                description:
                                  t.product === 'Other'
                                    ? t.details?.description ||
                                      b.itinerary?.operational_entry?.other_description ||
                                      t.summary
                                    : undefined,
                                booking_id: b.id,
                                confirmations: (t.details?.confirmations ?? []).join('\n'),
                                flight_numbers: (t.details?.flight_numbers ?? []).join('\n'),
                                ticket_numbers: (t.details?.ticket_numbers ?? []).join('\n'),
                                booking_source_confirmation: (
                                  t.details?.booking_source_confirmation ?? []
                                ).join('\n'),
                                traveler_ids:
                                  t.details?.traveler_ids ??
                                  (Array.isArray(detail.travelers) ? detail.travelers : [])
                                    .filter((p: R) => p.status !== 'Cancelled')
                                    .map((p: R) => p.id),
                              })
                            }
                          >
                            Edit this travel
                          </button>
                        )}
                      </header>

                      <dl className="travel-detail-facts">
                        {t.details?.confirmations?.length > 0 && (
                          <div>
                            <dt>Confirmation</dt>
                            <dd>{t.details.confirmations.join(' · ')}</dd>
                          </div>
                        )}
                        {t.details?.booking_source_confirmation?.length > 0 && (
                          <div>
                            <dt>Booked Through confirmation</dt>
                            <dd>{t.details.booking_source_confirmation.join(' · ')}</dd>
                          </div>
                        )}
                        {t.details?.traveler_ids?.length > 0 && (
                          <div>
                            <dt>Travelers</dt>
                            <dd>{t.details.traveler_ids.map(person).join(' · ')}</dd>
                          </div>
                        )}
                        {(t.details?.route ||
                          t.details?.hotel ||
                          t.details?.hotel_name ||
                          t.details?.origin ||
                          t.details?.destination) && (
                          <div>
                            <dt>
                              {t.product === 'Flight'
                                ? 'Route'
                                : t.product === 'Hotel'
                                  ? 'Property'
                                  : 'Details'}
                            </dt>
                            <dd>
                              {(t.product === 'Flight' &&
                              t.details.trip_type === 'Multi-City' &&
                              Array.isArray(t.details.segments)
                                ? flightRouteChain(t.details.segments)
                                : '') ||
                                t.details.route ||
                                t.details.hotel ||
                                t.details.hotel_name ||
                                [t.details.origin, t.details.destination]
                                  .filter(Boolean)
                                  .join(' → ')}
                            </dd>
                          </div>
                        )}
                        {t.details?.room_type && (
                          <div>
                            <dt>Room</dt>
                            <dd>{t.details.room_type}</dd>
                          </div>
                        )}
                        {t.details?.flight_numbers?.length > 0 && (
                          <div>
                            <dt>Flights</dt>
                            <dd>
                              {t.details.flight_numbers.join(' · ')}
                              {t.details.cabin ? ` · ${t.details.cabin}` : ''}
                            </dd>
                          </div>
                        )}
                        {t.details?.ticket_numbers?.length > 0 && (
                          <div>
                            <dt>Tickets</dt>
                            <dd>{t.details.ticket_numbers.join(' · ')}</dd>
                          </div>
                        )}
                        {t.acquisition_source_id && (
                          <div>
                            <dt>Purchased From</dt>
                            <dd>{person(t.acquisition_source_id)}</dd>
                          </div>
                        )}
                        {(t.details?.pickup_location || t.details?.dropoff_location) && (
                          <div>
                            <dt>Pickup / drop-off</dt>
                            <dd>
                              {t.details.pickup_location || 'Unknown'} →{' '}
                              {t.details.dropoff_location || 'Unknown'}
                            </dd>
                          </div>
                        )}
                        {(t.details?.departure_local || t.details?.arrival_local) && (
                          <div>
                            <dt>Local times</dt>
                            <dd>
                              {t.details.departure_local ?? 'Unknown'} →{' '}
                              {t.details.arrival_local ?? 'Unknown'}
                            </dd>
                          </div>
                        )}
                        {t.details?.benefits && (
                          <div>
                            <dt>Benefits</dt>
                            <dd>{t.details.benefits}</dd>
                          </div>
                        )}
                        {t.details?.restrictions && (
                          <div>
                            <dt>Restrictions</dt>
                            <dd>{t.details.restrictions}</dd>
                          </div>
                        )}
                      </dl>

                      {t.details?.segments?.length > 0 && (
                        <ul className="travel-detail-segments">
                          {t.details.segments.map((segment: R, i: number) => (
                            <li key={i}>
                              <strong>
                                {segment.origin} → {segment.destination}
                              </strong>
                              <span>
                                {dateLabel(segment.date)}
                                {segment.flight_number ? ` · ${segment.flight_number}` : ''}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {t.details?.provider_references?.map((r: R) => (
                        <p className="travel-detail-note" key={`${r.provider_id}:${r.value}`}>
                          {person(r.provider_id)} · PNR {r.value}
                        </p>
                      ))}
                      {t.details?.reservation_summary &&
                        t.details.reservation_summary !== t.summary && (
                          <p className="travel-detail-note" style={{ whiteSpace: 'pre-wrap' }}>
                            {t.details.reservation_summary}
                          </p>
                        )}

                      {(detail.fulfillments ?? []).filter((f: R) => f.travel_component_id === t.id)
                        .length > 0 && (
                        <div className="travel-detail-costs">
                          <h4>Linked costs / payments</h4>
                          {(detail.fulfillments ?? [])
                            .filter((f: R) => f.travel_component_id === t.id)
                            .map((f: R) => (
                              <div className="travel-cost-row" key={f.id}>
                                <div className="travel-cost-main">
                                  <strong>
                                    {f.role === 'Ancillary' ? 'Extra benefit' : 'Main trip'} ·{' '}
                                    {f.asset_ownership === 'Customer'
                                      ? 'Customer-owned value'
                                      : f.mode}
                                  </strong>
                                  <span>
                                    {f.instrument ??
                                      (f.mode === 'Outside source'
                                        ? (f.terms?.supplied ?? 'Agreed seller price')
                                        : f.mode === 'Owned inventory'
                                          ? 'Owned value'
                                          : f.terms?.operational_kind === 'Customer card'
                                            ? 'Customer direct card'
                                            : 'Cash/Card')}
                                    {f.quantity != null && (
                                      <> · {formatQuantity(f.quantity, f.unit)}</>
                                    )}
                                    {canCosts && <> · Cost {money(f.cost)}</>}
                                  </span>
                                  {f.terms?.mechanism && (
                                    <span>
                                      {f.terms.mechanism} ·{' '}
                                      {f.terms.booked_through ?? 'Booking channel not supplied'}
                                    </span>
                                  )}
                                  {f.terms?.account_holder_id && (
                                    <span>Account holder: {person(f.terms.account_holder_id)}</span>
                                  )}
                                  {canCosts && f.terms?.quoted_rate && (
                                    <span>
                                      Quoted rate: {f.terms.quoted_rate}{' '}
                                      {f.terms.rate_unit ?? '(unit not supplied)'} · Quote only
                                    </span>
                                  )}
                                  {f.terms?.notes && <span>{f.terms.notes}</span>}
                                  {canCosts && f.terms?.portal_price !== undefined && (
                                    <span>
                                      Portal cash price: {money(f.terms.portal_price)}
                                      {f.terms?.reference_price !== undefined
                                        ? ` · Reference: ${money(f.terms.reference_price)}`
                                        : ''}{' '}
                                      · Comparison evidence only
                                    </span>
                                  )}
                                  {canCosts &&
                                    f.terms?.rate_cents_numerator !== undefined &&
                                    f.terms?.rate_points_denominator && (
                                      <span>
                                        Actual redemption quote:{' '}
                                        {money(f.terms.rate_cents_numerator)} for{' '}
                                        {Number(f.terms.rate_points_denominator).toLocaleString()}{' '}
                                        points · No additional revenue
                                      </span>
                                    )}
                                  {f.status !== 'Active' && f.status && (
                                    <Badge tone="gray">{f.status} · original history</Badge>
                                  )}
                                </div>
                                {can('manage_funding') && (!f.status || f.status === 'Active') && (
                                  <details className="travel-corrections">
                                    <summary>Cost actions</summary>
                                    <div className="traveler-record-actions">
                                      <button
                                        className="btn small"
                                        onClick={() =>
                                          action('revise_fulfillment', {
                                            ...f,
                                            ...f.terms,
                                            fulfillment_id: f.id,
                                            booking_id: b.id,
                                            quantity:
                                              f.quantity == null
                                                ? undefined
                                                : f.unit === 'money'
                                                  ? Number(f.quantity) / 100
                                                  : Number(f.quantity),
                                            cost: Number(f.cost) / 100,
                                            portal_price:
                                              f.terms?.portal_price !== undefined
                                                ? Number(f.terms.portal_price) / 100
                                                : undefined,
                                            reference_price:
                                              f.terms?.reference_price !== undefined
                                                ? Number(f.terms.reference_price) / 100
                                                : undefined,
                                            rate_cents_numerator:
                                              f.terms?.rate_cents_numerator !== undefined
                                                ? Number(f.terms.rate_cents_numerator) / 100
                                                : undefined,
                                            confirm_cost: f.terms?.cost_complete ?? true,
                                            settled: false,
                                            cash_method:
                                              (Array.isArray(detail.funding) ? detail.funding : []).find(
                                                (x: R) => x.id === f.funding_component_id,
                                              )?.kind === 'Bank'
                                                ? 'Bank'
                                                : (Array.isArray(detail.funding)
                                                      ? detail.funding
                                                      : []
                                                  ).find((x: R) => x.id === f.funding_component_id)
                                                      ?.kind === 'Cash'
                                                  ? 'Cash'
                                                  : 'Card',
                                          })
                                        }
                                      >
                                        Edit cost / payment
                                      </button>
                                      <button
                                        className="btn small"
                                        onClick={() =>
                                          action('reverse_fulfillment', {
                                            booking_id: b.id,
                                            fulfillment_id: f.id,
                                            edit_version: f.edit_version,
                                          })
                                        }
                                      >
                                        Reverse this cost
                                      </button>
                                    </div>
                                  </details>
                                )}
                              </div>
                            ))}
                        </div>
                      )}

                      <footer className="travel-detail-actions">
                        {can('manage_funding') && (
                          <button
                            className="btn small primary"
                            disabled={t.status === 'Cancelled' || t.status === 'Refund Pending'}
                            title="Canceled travel keeps its history. Use a new component for replacement travel."
                            onClick={() =>
                              action('fulfill', {
                                booking_id: b.id,
                                travel_component_id: t.id,
                                source_id: t.acquisition_source_id,
                                unit: 'money',
                              })
                            }
                          >
                            Record cost / payment
                          </button>
                        )}
                        <details className="travel-corrections travel-more-actions">
                          <summary>More travel actions</summary>
                          <div className="traveler-record-actions">
                            {can('manage_funding') && (
                              <button
                                className="btn small"
                                onClick={() =>
                                  action('link_fulfillment', {
                                    booking_id: b.id,
                                    travel_component_id: t.id,
                                  })
                                }
                              >
                                Link existing cost
                              </button>
                            )}
                            {can('manage_funding') && (
                              <button
                                className="btn small"
                                onClick={() =>
                                  action('confirm_travel_no_cost', {
                                    booking_id: b.id,
                                    travel_component_id: t.id,
                                  })
                                }
                              >
                                Confirm no supplier cost
                              </button>
                            )}
                            {can('issue_refunds') && (
                              <button
                                className="btn small danger"
                                onClick={() => {
                                  const linked = (detail.fulfillments ?? []).filter(
                                    (f: R) =>
                                      f.travel_component_id === t.id &&
                                      (!f.status || f.status === 'Active'),
                                  );
                                  action('cancel', {
                                    booking_id: b.id,
                                    travel_component_id: t.id,
                                    ...(linked.length === 1
                                      ? { funding_component_id: linked[0].funding_component_id }
                                      : {}),
                                  });
                                }}
                              >
                                {t.status === 'Cancelled'
                                  ? 'Add linked refund case'
                                  : 'Cancel this travel'}
                              </button>
                            )}
                            {can('manage_funding') &&
                              ['Cancelled', 'Refund Pending'].includes(t.status) && (
                                <button
                                  className="btn small"
                                  onClick={() =>
                                    action('cancellation_cost', {
                                      booking_id: b.id,
                                      travel_component_id: t.id,
                                    })
                                  }
                                >
                                  Add actual cancellation cost
                                </button>
                              )}
                          </div>
                        </details>
                      </footer>
                    </article>
                  ))}
                </div>
            </div>
            </details>
            ) : null}
            {s.actor.role === 'OWNER' ? (
              <div className="detail-section">
                <HistoricalSourceDetails sources={b.itinerary?.historical_sources ?? []} />
              </div>
            ) : null}
          {detail.bookingRelationsEnabled !== false && (
            <div className="detail-section">
              <Card
                title="Related bookings"
                action={
                  <div className="heading-actions">
                    {canAction('booking_extra') && b.reservation_status !== 'Cancelled' && (
                      <button
                        className="btn small"
                        onClick={() =>
                          action('booking_extra', {
                            booking_id: b.id,
                            category: 'Other',
                            trip_shared: true,
                            date: s.today,
                          })
                        }
                      >
                        Add shared charge
                      </button>
                    )}
                    {canAction('link_booking') && (
                      <button
                        className="btn small"
                        onClick={() =>
                          action('link_booking', {
                            from_booking_id: b.id,
                            booking_id: b.id,
                          })
                        }
                      >
                        Link booking
                      </button>
                    )}
                  </div>
                }
              >
                <div className="section-body">
                  {(detail.bookingRelations ?? []).length ? (
                    <>
                      <ul className="plain-list">
                        {(detail.bookingRelations as R[]).map((edge) => {
                          const peerId =
                            edge.from_booking_id === b.id
                              ? edge.to_booking_id
                              : edge.from_booking_id;
                          const peer = (detail.bookingFamily?.nodes ?? []).find(
                            (n: R) => n.id === peerId,
                          );
                          const peerShort = peer ? bookingShortName(peer) : null;
                          const peerShare = calendarBookingSharePath(peerId);
                          return (
                            <li key={edge.id}>
                              <strong>{edge.kind}</strong>
                              {' · '}
                              <button
                                type="button"
                                className="btn small ghost"
                                onClick={() => openRecord('booking', peerId)}
                              >
                                {peer?.code || String(peerId).slice(0, 8)}
                              </button>
                              {peer?.reservation_status ? (
                                <small> · {reservationStatusLabel(peer.reservation_status)}</small>
                              ) : null}
                              {peerShort ? (
                                <small title={peer?.summary || undefined}> · {peerShort}</small>
                              ) : null}
                              {can('view_sale_price') && (
                                <span className="money">
                                  {' '}
                                  ·{' '}
                                  {peer?.sale_cents == null
                                    ? 'Sale unknown'
                                    : money(peer.sale_cents)}
                                </span>
                              )}
                              {canCosts && (
                                <span className="money">
                                  {' '}
                                  · Cost{' '}
                                  {peer?.funding_cost_cents == null
                                    ? 'unknown'
                                    : money(peer.funding_cost_cents)}
                                </span>
                              )}
                              {edge.note ? <small> · {edge.note}</small> : null}
                              <div className="heading-actions" style={{ marginTop: 6 }}>
                                {peerShare ? (
                                  <button
                                    type="button"
                                    className="btn small ghost"
                                    aria-label="Copy shareable link"
                                    onClick={() => void copyWorkspacePath(peerShare)}
                                  >
                                    Copy link
                                  </button>
                                ) : null}
                                {canAction('unlink_booking') ? (
                                  <button
                                    type="button"
                                    className="btn small ghost"
                                    onClick={() =>
                                      action('unlink_booking', { relation_id: edge.id })
                                    }
                                  >
                                    Remove link
                                  </button>
                                ) : null}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                      {detail.bookingFamily?.nodes?.length > 1 && (
                        <p className="note" style={{ marginTop: 10 }}>
                          Family of {detail.bookingFamily.nodes.length}{' '}
                          {detail.bookingFamily.nodes.length === 1 ? 'booking' : 'bookings'}
                          {can('view_sale_price')
                            ? detail.bookingFamily.combined_incomplete
                              ? ' · Combined sale incomplete (unknown on at least one)'
                              : detail.bookingFamily.combined_sale_cents != null
                                ? ` · Combined sale ${money(detail.bookingFamily.combined_sale_cents)}`
                                : ''
                            : ''}
                          {canCosts
                            ? detail.bookingFamily.combined_cost_incomplete
                              ? ' · Combined cost incomplete (unknown on at least one)'
                              : detail.bookingFamily.combined_cost_cents != null
                                ? ` · Combined cost ${money(detail.bookingFamily.combined_cost_cents)}`
                                : ''
                            : ''}
                          . Money stays on each booking.
                        </p>
                      )}
                    </>
                  ) : (
                    <Empty>
                      No related bookings yet. Link a change, extension, voucher, or same-trip
                      booking. Money stays per booking.
                    </Empty>
                  )}
                  {(detail.bookingFamily?.trip_shared_charges ?? []).length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <div className="detail-label">Trip shared charges</div>
                      <ul className="plain-list">
                        {(detail.bookingFamily.trip_shared_charges as TripSharedCharge[]).map(
                          (c) => (
                          <li key={c.id}>
                            {tripSharedChargeSummary(c)}
                            {c.effective_on ? (
                              <small> · {dateLabel(c.effective_on)}</small>
                            ) : null}
                            {c.note ? <small> · {c.note}</small> : null}
                          </li>
                          ),
                        )}
                      </ul>
                      <small className="muted">
                        Entered once at trip level; money stays on the posting booking.
                      </small>
                    </div>
                  )}
                </div>
              </Card>
            </div>
          )}
          </details>
          {/* booking-documents-tab-end */}
          </div>
          ) : null}
          </div>
          <details className="booking-view-messages muted" style={{ marginTop: 16 }}>
            <summary>Messages</summary>
            <div className="detail-section" style={{ marginTop: 10 }}>
              <MessagesPanel
                connected={Boolean(detail.communication?.connected)}
                messages={
                  Array.isArray(detail.communication?.messages)
                    ? detail.communication.messages
                    : []
                }
                drafts={
                  Array.isArray(detail.communication?.drafts)
                    ? detail.communication.drafts
                    : []
                }
                notes={(Array.isArray(detail.notes) ? detail.notes : []).filter((n: R) =>
                  isInternalCommunicationNote(String(n.body || '')),
                )}
                fixedBookingId={String(b.id)}
                bookingChoices={[
                  {
                    id: String(b.id),
                    label: String(b.code || b.summary || 'This booking'),
                  },
                ]}
                busy={busy}
                onOpenBooking={(id) => void openBookingEntryShell(id, { depth: 'simple' })}
                onLogNote={async (body) => {
                  setBusy(true);
                  setError('');
                  try {
                    const built = buildInternalNote({
                      record_type: 'booking',
                      record_id: String(b.id),
                      body,
                    });
                    await command('note', {
                      record_type: built.record_type,
                      record_id: built.record_id,
                      body: built.body,
                    });
                    setToast('Internal note saved.');
                    await refresh();
                    await openRecord('booking', String(b.id), {
                      replaceUrl: true,
                      keepTab: true,
                    });
                  } catch (err) {
                    setError((err as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
                onSaveDraft={async (bookingId, body) => {
                  setBusy(true);
                  setError('');
                  try {
                    await command('booking_message_draft', {
                      booking_id: bookingId,
                      body,
                    });
                    setToast('Draft saved on this booking.');
                    await refresh();
                    await openRecord('booking', String(b.id), {
                      replaceUrl: true,
                      keepTab: true,
                    });
                  } catch (err) {
                    setError((err as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
                onCreateTask={async (bookingId, title, messageId) => {
                  setBusy(true);
                  setError('');
                  try {
                    const task = taskFromMessage({
                      booking_id: bookingId,
                      title,
                      message_id: messageId,
                    });
                    await command('task', {
                      title: task.title,
                      record_type: task.record_type,
                      record_id: task.record_id,
                      notes: task.notes,
                      priority: task.priority,
                    });
                    setToast('To-do saved on this booking.');
                    await refresh();
                    await openRecord('booking', String(b.id), {
                      replaceUrl: true,
                      keepTab: true,
                    });
                  } catch (err) {
                    setError((err as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </div>
          </details>
        </>
      );
      }
    } else if (selected.type === 'asset') {
      const a = detail.asset;
      const cap1Credit = a.kind === 'Capital One credit';
      const creditVoided = a.credit_status === 'voided' || a.credit_voided;
      const voucherAsset = isVoucherAsset(a.kind);
      const voucherStatus = a.voucher_status as string | null | undefined;
      const voucherTerminal =
        voucherStatus === 'expired' || voucherStatus === 'sold' || voucherStatus === 'used';
      const tradeStatus = parseTradeStatus(a.restrictions);
      const tradeMissing = parseTradeToComplete(a.restrictions);
      const sourceBookingLabel = assetSourceBookingLabel({
        code: detail.source_booking?.code,
        summary: detail.source_booking?.summary,
        id: a.source_booking_id,
      });
      view = (
        <>
          <button className="back" onClick={closeRecord}>
            <ChevronLeft size={14} />
            Back to {page}
          </button>
          {heading(
            a.name,
            `${a.kind} · ${a.issuer} · ${a.ownership}`,
            <>
              {tradeStatus ? (
                <Badge tone="green">{tradeStatusLabel(tradeStatus)}</Badge>
              ) : null}
              {tradeMissing.length ? (
                <Badge tone="amber">To complete</Badge>
              ) : null}
              {cap1Credit && a.credit_status ? (
                <Badge tone={creditVoided ? 'amber' : 'green'}>{a.credit_status}</Badge>
              ) : null}
              {voucherAsset && voucherStatus ? (
                <Badge tone={voucherTerminal ? 'amber' : 'green'}>{voucherStatus}</Badge>
              ) : null}
              <Badge>{a.ownership}</Badge>
            </>,
          )}
          <div className="metrics">
            <Metric
              label="Available quantity / face"
              value={assetQuantity(a, a.balance)}
              foot={
                assetUnit(a) === 'count'
                  ? 'Whole certificates / benefits'
                  : isPoints(a)
                    ? 'Whole points'
                    : 'Monetary travel value'
              }
              icon={Ticket}
            />
            {isPoints(a) &&
              (() => {
                const batch = pointsBatchSummary({
                  remaining: a.balance == null ? null : Number(a.balance),
                  remaining_basis_cents:
                    a.remaining_basis == null ? null : Number(a.remaining_basis),
                  opening:
                    a.opening_quantity == null ? null : Number(a.opening_quantity),
                });
                return (
                  <Metric
                    label="Batch used / rate"
                    value={pointsBatchListLabel(batch, (n) => n.toLocaleString('en-US'))}
                    foot="Plan: cost stays on this batch. Unknown opening or basis stays Incomplete."
                    icon={Coins}
                  />
                );
              })()}
            <Metric
              label="Remaining cost basis"
              value={money(a.remaining_basis)}
              foot="Exact acquisition-lot basis"
              icon={Landmark}
            />
            {cap1Credit && detail.credit_profile ? (
              <Metric
                label="Cap1 profile balance"
                value={
                  detail.credit_profile_balance?.incomplete
                    ? 'Incomplete'
                    : money(detail.credit_profile_balance?.balance_cents)
                }
                foot={`${detail.credit_profile.name}${
                  detail.credit_profile_balance?.credit_count != null
                    ? ` · ${countLabel(detail.credit_profile_balance.credit_count, 'credit')}`
                    : ''
                }`}
                icon={CreditCard}
              />
            ) : null}
          </div>
          {cap1Credit ? (
            <Card title="Cap1 credit">
              <div className="section-body">
                <p>
                  Status: <strong>{a.credit_status || 'Unknown'}</strong>
                  {a.source_booking_id ? (
                    <>
                      {' '}
                      · Source booking: <strong>{sourceBookingLabel || '—'}</strong>
                      <button
                        type="button"
                        className="btn small ghost"
                        style={{ marginLeft: 8 }}
                        onClick={() => openRecord('booking', a.source_booking_id)}
                      >
                        Open booking
                      </button>
                    </>
                  ) : (
                    <> · Source booking missing</>
                  )}
                </p>
                <p>
                  Account profile:{' '}
                  <strong>{detail.credit_profile?.name || 'Not linked'}</strong>
                  {detail.credit_profile?.provider
                    ? ` · ${detail.credit_profile.provider}`
                    : null}
                </p>
              </div>
            </Card>
          ) : null}
          {voucherAsset ? (
            <Card title="Voucher status">
              <div className="section-body">
                <p>
                  Status: <strong>{voucherStatus || 'Unknown'}</strong>
                  <span className="muted">
                    {' '}
                    · Plan: held → partly used → used | sold | expired
                  </span>
                </p>
              </div>
            </Card>
          ) : null}
          <div className="detail-actions">
            <button
              className="btn"
              onClick={async () => {
                const path = workspaceRecordUrl('asset', a.id);
                await navigator.clipboard.writeText(`${window.location.origin}${path}`);
                setToast('Asset link copied');
              }}
            >
              <Copy size={13} />
              Copy link
            </button>
            {!creditVoided && (
              <button className="btn primary" onClick={() => action('fund', { asset_id: a.id })}>
                Use for booking
              </button>
            )}
            {can('manage_assets') && (
              <button
                className="btn"
                onClick={() =>
                  action('revise_asset', {
                    ...a,
                    asset_id: a.id,
                    expiry_rule: parseExpiryRuleFromRestrictions(a.restrictions) || '',
                  })
                }
              >
                Edit asset details
              </button>
            )}
            {!creditVoided && (
              <button className="btn" onClick={() => action('sell_asset', { asset_id: a.id })}>
                Sell asset
              </button>
            )}
            {!creditVoided && (
              <button
                className="btn"
                onClick={() => action('transfer_asset', { sending_asset_id: a.id })}
              >
                Transfer value
              </button>
            )}
            {!creditVoided && (
              <button className="btn" onClick={() => action('convert_asset', { asset_id: a.id })}>
                Convert into new asset
              </button>
            )}
            {can('manage_assets') && canExpireAsset(a) && (
              <button
                className="btn"
                title={expireAssetLossLabel(
                  a.remaining_basis == null ? null : Number(a.remaining_basis),
                  money,
                )}
                onClick={() => action('expire_asset', buildExpireAssetDefaults(a))}
              >
                Expire unused (loss)
              </button>
            )}
            {cap1Credit && can('manage_assets') && !creditVoided && Number(a.balance) > 0 && (
              <button
                className="btn"
                onClick={() => action('void_credit', { asset_id: a.id })}
              >
                Void unused credit
              </button>
            )}
            <button
              className="btn"
              onClick={() => action('pay_asset_purchase', { asset_id: a.id })}
            >
              Pay acquisition cost
            </button>
            <button
              className="btn"
              onClick={() => action('note', { record_type: 'asset', record_id: a.id })}
            >
              Add note
            </button>
          </div>
          {detail.chain?.steps?.length ? (
            <div className="detail-section">
              <Card title="Voucher / credit chain">
                <div className="section-body">
                  {detail.chain.incomplete ? (
                    <p className="note">Some chain amounts are unknown — result is incomplete.</p>
                  ) : null}
                  <ul className="plain-list asset-chain-list">
                    {detail.chain.steps.map((step: R, i: number) => (
                      <li key={`${step.kind}-${i}`}>
                        <strong>{step.label}</strong>
                        {step.date ? <small> · {dateLabel(step.date)}</small> : null}
                        {step.note ? <small> · {step.note}</small> : null}
                        {step.amount_cents != null ? (
                          <span className="money"> · {money(step.amount_cents)}</span>
                        ) : step.kind === 'net' || step.kind === 'price_match' ? (
                          <span className="money"> · Unknown</span>
                        ) : null}
                        <div className="heading-actions" style={{ marginTop: 6 }}>
                          {step.booking_id ? (
                            <button
                              type="button"
                              className="btn small ghost"
                              onClick={() => openRecord('booking', step.booking_id)}
                            >
                              Open booking
                            </button>
                          ) : null}
                          {step.asset_id && step.asset_id !== a.id ? (
                            <button
                              type="button"
                              className="btn small ghost"
                              onClick={() => openRecord('asset', step.asset_id)}
                            >
                              Open asset
                            </button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
            </div>
          ) : null}
          <div className="detail-section">
            <Card title="Asset ledger">
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Movement</th>
                      <th>Booking</th>
                      <th className="money">
                        {assetUnit(a) === 'count'
                          ? 'Certificate count'
                          : isPoints(a)
                            ? 'Points'
                            : 'Face amount (USD)'}
                      </th>
                      <th className="money">Cost basis movement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.movements.map((m: R) => (
                      <tr key={m.id}>
                        <td>{dateLabel(m.effective_on)}</td>
                        <td>
                          {pretty(m.kind)}
                          <small>Lot {m.lot_id.slice(0, 8)}</small>
                        </td>
                        <td>
                          {m.booking_id ? (
                            <button
                              className="booking-code"
                              onClick={() => openRecord('booking', m.booking_id)}
                            >
                              {m.code}
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="money">{assetQuantity(a, m.quantity)}</td>
                        <td className="money">{money(m.basis)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
          <div className="grid-2">
            <Card title="Acquisition lots & sales">
              <div className="section-body">
                <ul className="plain-list">
                  {detail.lots.map((l: R) => (
                    <li key={l.id}>
                      {dateLabel(l.acquired_on)} · {assetQuantity(a, l.quantity)} · Cost{' '}
                      {money(l.cost)}
                      <small style={{ display: 'block', marginTop: 8 }} title={l.id}>
                        Lot {l.id.slice(0, 8)}
                      </small>
                    </li>
                  ))}
                  {detail.sales.map((sale: R) => {
                    const econ = assetSaleEconomics({
                      quantity: sale.quantity,
                      proceeds: sale.proceeds,
                      basis: sale.basis,
                      face_cents: a.kind === 'Voucher' || /voucher/i.test(String(a.kind || ''))
                        ? a.opening ?? a.balance
                        : null,
                    });
                    return (
                      <li key={sale.id}>
                        Sold to {sale.buyer}
                        {econ.quantity != null ? (
                          <>
                            {' · '}
                            {assetQuantity(a, econ.quantity)}
                          </>
                        ) : null}
                        {' · '}
                        Proceeds{' '}
                        {econ.proceeds_cents == null ? 'Unknown' : money(econ.proceeds_cents)}
                        {' · '}
                        Cost{' '}
                        {econ.cost_cents == null ? 'Unknown' : money(econ.cost_cents)}
                        {' · '}
                        {econ.incomplete || econ.gain_loss_cents == null ? (
                          <strong>Incomplete</strong>
                        ) : (
                          <>
                            <strong>
                              {econ.result_label} {money(Math.abs(econ.gain_loss_cents))}
                            </strong>
                            {econ.sold_below_face ? (
                              <small> · sold below face value</small>
                            ) : null}
                          </>
                        )}
                        <small style={{ display: 'block', marginTop: 4 }}>
                          Received {money(sale.received)}
                        </small>
                        {Number(sale.received) < Number(sale.proceeds) && (
                          <button
                            className="btn small"
                            style={{ marginTop: 9 }}
                            onClick={() => action('receive_asset_sale', { sale_id: sale.id })}
                          >
                            Record sale receipt
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Card>
            <Card title="Source & restrictions">
              <div className="section-body">
                <p>
                  {isTravelerLockedVoucher(a)
                    ? voucherLockDisplayLabel(person(a.holder_id))
                    : cap1Credit
                      ? `Holder: ${
                          cap1CreditHolderLabel({
                            holderName: a.holder_id ? person(a.holder_id) : '',
                            profileName: detail.credit_profile?.name,
                          }) || '—'
                        }`
                      : `Holder: ${person(a.holder_id)}`}
                </p>
                <p className="subtitle">Seller: {person(a.seller_id)}</p>
                {pointsOwningAccountLabel(detail.owning_account) ? (
                  <p className="subtitle">
                    Owning account: {pointsOwningAccountLabel(detail.owning_account)}
                  </p>
                ) : /point|mile/i.test(String(a.kind || '')) ? (
                  <p className="subtitle">Owning account: Not linked</p>
                ) : null}
                <p className="subtitle">
                  {a.expires_on ? `Expires ${dateLabel(a.expires_on)}` : 'No expiration recorded'}
                </p>
                {parseExpiryRuleFromRestrictions(a.restrictions) ? (
                  <p className="subtitle">
                    Expiry rule: {parseExpiryRuleFromRestrictions(a.restrictions)}
                  </p>
                ) : null}
                {pointsBatchSourceLabel(
                  parsePointsBatchSourceFromRestrictions(a.restrictions),
                ) ? (
                  <p className="subtitle">
                    Points source:{' '}
                    {pointsBatchSourceLabel(
                      parsePointsBatchSourceFromRestrictions(a.restrictions),
                    )}
                  </p>
                ) : null}
                <p className="subtitle">{a.restrictions || 'No restrictions recorded'}</p>
                {tradeStatus && (
                  <p className="subtitle">
                    Trade status: <strong>{tradeStatusLabel(tradeStatus)}</strong>
                    <span className="muted"> · Plan: offered · agreed · paid · delivered</span>
                  </p>
                )}
                {tradeMissing.length ? (
                  <p className="subtitle">
                    To complete: <strong>{tradeMissing.join(' · ')}</strong>
                    <span className="muted"> · not a warning — layer-1 already saved</span>
                  </p>
                ) : null}
                {a.source_booking_id && (
                  <button
                    className="btn ghost"
                    style={{ marginTop: 15 }}
                    onClick={() => openRecord('booking', a.source_booking_id)}
                  >
                    Source booking{sourceBookingLabel ? `: ${sourceBookingLabel}` : ''}{' '}
                    <ArrowRight size={12} />
                  </button>
                )}
                {detail.notes.map((n: R) => (
                  <div className="note" key={n.id}>
                    {n.body}
                    <button
                      type="button"
                      className="btn small ghost"
                      style={{ marginLeft: 8 }}
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await command('note_hide', { note_id: n.id });
                          await refresh();
                          setToast('Note hidden. Restore from Recently hidden.');
                        } catch (err) {
                          setError((err as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Hide
                    </button>
                  </div>
                ))}
                {(detail.notesHidden ?? []).length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    <h4 className="money-back-subhead">Recently hidden</h4>
                    {(detail.notesHidden as R[]).map((n) => (
                      <div className="note" key={n.id}>
                        <span>{String(n.body || 'Note').slice(0, 80)}</span>
                        <button
                          type="button"
                          className="btn small"
                          style={{ marginLeft: 8 }}
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await command('note_restore', { note_id: n.id });
                              await refresh();
                              setToast('Note restored.');
                            } catch (err) {
                              setError((err as Error).message);
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Restore
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>
        </>
      );
    } else {
      const p = detail.person,
        related = bks.filter(
          (b) =>
            b.customer_id === p.id ||
            (detail.sourceBookingIds ?? []).includes(b.id) ||
            s.travelerLinks.some((t: R) => t.booking_id === b.id && t.person_id === p.id),
        );
      const pp = s.payments.filter((r: R) => r.party_id === p.id && r.direction === 'customer');
      const heldCredit = heldCustomerCreditCents(pp, p.id);
      const isSource =
        p.roles.some((role: string) =>
          ['seller', 'supplier', 'source', 'partner'].includes(role),
        ) || p.kind === 'supplier';
      /** Seller payment / Purchased From — not referral partners alone. */
      const canPayAsSeller = eligibleParty(p, 'seller');
      const sourceRows = detail.sourceStatement ?? [];
      const members = s.relationships.filter((r: R) => r.group_id === p.id || r.person_id === p.id);
      const entries: R[] = (detail.statement ?? []).map((r: R) => ({
        ...r,
        debit: Number(r.debit),
        credit: Number(r.credit),
      }));
      const paySummary =
        (canPay || canSale) && p.roles.includes('customer')
          ? customerPaymentsForParty(
              paymentRows,
              p.id,
              Array.isArray(s.customerPaymentAllocations) ? s.customerPaymentAllocations : [],
              cardFeeCentsByPaymentId(
                Array.isArray(s.customerPaymentCardFees) ? s.customerPaymentCardFees : [],
              ),
            )
          : null;
      const personDupPeers = paySummary
        ? possibleDuplicatePaymentPeers(
            paymentRows.filter((r: R) => r.party_id === p.id && r.direction === 'customer'),
          )
        : null;
      let running = 0;
      view = (
        <>
          <button className="back" onClick={closeRecord}>
            <ChevronLeft size={14} />
            Back to {page}
          </button>
          {heading(
            p.name,
            `${pretty(p.kind)} · ${personContactSubtitle(p)}`,
            <>
              <Badge>{(p.roles ?? []).join(' · ') || p.kind}</Badge>
              {p.kind === 'company' &&
              companyMergedBadgeLabel(companyMergeHistoryLength(p.details)) ? (
                <Badge tone="green">
                  {companyMergedBadgeLabel(companyMergeHistoryLength(p.details))}
                </Badge>
              ) : null}
            </>,
          )}
          {p.kind === 'company' &&
          companyAlsoKnownAsLabel(companySearchAliases(p.details)) ? (
            <p className="company-also-known-as muted">
              {companyAlsoKnownAsLabel(companySearchAliases(p.details))}
            </p>
          ) : null}
          {Array.isArray(p.details?.merge_history) && p.details.merge_history.length > 0 && (
            <p className="note">
              Merged into this record:{' '}
              {(p.details.merge_history as Array<{ merged_name?: string; date?: string }>)
                .map((m) =>
                  m.merged_name
                    ? `${m.merged_name}${m.date ? ` (${m.date})` : ''}`
                    : null,
                )
                .filter(Boolean)
                .join('; ') || 'prior duplicates'}
              .
            </p>
          )}
          {p.roles.includes('referrer') && (
            <p className="note">
              Referrer default share:{' '}
              {formatReferralRateLabel(partyReferralRateBps(p))} of profit (edit profile to
              change; blank stays Unknown).
            </p>
          )}
          {partyStandingDeals(p).length > 0 && (
            <p className="note">
              Standing deals (seed onto matching new bookings):{' '}
              {partyStandingDeals(p)
                .filter((d) => d.active)
                .map((d) => formatStandingDealLabel(d))
                .join('; ') || 'none active'}
              . Cadence ☐ Owner-open — expected Money Back only.
            </p>
          )}
          {p.details?.test_reference_only && (
            <div className="note">
              SOURCE REFERENCE ONLY · No historical balance or transactions loaded. Directory
              names/relationships are not approved live identities.
            </div>
          )}
          <div className="detail-actions person-detail-actions">
            {canAction('edit_party') ? (
              <button
                className="btn primary"
                onClick={() => action('edit_party', editPartyContactDefaults(p))}
              >
                Edit contact
              </button>
            ) : null}
            <button
              className="btn"
              onClick={() =>
                action(
                  'booking',
                  p.roles.includes('customer')
                    ? { customer_id: p.id }
                    : p.roles.includes('traveler')
                      ? { traveler_ids: [p.id] }
                      : p.roles.includes('seller')
                        ? {
                            components: [
                              {
                                type: 'Outside seller',
                                seller_id: p.id,
                                supplied: 'Complete Booking / Ticket',
                                payment_status: 'Unpaid',
                                unit: 'money',
                              },
                            ],
                          }
                        : {},
                )
              }
            >
              <Plus size={14} />
              New booking
            </button>
            {canPay && p.roles.includes('customer') ? (
              <button
                className="btn"
                onClick={() => openMoneyCameIn({ party_id: String(p.id) })}
              >
                Money came in
              </button>
            ) : null}
            {canPay && !p.roles.includes('customer') && !canPayAsSeller ? (
              <button className="btn" onClick={() => action('payment', { party_id: p.id })}>
                Add payment
              </button>
            ) : null}
            {canPayAsSeller && can('manage_funding') ? (
              <button
                className="btn"
                onClick={() => action('payment', { party_id: p.id, direction: 'supplier' })}
              >
                Pay seller / supplier
              </button>
            ) : null}
            <details className="action-menu person-more-actions">
              <summary className="btn">More</summary>
              <div className="action-menu-panel">
                <div className="action-menu-group">
                  <strong>Profile</strong>
                  <button
                    className="btn"
                    onClick={() =>
                      action('edit_party', {
                        ...p,
                        party_id: p.id,
                        roles: p.roles.join(', '),
                        travel_rules: p.details?.travel_rules ?? '',
                        title: 'Edit profile / rules',
                        reason: 'Update profile / rules',
                      })
                    }
                  >
                    Edit profile / rules
                  </button>
                  {(p.kind === 'person' || p.kind === 'company') && canAction('merge_party') ? (
                    <button
                      className="btn"
                      onClick={() =>
                        action('merge_party', {
                          keep_id: p.id,
                          ...(p.kind === 'company' ? { canonical_name: p.name } : {}),
                        })
                      }
                    >
                      {p.kind === 'company'
                        ? 'Merge duplicate into this company'
                        : 'Merge duplicate into this person'}
                    </button>
                  ) : null}
                  <button
                    className="btn"
                    onClick={() =>
                      action(
                        'relationship',
                        p.kind === 'person' ? { person_id: p.id } : { group_id: p.id },
                      )
                    }
                  >
                    Link family / company
                  </button>
                  <button
                    className="btn"
                    onClick={() => action('note', { record_type: 'party', record_id: p.id })}
                  >
                    Add note
                  </button>
                  {p.kind === 'person' && can('view_traveler_sensitive') ? (
                    <button
                      className="btn"
                      onClick={() =>
                        action('traveler', { ...detail.privateData, person_id: p.id })
                      }
                    >
                      Edit traveler details
                    </button>
                  ) : null}
                </div>
                {(canPay && p.roles.includes('customer')) ||
                (can('view_sale_price') &&
                  (p.roles.includes('customer') || entries.length > 0)) ? (
                  <div className="action-menu-group">
                    <strong>Money</strong>
                    {canPay && p.roles.includes('customer') ? (
                      <button
                        className="btn"
                        onClick={() =>
                          openMoneyCameIn({
                            party_id: String(p.id),
                            method: 'Zelle',
                            reference: 'Customer deposit',
                          })
                        }
                        title="Record money held before a booking — leave bookings unticked for customer credit"
                      >
                        Record deposit
                      </button>
                    ) : null}
                    {canPay &&
                    p.roles.includes('customer') &&
                    heldCredit > 0 &&
                    canAction('allocate') ? (
                      <button
                        className="btn"
                        title="Apply oldest held credit to the oldest booking that still owes"
                        onClick={() => {
                          const target = pickBookingForHeldCreditApply(related);
                          if (!target) {
                            setToast('No open booking balance to apply held credit to.');
                            return;
                          }
                          const apply = buildApplyHeldCreditDefaults({
                            payments: s.payments,
                            partyId: p.id,
                            bookingId: target.id,
                            bookingBalanceCents: target.balance_cents,
                          });
                          if (!apply) {
                            setToast('No held credit available to allocate.');
                            return;
                          }
                          action('allocate', {
                            payment_id: apply.payment_id,
                            booking_id: apply.booking_id,
                            amount: apply.amount,
                          });
                        }}
                      >
                        Apply held credit
                      </button>
                    ) : null}
                    {canPay && p.roles.includes('customer') && heldCredit > 0 ? (
                      <button
                        className="btn"
                        onClick={() =>
                          action('return_customer_credit', {
                            party_id: p.id,
                            amount: heldCredit / 100,
                            method: 'Zelle',
                          })
                        }
                      >
                        Return held credit
                      </button>
                    ) : null}
                    {can('view_sale_price') && p.roles.includes('customer') ? (
                      <button
                        className="btn"
                        onClick={() => {
                          const bookings = (detail.invoiceBookings ?? []) as R[];
                          if (!bookings.length) {
                            setToast('No bookings to invoice for this customer yet.');
                            return;
                          }
                          setInvoicePreview({
                            customer_id: p.id,
                            preview: buildInvoicePreview({
                              customer_name: p.name,
                              bookings: bookings.map((b) => ({
                                id: b.id,
                                code: b.code,
                                summary: b.summary,
                                product: b.product,
                                sale: b.sale == null ? null : Number(b.sale),
                                taxes: b.taxes == null ? null : Number(b.taxes),
                                charges: Array.isArray(b.charges) ? b.charges : [],
                              })),
                              payment: pickInvoicePaymentReceipt({
                                payments: (s.payments ?? []).filter(
                                  (pay: R) => pay.party_id === p.id,
                                ),
                                payment_accounts: s.paymentAccounts ?? [],
                              }),
                            }),
                          });
                        }}
                      >
                        Preview invoice
                      </button>
                    ) : null}
                    {can('view_sale_price') &&
                    (p.roles.includes('customer') || entries.length > 0) ? (
                      <button
                        className="btn"
                        onClick={() => {
                          setStatementPreview(
                            buildCustomerStatementPreview({
                              customer_name: p.name,
                              as_of: today,
                              entries: entries.map((r) => ({
                                date: r.date,
                                label: r.label,
                                debit: r.debit,
                                credit: r.credit,
                              })),
                            }),
                          );
                        }}
                      >
                        Preview statement
                      </button>
                    ) : null}
                  </div>
                ) : null}
                <div className="action-menu-group">
                  <strong>Copy</strong>
                  <button
                    className="btn"
                    onClick={async () => {
                      const path = workspaceRecordUrl('person', p.id);
                      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
                      setToast('Person link copied');
                    }}
                  >
                    <Copy size={13} />
                    Copy link
                  </button>
                  <button
                    className="btn"
                    onClick={async () => {
                      const names =
                        p.kind === 'family'
                          ? members
                              .filter((r: R) => r.group_id === p.id)
                              .map((r: R) => person(r.person_id))
                              .join('\n')
                          : p.name;
                      await navigator.clipboard.writeText(names);
                      setToast('Names copied. Sensitive details omitted.');
                    }}
                  >
                    <Copy size={13} />
                    Copy {p.kind === 'family' ? 'family' : 'name'}
                  </button>
                  {detail.privateData ? (
                    <button
                      className="btn"
                      onClick={async () => {
                        const v = detail.privateData;
                        await navigator.clipboard.writeText(
                          `${v.last_name}, ${v.legal_first} ${v.middle_name ?? ''}\n${v.dob ? 'DOB: ' + v.dob + '\n' : ''}${v.ktn ? 'KTN: ' + v.ktn + '\n' : ''}${v.memberships.map((m: R) => `${m.program}: ${m.number}`).join('\n')}`,
                        );
                        setToast('Saved traveler details copied.');
                      }}
                    >
                      <Copy size={13} />
                      Copy booking details (sensitive)
                    </button>
                  ) : null}
                </div>
              </div>
            </details>
          </div>
          <Card title="Account overview" className="person-account-card">
            <div className="section-body person-account-overview">
              <div className="person-account-metrics">
                <div className="person-account-metric">
                  <div className="detail-label">
                    {isSource && !p.roles.includes('customer')
                      ? 'Source balance'
                      : 'Account balance'}
                  </div>
                  <div className="metric-value">
                    {money(
                      isSource && !p.roles.includes('customer')
                        ? canCosts || canAssetBasis
                          ? sourceRows.reduce(
                              (a: number, r: R) => a + Number(r.credit) - Number(r.debit),
                              0,
                            )
                          : undefined
                        : canSale
                          ? entries.reduce((a, r) => a + r.debit - r.credit, 0)
                          : undefined,
                    )}
                  </div>
                </div>
                {p.roles.includes('customer') && canSale
                  ? (() => {
                      const o = partyCustomerOwes(bks, p.id);
                      return (
                        <div className="person-account-metric">
                          <div className="detail-label">Still owes</div>
                          <div
                            className="metric-value"
                            style={{
                              color:
                                o.owed_cents != null && o.owed_cents > 0 ? '#ae8553' : undefined,
                            }}
                          >
                            {customerOwesListLabel(o, money)}
                          </div>
                        </div>
                      );
                    })()
                  : null}
                {p.roles.includes('customer') && canPay ? (
                  <div className="person-account-metric">
                    <div className="detail-label">Held credit</div>
                    <div
                      className="metric-value"
                      style={{ color: heldCredit > 0 ? '#2f6b4f' : undefined }}
                    >
                      {money(heldCredit)}
                    </div>
                  </div>
                ) : null}
              </div>
              {detail.notes.length > 0 || (detail.notesHidden ?? []).length > 0 ? (
                <div className="person-account-notes">
                  {detail.notes.map((n: R) => (
                    <div className="note" key={n.id}>
                      {n.body}
                      <button
                        type="button"
                        className="btn small ghost"
                        style={{ marginLeft: 8 }}
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await command('note_hide', { note_id: n.id });
                            await refresh();
                            setToast('Note hidden. Restore from Recently hidden.');
                          } catch (err) {
                            setError((err as Error).message);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Hide
                      </button>
                    </div>
                  ))}
                  {(detail.notesHidden ?? []).length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      <h4 className="money-back-subhead">Recently hidden</h4>
                      {(detail.notesHidden as R[]).map((n) => (
                        <div className="note" key={n.id}>
                          <span>{String(n.body || 'Note').slice(0, 80)}</span>
                          <button
                            type="button"
                            className="btn small"
                            style={{ marginLeft: 8 }}
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await command('note_restore', { note_id: n.id });
                                await refresh();
                                setToast('Note restored.');
                              } catch (err) {
                                setError((err as Error).message);
                              } finally {
                                setBusy(false);
                              }
                            }}
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </Card>
          {isSource && (canCosts || canAssetBasis) && (
            <Card title="Seller / supplier statement">
              <SourceAccount
                rows={sourceRows}
                payments={s.payments.filter(
                  (r: R) =>
                    r.party_id === p.id && ['supplier', 'asset_purchase'].includes(r.direction),
                )}
                assets={
                  canAssetBasis
                    ? s.assets.filter((a: R) => a.seller_id === p.id && a.ownership === 'Padova')
                    : []
                }
                open={openRecord}
              />
            </Card>
          )}
          <div className="booking-detail-tabs person-detail-tabs" role="tablist" aria-label="Person sections">
            {(
              [
                { id: 'bookings' as const, label: 'Bookings', count: related.length },
                {
                  id: 'payments' as const,
                  label: 'Payments',
                  count: paySummary?.rows.length ?? null,
                  show: Boolean(paySummary),
                },
                { id: 'more' as const, label: 'More', count: null },
              ] as Array<{
                id: 'bookings' | 'payments' | 'more';
                label: string;
                count: number | null;
                show?: boolean;
              }>
            )
              .filter((tab) => tab.show !== false)
              .map((tab) => {
                const on = personDetailTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    className={on ? 'booking-detail-tab is-active' : 'booking-detail-tab'}
                    onClick={() => setPersonDetailTab(tab.id)}
                  >
                    {tab.label}
                    {tab.count != null ? (
                      <span className="booking-detail-tab-count">{tab.count}</span>
                    ) : null}
                  </button>
                );
              })}
          </div>
          {personDetailTab === 'bookings' ? (
            <div className="person-tab-panel" role="tabpanel" aria-label="Bookings">
              <Card className="person-tab-card">
                {bookingTable(related, { layout: 'person' })}
              </Card>
            </div>
          ) : null}
          {personDetailTab === 'payments' && paySummary && personDupPeers ? (
            <div className="person-tab-panel" role="tabpanel" aria-label="Payments">
              <Card
                className="person-tab-card person-payments-card"
                title="Payments"
                count={paySummary.rows.length}
                action={
                  canPay ? (
                    <button
                      type="button"
                      className="btn small primary"
                      onClick={() => openMoneyCameIn({ party_id: String(p.id) })}
                    >
                      Money came in
                    </button>
                  ) : null
                }
              >
                {paySummary.rows.length === 0 ? (
                  <p className="note">
                    No customer receipts yet. Use Money came in for a receipt, then Allocate only
                    when money is left.
                  </p>
                ) : (
                  <>
                    <div className="person-pay-summary" aria-label="Payment totals">
                      <div className="person-pay-stat">
                        <span>Received</span>
                        <strong>
                          {paySummary.received_cents == null
                            ? 'Incomplete'
                            : money(paySummary.received_cents)}
                        </strong>
                      </div>
                      <div className="person-pay-stat">
                        <span>Allocated</span>
                        <strong>
                          {paySummary.allocated_cents == null
                            ? 'Incomplete'
                            : money(paySummary.allocated_cents)}
                        </strong>
                      </div>
                      <div className="person-pay-stat">
                        <span>Left</span>
                        <strong
                          className={
                            paySummary.unallocated_cents != null &&
                            paySummary.unallocated_cents > 0
                              ? 'is-open'
                              : undefined
                          }
                        >
                          {paySummary.unallocated_cents == null
                            ? 'Incomplete'
                            : paySummary.unallocated_cents === 0
                              ? 'Fully allocated'
                              : money(paySummary.unallocated_cents)}
                        </strong>
                      </div>
                      {paySummary.incomplete ? (
                        <p className="person-pay-incomplete">Some amounts Unknown</p>
                      ) : null}
                    </div>
                    <div className="table-wrap person-payments-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Method / reference</th>
                            <th className="money">Amount</th>
                            <th className="money">Left</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {paySummary.rows.map((row) => {
                            const hasLines =
                              row.lines.length > 0 ||
                              (row.card_fee_cents != null && row.card_fee_cents > 0) ||
                              (row.unallocated_cents != null &&
                                row.unallocated_cents > 0 &&
                                row.amount_cents != null &&
                                row.unallocated_cents === row.amount_cents);
                            const leftLabel = paymentUnallocatedColumnLabel(
                              {
                                direction: 'customer',
                                current_amount: row.amount_cents,
                                allocated: row.allocated_cents,
                                commission_allocated: 0,
                              },
                              money,
                            );
                            const leftOpen =
                              row.unallocated_cents != null && row.unallocated_cents > 0;
                            return (
                              <tr key={row.id}>
                                <td className="person-pay-date">
                                  {row.paid_on ? dateLabel(row.paid_on) : '—'}
                                </td>
                                <td>
                                  <div className="person-pay-method">
                                    <strong>{row.method || '—'}</strong>
                                    <small>{row.reference?.trim() || 'No reference'}</small>
                                    {paymentLooksRepeated(row.id, personDupPeers) ? (
                                      <Badge tone="amber">
                                        {paymentLooksRepeatedLabel(
                                          personDupPeers.get(row.id)?.length ?? 0,
                                        )}
                                      </Badge>
                                    ) : null}
                                    {hasLines ? (
                                      <details className="person-pay-lines">
                                        <summary>
                                          {row.lines.length
                                            ? `${row.lines.length} allocation${row.lines.length === 1 ? '' : 's'}`
                                            : 'Allocation details'}
                                        </summary>
                                        {row.lines.length > 0 ||
                                        (row.card_fee_cents != null &&
                                          row.card_fee_cents > 0) ? (
                                          <ul>
                                            {row.card_fee_cents != null &&
                                            row.card_fee_cents > 0 ? (
                                              <li>
                                                Card fee (separate) ·{' '}
                                                {money(row.card_fee_cents)}
                                              </li>
                                            ) : null}
                                            {row.lines.map((line) => (
                                              <li key={line.id}>
                                                <button
                                                  type="button"
                                                  className="linkish"
                                                  onClick={() =>
                                                    openRecord('booking', line.booking_id)
                                                  }
                                                >
                                                  {line.booking_label}
                                                </button>
                                                {' · '}
                                                {line.amount_cents == null
                                                  ? 'Unknown'
                                                  : money(line.amount_cents)}
                                              </li>
                                            ))}
                                            {row.unallocated_cents != null &&
                                            row.unallocated_cents > 0 ? (
                                              <li>
                                                Remainder left · {money(row.unallocated_cents)}
                                              </li>
                                            ) : null}
                                          </ul>
                                        ) : (
                                          <span className="muted">
                                            No booking lines yet · full amount left to allocate
                                          </span>
                                        )}
                                      </details>
                                    ) : null}
                                  </div>
                                </td>
                                <td className="money person-pay-amount">
                                  {row.amount_cents == null
                                    ? 'Unknown'
                                    : money(row.amount_cents)}
                                </td>
                                <td
                                  className={`money person-pay-left${leftOpen ? ' is-open' : ''}`}
                                >
                                  {leftLabel}
                                </td>
                                <td className="person-pay-action">
                                  {canPay && row.status === 'open' ? (
                                    <button
                                      type="button"
                                      className="btn small person-pay-allocate"
                                      onClick={() =>
                                        action('allocate', { payment_id: row.id })
                                      }
                                    >
                                      Allocate
                                    </button>
                                  ) : (
                                    <span className="muted">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </Card>
            </div>
          ) : null}
          {personDetailTab === 'more' ? (
            <div className="person-tab-panel person-more-panel" role="tabpanel" aria-label="More">
              <Card title="Relationships & preferences">
                <div className="section-body">
                  {members.length ? (
                    members.map((r: R) => (
                      <button
                        key={r.id}
                        className="note"
                        style={{ display: 'block', width: '100%', textAlign: 'left' }}
                        onClick={() =>
                          openRecord('person', r.person_id === p.id ? r.group_id : r.person_id)
                        }
                      >
                        {person(r.person_id === p.id ? r.group_id : r.person_id)} · {r.relationship}
                        {r.relationship === 'employee' &&
                          (() => {
                            const employee = parties.find((person) => person.id === r.person_id);
                            const company = parties.find((person) => person.id === r.group_id);
                            const assigned =
                              employee?.details?.company_policies?.[r.group_id] ?? {};
                            const defaults = company?.details?.corporate_policy ?? {};
                            return (
                              <small>
                                Purchasing Tier {assigned.tier ?? defaults.tier ?? 'not assigned'} ·
                                Comfort Level{' '}
                                {assigned.comfort_level ??
                                  defaults.comfort_level ??
                                  'not assigned'}
                              </small>
                            );
                          })()}
                        <ChevronRight size={12} />
                      </button>
                    ))
                  ) : (
                    <p className="muted">No family or company linked.</p>
                  )}
                  {p.details?.corporate_policy && (
                    <p className="note">
                      Company defaults: Purchasing Tier{' '}
                      {p.details.corporate_policy.tier ?? 'not assigned'} · Comfort Level{' '}
                      {p.details.corporate_policy.comfort_level ?? 'not assigned'}.
                    </p>
                  )}
                  {(() => {
                    const extra = Object.entries(p.details ?? {}).filter(
                      ([k]) =>
                        ![
                          'source_provenance',
                          'test_reference_only',
                          'identity_status',
                          'corporate_policy',
                          'company_policies',
                          'merge_history',
                          'merged_into',
                          'merged_at',
                          'merged_by',
                          'merge_reason',
                          'merge_command_id',
                          'standing_deals',
                          'whatsapp',
                          'travel_rules',
                          'referral_rate_bps',
                        ].includes(k),
                    );
                    if (!extra.length) return null;
                    return (
                      <details className="person-detail-fold muted" style={{ marginTop: 12 }}>
                        <summary>More profile fields ({extra.length})</summary>
                        {extra.map(([k, v]) => (
                          <p style={{ fontSize: 12, marginTop: 8 }} key={k}>
                            {pretty(k)}:{' '}
                            {Array.isArray(v)
                              ? v.join(', ')
                              : typeof v === 'object'
                                ? JSON.stringify(v)
                                : String(v)}
                          </p>
                        ))}
                      </details>
                    );
                  })()}
                  {p.details?.source_provenance?.length > 0 && (
                    <details className="person-detail-fold muted" style={{ marginTop: 12 }}>
                      <summary>Source references ({p.details.source_provenance.length})</summary>
                      <p className="muted">
                        Original workbook/tab/row identifiers retained. Not a verified historical
                        account.
                      </p>
                    </details>
                  )}
                  {detail.privateData && (
                    <div className="note">
                      Traveler details protected by sensitive-data permission.
                      <p style={{ marginTop: 10 }}>
                        DOB: {detail.privateData.dob ?? 'Not recorded'} · KTN:{' '}
                        {detail.privateData.ktn ? 'Recorded' : 'Not recorded'}
                      </p>
                      <p style={{ marginTop: 7 }}>
                        Preferences:{' '}
                        {Object.entries(detail.privateData.preferences)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(' · ') || 'None'}
                      </p>
                    </div>
                  )}
                </div>
              </Card>
              {can('view_sale_price') && p.roles.includes('customer') ? (
                <Card
                  title="Invoices"
                  count={(detail.invoiceDrafts ?? []).length}
                >
                  {!detail.invoiceDraftsEnabled ? (
                    <p className="note">
                      Invoice drafts table is not installed yet. Preview still works from More →
                      Preview invoice.
                    </p>
                  ) : (detail.invoiceDrafts ?? []).length === 0 ? (
                    <p className="note">
                      No saved drafts yet. Use More → Preview invoice → Save draft. Nothing is sent
                      automatically.
                    </p>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Created</th>
                            <th>Status</th>
                            <th className="money">Total</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {(detail.invoiceDrafts as R[]).map((inv) => (
                            <tr
                              key={inv.id}
                              id={`invoice-row-${inv.id}`}
                              className={focusInvoiceId === inv.id ? 'is-focused' : undefined}
                            >
                              <td>{dateLabel(String(inv.created_at).slice(0, 10))}</td>
                              <td>
                                {invoiceStatusLabel(inv.status)}
                                {inv.incomplete ? ' · incomplete' : ''}
                              </td>
                              <td className="money">
                                {inv.total_cents == null
                                  ? 'Unknown'
                                  : money(Number(inv.total_cents))}
                              </td>
                              <td className="row-actions">
                                <button
                                  type="button"
                                  className="btn small ghost"
                                  onClick={async () => {
                                    const path = workspaceInvoiceUrl(p.id, inv.id);
                                    await navigator.clipboard.writeText(
                                      `${window.location.origin}${path}`,
                                    );
                                    setFocusInvoiceId(inv.id);
                                    setToast('Invoice link copied');
                                    if (typeof window !== 'undefined') {
                                      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
                                      if (current !== path)
                                        window.history.replaceState(null, '', path);
                                    }
                                  }}
                                >
                                  Copy link
                                </button>
                                {s.actor.role === 'OWNER' && canApproveInvoice(inv.status) && (
                                  <button
                                    type="button"
                                    className="btn ghost"
                                    disabled={busy || invoiceBusy}
                                    onClick={() =>
                                      perform('invoice_approve', { invoice_id: inv.id })
                                    }
                                  >
                                    Mark previewed
                                  </button>
                                )}
                                {s.actor.role === 'OWNER' && canSendInvoiceEmail(inv.status) && (
                                  <button
                                    type="button"
                                    className="btn ghost"
                                    disabled={busy || invoiceBusy}
                                    onClick={async () => {
                                      setInvoiceBusy(true);
                                      try {
                                        const r = await fetch('/api/invoices/send', {
                                          method: 'POST',
                                          headers: { 'Content-Type': 'application/json' },
                                          body: JSON.stringify({
                                            invoice_id: inv.id,
                                            prepare_whatsapp_copy: true,
                                          }),
                                        });
                                        const json = await r.json().catch(() => ({}));
                                        if (!r.ok)
                                          throw new Error(json.error || 'Invoice send failed');
                                        const wa = json.result?.whatsapp_copy;
                                        if (wa) {
                                          try {
                                            await navigator.clipboard.writeText(wa);
                                            setToast(
                                              `Emailed ${json.result.sent_to}. Owner WhatsApp copy on clipboard.`,
                                            );
                                          } catch {
                                            setToast(`Emailed ${json.result.sent_to}.`);
                                          }
                                        } else {
                                          setToast(
                                            `Emailed ${json.result?.sent_to || 'customer'}.`,
                                          );
                                        }
                                        await refresh();
                                        if (selected)
                                          await openRecord(selected.type, selected.id);
                                      } catch (e) {
                                        setError((e as Error).message);
                                      } finally {
                                        setInvoiceBusy(false);
                                      }
                                    }}
                                  >
                                    Email customer
                                  </button>
                                )}
                                {s.actor.role === 'OWNER' && canMarkInvoiceSent(inv.status) && (
                                  <button
                                    type="button"
                                    className="btn ghost"
                                    disabled={busy || invoiceBusy}
                                    onClick={() =>
                                      perform('invoice_mark_sent', {
                                        invoice_id: inv.id,
                                        note: 'Marked sent without system email',
                                      })
                                    }
                                  >
                                    Mark sent (no email)
                                  </button>
                                )}
                                {s.actor.role === 'OWNER' && canSendInvoiceEmail(inv.status) && (
                                  <button
                                    type="button"
                                    className="btn ghost"
                                    disabled={busy || invoiceBusy}
                                    title="Clipboard only — WhatsApp helper never sends"
                                    onClick={async () => {
                                      try {
                                        const preview = {
                                          customer_name: inv.customer_name || p.name,
                                          lines: Array.isArray(inv.lines) ? inv.lines : [],
                                          subtotal_cents:
                                            inv.total_cents == null
                                              ? null
                                              : Number(inv.total_cents),
                                          total_cents:
                                            inv.total_cents == null
                                              ? null
                                              : Number(inv.total_cents),
                                          incomplete: Boolean(inv.incomplete),
                                          payment: null,
                                        } as InvoicePreview;
                                        await navigator.clipboard.writeText(
                                          formatInvoiceWhatsAppOwnerCopy(preview),
                                        );
                                        setToast(
                                          'Owner WhatsApp copy on clipboard (not auto-sent).',
                                        );
                                      } catch (e) {
                                        setError((e as Error).message);
                                      }
                                    }}
                                  >
                                    Copy WhatsApp
                                  </button>
                                )}
                                {s.actor.role === 'OWNER' && canVoidInvoice(inv.status) && (
                                  <button
                                    type="button"
                                    className="btn ghost"
                                    disabled={busy || invoiceBusy}
                                    onClick={() => {
                                      const reason = window.prompt('Void reason (required)');
                                      if (!reason?.trim()) return;
                                      void perform('invoice_void', {
                                        invoice_id: inv.id,
                                        reason: reason.trim(),
                                      });
                                    }}
                                  >
                                    Void
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              ) : null}
              {(p.roles.includes('customer') || !isSource || entries.length > 0) && (
                <Card
                  title="Running customer statement"
                  count={entries.length}
                  action={
                    <div className="heading-actions">
                      {can('view_sale_price') && (
                        <button
                          className="btn ghost"
                          onClick={() =>
                            setStatementPreview(
                              buildCustomerStatementPreview({
                                customer_name: p.name,
                                as_of: today,
                                entries: entries.map((r) => ({
                                  date: r.date,
                                  label: r.label,
                                  debit: r.debit,
                                  credit: r.credit,
                                })),
                              }),
                            )
                          }
                        >
                          Preview
                        </button>
                      )}
                      <button
                        className="btn ghost"
                        onClick={() => downloadCSV(`${p.name}-statement.csv`, entries)}
                      >
                        <Download size={13} />
                        Export CSV
                      </button>
                    </div>
                  }
                >
                  {entries.length === 0 ? (
                    <p className="note">No statement lines yet.</p>
                  ) : (
                    <>
                      <div className="table-wrap person-statement-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Description</th>
                              <th className="money">Charge</th>
                              <th className="money">Payment</th>
                              <th className="money">Balance</th>
                            </tr>
                          </thead>
                          <tbody>
                            {entries.map((r, i) => {
                              running += r.debit - r.credit;
                              return (
                                <tr key={i}>
                                  <td>{dateLabel(r.date)}</td>
                                  <td>{r.label}</td>
                                  <td className="money">{money(r.debit)}</td>
                                  <td className="money">{money(r.credit)}</td>
                                  <td className="money">{money(running)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      <div className="statement-balance">
                        <span>Closing balance</span>
                        <span>{money(canSale ? running : undefined)}</span>
                      </div>
                    </>
                  )}
                </Card>
              )}
              <details className="person-detail-fold muted person-messages-fold">
                <summary>Messages</summary>
                <div className="detail-section" style={{ marginTop: 10 }}>
                  <MessagesPanel
                    connected={Boolean(detail.communication?.connected)}
                    messages={
                      Array.isArray(detail.communication?.messages)
                        ? detail.communication.messages
                        : []
                    }
                    drafts={
                      Array.isArray(detail.communication?.drafts)
                        ? detail.communication.drafts
                        : []
                    }
                    notes={(Array.isArray(detail.notes) ? detail.notes : []).filter((n: R) =>
                      isInternalCommunicationNote(String(n.body || '')),
                    )}
                    bookingChoices={related.map((row: R) => ({
                      id: String(row.id),
                      label: [row.code, row.summary].filter(Boolean).join(' · ') || 'Booking',
                    }))}
                    busy={busy}
                    onOpenBooking={(id) => openRecord('booking', id)}
                    onLogNote={async (body) => {
                      setBusy(true);
                      setError('');
                      try {
                        const built = buildInternalNote({
                          record_type: 'party',
                          record_id: String(p.id),
                          body,
                        });
                        await command('note', {
                          record_type: built.record_type,
                          record_id: built.record_id,
                          body: built.body,
                        });
                        setToast('Internal note saved.');
                        await refresh();
                        await openRecord('person', String(p.id), { replaceUrl: true });
                      } catch (err) {
                        setError((err as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    onSaveDraft={async (bookingId, body) => {
                      setBusy(true);
                      setError('');
                      try {
                        await command('booking_message_draft', { booking_id: bookingId, body });
                        setToast('Draft saved on this booking.');
                        await refresh();
                        await openRecord('person', String(p.id), { replaceUrl: true });
                      } catch (err) {
                        setError((err as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    onCreateTask={async (bookingId, title, messageId) => {
                      setBusy(true);
                      setError('');
                      try {
                        const task = taskFromMessage({
                          booking_id: bookingId,
                          title,
                          message_id: messageId,
                        });
                        await command('task', {
                          title: task.title,
                          record_type: task.record_type,
                          record_id: task.record_id,
                          notes: task.notes,
                          priority: task.priority,
                        });
                        setToast('To-do saved on this booking.');
                        await refresh();
                        await openRecord('person', String(p.id), { replaceUrl: true });
                      } catch (err) {
                        setError((err as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </div>
              </details>
            </div>
          ) : null}
        </>
      );
    }
  } else if (page === 'Partnerships') {
    view = <Partnerships />;
  } else if (page === 'Dashboard') {
    const todoItems = planTodosOpen.slice(0, 8);
    const customStart = dashboardCustomStart || today.slice(0, 8) + '01';
    const customEnd = dashboardCustomEnd || today;
    const sheetSaleCoverage = (s as R).sheetSaleCoverage as
      | {
          live_bookings?: number;
          live_sale_cents?: number;
          live_nonzero?: number;
          live_zero?: number;
          draft_count?: number;
          draft_sale_cents?: number;
          draft_nonzero?: number;
          draft_zero?: number;
          represented_rows?: number;
          represented_sale_cents?: number;
          represented_nonzero?: number;
          represented_zero?: number;
          incomplete_reason?: string | null;
        }
      | null
      | undefined;
    const dashboardAnalytics = buildDashboardAnalytics({
      today,
      preset: dashboardRangePreset,
      customStart,
      customEnd,
      bookings: bks.map((b) => ({
        id: b.id,
        booked_on: b.booked_on,
        created_at: b.created_at,
        sale: b.sale == null ? null : Number(b.sale),
        funding_cost: b.funding_cost == null ? null : Number(b.funding_cost),
        profit: b.profit == null ? null : Number(b.profit),
        expected_commission:
          b.expected_commission == null ? null : Number(b.expected_commission),
        received_commission:
          b.received_commission == null ? null : Number(b.received_commission),
        customer_balance: b.customer_balance == null ? null : Number(b.customer_balance),
        paid: b.paid == null ? null : Number(b.paid),
        product: b.product == null ? null : String(b.product),
        summary: b.summary == null ? null : String(b.summary),
        route:
          b.itinerary?.route == null ? null : String(b.itinerary.route),
        reservation_status: b.reservation_status,
        customer_id: b.customer_id,
        channel: b.channel == null ? null : String(b.channel),
      })),
      payments: paymentRows.map((p: R) => ({
        paid_on: p.paid_on,
        direction: p.direction,
        amount: p.amount == null ? null : Number(p.amount),
        current_amount: p.current_amount == null ? null : Number(p.current_amount),
        allocated: p.allocated == null ? null : Number(p.allocated),
      })),
      parties: parties.map((p: R) => ({
        id: p.id,
        created_at: p.created_at,
        roles: p.roles,
        kind: p.kind,
      })),
      sheetDrafts: sheetSaleCoverage
        ? {
            live_bookings: Number(sheetSaleCoverage.live_bookings ?? 0),
            live_sale_cents: Number(sheetSaleCoverage.live_sale_cents ?? 0),
            live_nonzero: Number(sheetSaleCoverage.live_nonzero ?? 0),
            live_zero: Number(sheetSaleCoverage.live_zero ?? 0),
            draft_count: Number(sheetSaleCoverage.draft_count ?? 0),
            draft_sale_cents: Number(sheetSaleCoverage.draft_sale_cents ?? 0),
            draft_nonzero: Number(sheetSaleCoverage.draft_nonzero ?? 0),
            draft_zero: Number(sheetSaleCoverage.draft_zero ?? 0),
            represented_rows: Number(sheetSaleCoverage.represented_rows ?? 0),
            represented_sale_cents: Number(sheetSaleCoverage.represented_sale_cents ?? 0),
            represented_nonzero: Number(sheetSaleCoverage.represented_nonzero ?? 0),
            represented_zero: Number(sheetSaleCoverage.represented_zero ?? 0),
            incomplete_reason: sheetSaleCoverage.incomplete_reason ?? null,
          }
        : null,
    });
    view = (
      <div className="dashboard-page">
        <header className="dash-hero">
          <div className="dash-hero-copy">
            <p className="dash-hero-eyebrow">Dashboard</p>
            <h1>Business performance</h1>
            <p className="dash-hero-sub">
              {dateLabel(today, { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div className="dash-hero-actions">
            <button
              className="btn date-btn"
              type="button"
              title="Open travel calendar"
              onClick={() => go('Calendar')}
            >
              <CalendarDays size={14} />
              Travel calendar
            </button>
            {newButton('New booking', 'booking')}
          </div>
          <DashboardDateFilter
            preset={dashboardRangePreset}
            customStart={customStart}
            customEnd={customEnd}
            onPreset={(p) => {
              setDashboardRangePreset(p);
              if (p === 'custom') {
                if (!dashboardCustomStart) setDashboardCustomStart(today.slice(0, 8) + '01');
                if (!dashboardCustomEnd) setDashboardCustomEnd(today);
              }
            }}
            onCustomStart={setDashboardCustomStart}
            onCustomEnd={setDashboardCustomEnd}
            periodLabel={dashboardAnalytics.period.current.label}
            previousLabel={dashboardAnalytics.period.previous.label}
          />
        </header>

        <DashboardAnalyticsPanel
          analytics={dashboardAnalytics}
          formatMoney={money}
          showProfit={canTotalProfit}
          showSale={canSale}
          showCost={canCosts && canTotalProfit}
        />

        <section className="dash-section" aria-label="Operational overview">
          <div className="dash-section-head">
            <h2>Operations</h2>
          </div>
          <div
            className={`metrics dashboard-ops-metrics${
              canAssetBasis && !canTotalProfit ? ' metrics-5' : ' metrics-4'
            }`}
          >
            <Metric
              label="Active bookings"
              value={String(bks.filter((b) => b.reservation_status === 'Booked').length)}
              foot="Operational reservations"
              icon={Plane}
            />
            <Metric
              label="Traveling today"
              value={String(todayTravelAll.length)}
              foot="Live travel records"
              icon={Plane}
            />
            <Metric
              label="Upcoming travel"
              value={String(upcomingAll.length)}
              foot="Next 7 days"
              icon={CalendarDays}
            />
            <Metric
              label="Open tasks"
              value={String(openTodoCount)}
              foot="Same open count as To-do"
              icon={ClipboardList}
            />
            {canAssetBasis && !canTotalProfit && (
              <Metric
                label="Travel asset cost basis"
                value={
                  s.assets.some(
                    (r: R) =>
                      r.ownership === 'Padova' && Number(r.balance) > 0 && r.remaining_basis == null,
                  )
                    ? 'Unknown'
                    : money(s.assets.reduce((a: number, r: R) => a + Number(r.remaining_basis), 0))
                }
                foot={
                  s.assets.some(
                    (r: R) =>
                      r.ownership === 'Padova' && Number(r.balance) > 0 && r.remaining_basis == null,
                  )
                    ? 'Basis incomplete'
                    : 'Recorded inventory valuation'
                }
                icon={Ticket}
              />
            )}
          </div>
          <div className="dash-quick-strip" aria-label="Quick actions">
            {[
              ['New booking', 'booking', Plane],
              ['Add payment', 'payment', Wallet],
              ['Add customer', 'party', Users],
              ['Trade desk', 'trade', Ticket],
              ['Buy travel asset', 'acquire_asset', Ticket],
              ['Sell voucher', 'sell_asset', ArrowUpRight],
              ['Supplier payment', 'payment', CreditCard],
              ['Add commission', 'commission', Coins],
              // New task stays on To-do card only (avoid duplicate CTA under Operations).
            ]
              .filter(
                ([label, kind]: any) =>
                  canAction(kind) && (label !== 'Supplier payment' || can('manage_funding')),
              )
              .map(([label, kind, I]: any) => (
                <button
                  className="dash-quick-chip"
                  key={label}
                  type="button"
                  onClick={() =>
                    action(
                      kind,
                      label === 'Supplier payment'
                        ? { direction: 'supplier' }
                        : label === 'Add customer'
                          ? { kind: 'person' }
                          : label === 'Trade desk'
                            ? { side: 'Buy', stock_mode: 'for_booking' }
                            : {},
                    )
                  }
                >
                  <I size={14} />
                  {label}
                </button>
              ))}
          </div>
        </section>

        <section className="dash-mid-grid" aria-label="Work and money movement">
          <Card
            className="dash-todo-card"
            title="To-do"
            count={openTodoCount}
            action={
              <div className="heading-actions">
                {canAction('task') ? (
                  <button className="btn small" onClick={() => action('task')}>
                    New task
                  </button>
                ) : null}
                <button className="btn ghost" onClick={() => go('To-do')}>
                  Full To-do <ArrowRight size={12} />
                </button>
              </div>
            }
          >
            {!todoItems.length ? (
              <Empty>Nothing on the to-do list right now.</Empty>
            ) : (
              <ul className="plain-list dashboard-todo-list">
                {todoItems.map((item) => (
                  <li key={item.id} className="dashboard-todo-item">
                    <button
                      type="button"
                      className="dashboard-todo-main"
                      onClick={() => {
                        if (item.booking_id) void openRecord('booking', item.booking_id);
                        else if (item.record_type && item.record_id)
                          void openRecord(item.record_type, item.record_id);
                        else if (item.kind === 'task') go('To-do');
                        else {
                          setFollowupSelected('Needs Attention');
                          go('To-do');
                        }
                      }}
                    >
                      <strong>{item.title}</strong>
                      {item.detail ? <small>{item.detail}</small> : null}
                    </button>
                    <div className="dashboard-todo-actions">
                      {item.due_on ? (
                        <span className="dashboard-todo-due">Due {dateLabel(item.due_on)}</span>
                      ) : null}
                      {planTodoRecordUrl(item) ? (
                        <button
                          type="button"
                          className="btn small ghost"
                          onClick={async (e) => {
                            e.stopPropagation();
                            const path = planTodoRecordUrl(item);
                            if (!path) return;
                            await navigator.clipboard.writeText(
                              `${window.location.origin}${path}`,
                            );
                            setToast('Link copied');
                            if (typeof window !== 'undefined') {
                              const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
                              if (current !== path)
                                window.history.replaceState(null, '', path);
                            }
                          }}
                        >
                          Copy link
                        </button>
                      ) : null}
                      {item.kind === 'task' && item.task_id ? (
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => action('complete_task', { task_id: item.task_id })}
                        >
                          Done
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="dash-transactions">
            <Card
              title="Recent transactions"
              action={
                <button className="btn ghost" onClick={() => go('Bookings')}>
                  View all <ArrowRight size={12} />
                </button>
              }
            >
              <div className="dash-tx-list">
                {transactions.slice(0, 8).length ? (
                  transactions.slice(0, 8).map(({ kind, record: r, date }) => {
                    const title =
                      kind === 'booking' ? tripTitle(tripView(r)) : String(r.asset || 'Sale');
                    const codeMeta =
                      kind === 'booking'
                        ? [r.code].filter(Boolean).join(' · ')
                        : 'Voucher / asset sale';
                    const party = String(
                      (kind === 'booking' ? r.customer : r.buyer) || '—',
                    );
                    const travelers = kind === 'booking' ? String(r.travelers || '') : '';
                    const travelersSame =
                      travelers &&
                      travelers.trim().toLowerCase() === party.trim().toLowerCase();
                    const statusLabel =
                      kind === 'booking'
                        ? reservationStatusLabel(r.reservation_status)
                        : 'Sale';
                    const flags = transactionIndicators(kind, r, s.operationalViews ?? {}, {
                      sale: canSale,
                      cost: canCosts,
                    }).filter((f) => f.label !== 'No flagged follow-up');
                    const follow = flags[0] ?? null;
                    const src =
                      kind === 'booking'
                        ? r.intake_source ||
                          r.itinerary?.intake_source ||
                          r.itinerary?.operational_entry?.intake_source ||
                          null
                        : 'manual';
                    const srcTag = intakeSourceTableTag(src);
                    const amountRaw = kind === 'booking' ? r.sale : r.proceeds;
                    const price =
                      canSale && amountRaw != null && Number.isFinite(Number(amountRaw))
                        ? money(amountRaw)
                        : canSale
                          ? '—'
                          : null;
                    return (
                      <button
                        type="button"
                        key={kind + ':' + r.id}
                        className={`dash-tx-row${
                          kind === 'booking' &&
                          bookingListIsCancelled(r as { reservation_status?: string | null })
                            ? ' is-cancelled'
                            : ''
                        }`}
                        onClick={() =>
                          openRecord(
                            kind === 'booking' ? 'booking' : 'asset',
                            kind === 'booking' ? r.id : r.asset_id,
                          )
                        }
                      >
                        <span className="dash-tx-date">
                          {date ? dateLabel(date) : '—'}
                        </span>
                        <span className="dash-tx-main">
                          <strong title={title}>{title}</strong>
                          <small>
                            {codeMeta}
                            {srcTag.label ? ` · ${srcTag.label}` : ''}
                          </small>
                        </span>
                        <span className="dash-tx-party" title={party}>
                          <strong>{party}</strong>
                          {travelers && !travelersSame ? (
                            <small>{travelers}</small>
                          ) : null}
                        </span>
                        <span className="dash-tx-flags">
                          <Badge>{statusLabel}</Badge>
                          {follow ? (
                            <Badge tone={follow.tone} title={follow.label}>
                              {follow.label}
                            </Badge>
                          ) : null}
                        </span>
                        {price != null ? <span className="dash-tx-price">{price}</span> : null}
                      </button>
                    );
                  })
                ) : (
                  <Empty>No recent transactions.</Empty>
                )}
              </div>
            </Card>
          </div>
        </section>

        <section className="dashboard-layout" aria-label="Attention travel and actions">
          <div className="dashboard-attention">
            <OperationalViews
              compact
              viewAll={(selected) => {
                setFollowupSelected(selected);
                go('Follow-up');
              }}
              views={s.operationalViews ?? {}}
              open={(r: R) =>
                void openRecord(
                  r.booking_id ? 'booking' : (r.record_type ?? 'asset'),
                  r.booking_id ?? r.record_id,
                )
              }
              copyLink={copyWorkspacePath}
            />
          </div>

          <div className="dashboard-bottom-secondary">
            <Card
              title="Travel"
              count={todayTravel.length + upcoming.length}
              action={
                <button className="btn ghost" onClick={() => go('Calendar')}>
                  Calendar <ArrowRight size={13} />
                </button>
              }
            >
              <label className="directory-search dash-travel-search" htmlFor="dashboard-travel-search">
                <input
                  id="dashboard-travel-search"
                  type="search"
                  aria-label="Search traveling today and upcoming"
                  placeholder="Search booking #, traveler or trip…"
                  value={dashboardTravelQuery}
                  onChange={(e) => setDashboardTravelQuery(e.target.value)}
                />
              </label>
              <div className="tabs">
                <button
                  type="button"
                  className={travelTab === 'today' ? 'active' : ''}
                  onClick={() => setTravelTab('today')}
                >
                  Today ({todayTravel.length})
                </button>
                {[7, 14, 30].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={travelTab === 'upcoming' && horizon === n ? 'active' : ''}
                    onClick={() => {
                      setTravelTab('upcoming');
                      setHorizon(n);
                    }}
                  >
                    Next {n}d
                  </button>
                ))}
              </div>
              {travelTab === 'today' ? (
                todayTravel.length ? (
                  (dashboardTravelQuery.trim() ? todayTravel : todayTravel.slice(0, 5)).map((b) => (
                    <div className="travel-item" key={b.id}>
                      <button
                        type="button"
                        className="travel-item-main"
                        onClick={() => void openBookingEntryShell(b.id, { depth: 'simple' })}
                      >
                        <span className="travel-icon">
                          <Icon name={b.product} />
                        </span>
                        <div>
                          <strong title={b.summary}>{bookingShortName(tripView(b))}</strong>
                          <p>{b.travelers || 'Traveler missing'}</p>
                          <p>
                            {b.confirmations} · {b.code}
                          </p>
                        </div>
                        <Badge>Today</Badge>
                      </button>
                    </div>
                  ))
                ) : (
                  <Empty>No travelers today.</Empty>
                )
              ) : upcoming.length ? (
                <div className="dashboard-trips">
                  {upcoming.slice(0, 6).map((b) => (
                    <div className="dashboard-trip-row" key={b.id}>
                      <button
                        type="button"
                        className="dashboard-trip"
                        onClick={() => void openBookingEntryShell(b.id, { depth: 'simple' })}
                      >
                        <Icon name={b.product} />
                        <span>
                          <strong title={b.summary}>{bookingShortName(tripView(b))}</strong>
                          <small>
                            {b.code} · {b.travelers || 'Traveler missing'}
                          </small>
                        </span>
                        <span>
                          {dateLabel(
                            nextTravelDate(b, s.travelComponents ?? [], today, '9999-12-31') ??
                              b.travel_start,
                          )}
                          {canSale && <small>{money(b.sale)}</small>}
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty>No upcoming travel.</Empty>
              )}
            </Card>

            <Card
              title="Recent activity"
              action={
                <button type="button" className="btn ghost" onClick={() => go('Activity')}>
                  View all <ArrowRight size={12} />
                </button>
              }
            >
              {(() => {
                const recentActivity = (Array.isArray(s.audit) ? (s.audit as R[]) : []).slice(0, 8);
                if (!recentActivity.length) {
                  return <Empty>No recent activity yet.</Empty>;
                }
                return recentActivity.map((a: R) => (
                  <div className="activity" key={a.id}>
                    <span className="activity-dot" />
                    <div>
                      <strong>{a.summary || pretty(a.kind)}</strong>
                      <p>
                        {dateTimeLabel(a.created_at)} ·{' '}
                        {a.actor_name ??
                          (a.actor === 'local-owner' ? 'Legacy synthetic import' : a.actor)}
                        {a.source_label ? (
                          <>
                            {' · '}
                            <Badge
                              tone={
                                a.source_channel === 'whatsapp' || a.source_channel === 'email'
                                  ? 'blue'
                                  : a.source_channel === 'import'
                                    ? 'amber'
                                    : 'gray'
                              }
                            >
                              {a.source_label}
                            </Badge>
                          </>
                        ) : null}
                      </p>
                    </div>
                  </div>
                ));
              })()}
            </Card>
          </div>
        </section>
      </div>
    );
  } else if (page === 'New booking') {
    const entryConfig =
      bookingEntry ??
      ({
        kind: 'booking',
        defaults: {},
        key: 'new-booking-blank',
      } as R);
    view = (
      <div className="page-stack booking-entry-route">
        <BookingEntry
          key={entryConfig.key}
          presentation="page"
          config={entryConfig}
          state={s}
          onClose={() => {
            setBookingEntry(null);
            refreshRecoveryOffer();
            go('Bookings');
          }}
          onCreateParty={async (data: R, key: string) => command('party', data, key)}
          onInlineCommand={async (kind: string, data: R, key: string) => {
            const result = await command(kind, data, key);
            if (kind === 'booking_draft') setToast('Draft saved');
            if (kind !== 'party') await refresh();
            return result;
          }}
          onSubmit={async (data: R) => {
            const openAfter = data.open_after_save !== false;
            const { open_after_save: _openAfter, ...payload } = data;
            const r = await command('booking', payload, entryConfig.key);
            await refresh();
            setBookingEntry(null);
            refreshRecoveryOffer();
            // Prompt 25: Save and open → same BookingEntry Expand chrome (not orphan View).
            if (openAfter) await openBookingEntryShell(r.id, { depth: 'expand' });
            else go('Bookings');
            setToast('Booking saved');
          }}
        />
      </div>
    );
  } else if (page === 'Bookings') {
    const items = transactions.filter(
      ({ kind, record: r }) =>
        (filter === 'All' ||
          (kind === 'sale' ? filter === 'Voucher / asset sales' : r.product === filter)) &&
        (!day || (kind === 'booking' && r.travel_start <= day && r.travel_end >= day)) &&
        (bookingStatus === 'All' || (kind === 'booking' && r.reservation_status === bookingStatus)) &&
        (bookingHowBooked === 'All' ||
          (kind === 'booking' &&
            bookingMatchesHowBookedFilter(
              r as {
                itinerary?: {
                  operational_entry?: { how_booked?: string | null } | null;
                } | null;
              },
              bookingHowBooked,
            ))) &&
        (bookingYear === 'All' ||
          (kind === 'booking' &&
            bookingMatchesYearFilter(
              r as { booked_on?: string | null },
              bookingYear,
            ))) &&
        (kind !== 'booking' ||
          bookingMatchesPrimaryFilter(
            r as {
              customer_balance?: number | null;
              supplier_balance?: number | null;
              reservation_status?: string | null;
              sale?: number | null;
              cost_incomplete?: boolean | null;
            },
            bookingPrimaryFilter,
          )) &&
        (kind === 'booking'
          ? bookingMatchesSearch(r, s, bookingQuery)
          : saleMatchesSearch(r, bookingQuery)),
    );
    const filteredDrafts = (s.bookingDrafts ?? []).filter((draft: R) => {
      if (!draftMatchesSearch(draft, draftQuery)) return false;
      if (draftChannelFilter === 'All') return true;
      if (draftChannelFilter === 'historical') return draft.kind === 'historical_booking';
      if (draftChannelFilter === 'voucher') return draft.kind === 'voucher_sale';
      if (draft.kind === 'historical_booking' || draft.kind === 'voucher_sale') return false;
      return intakeChannelFilterKey(draft.intake_source) === draftChannelFilter;
    });
    const draftCount = (s.bookingDrafts ?? []).length;
    const showDraftsFilter = bookingPrimaryFilter === 'Drafts';
    const showVoucherSales = filter === 'Voucher / asset sales';
    const bookingRows = items
      .filter((row): row is Extract<typeof row, { kind: 'booking' }> => row.kind === 'booking')
      .map((row) => row.record)
      .slice()
      .sort((a, b) =>
        compareBookingsForList(
          a as { booked_on?: string | null; travel_start?: string | null },
          b as { booked_on?: string | null; travel_start?: string | null },
          bookingSort,
        ),
      );
    const voucherSaleRows = items.filter(
      (row): row is Extract<typeof row, { kind: 'sale' }> => row.kind === 'sale',
    );
    const heldCount = bookingListHeldCount(bks);
    const activeCount = bookingListActiveCount(bks);
    const completedCount = bookingListCompletedCount(bks);
    const cancelledCount = bookingListCancelledCount(bks);
    const refundPendingCount = bookingListRefundPendingCount(bks);
    const owedCount = bookingListOwedCount(bks);
    const owedTotal = bookingListOwedTotal(bks);
    const sellerUnpaidCount = bookingListSellerUnpaidCount(bks);
    const needsReviewCount = bookingListNeedsReviewCount(bks);
    view = (
      <div className="transactions-page bookings-page">
        {heading(
          'Bookings',
          showDraftsFilter ? 'Not live until staff continue' : '',
          <>
            {recoveryOffer ? (
              <button
                type="button"
                className="btn"
                title="Continue unfinished booking saved on this device"
                onClick={() => {
                  const draft = readBookingRecovery(s.actor.id);
                  if (!draft || draft.commandKey !== recoveryOffer.commandKey) {
                    setRecoveryOffer(null);
                    return;
                  }
                  setBookingEntry({
                    kind: 'booking',
                    key: draft.commandKey,
                    defaults: bookingRecoveryContinueDefaults(draft),
                  });
                  go('New booking');
                }}
              >
                Continue draft
              </button>
            ) : null}
            {canAction('booking_draft') && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setIntakeOpen(true);
                  setIntakeMailbox(INTAKE_EMAIL_MAILBOXES[0]);
                  resetIntakeChannels(true);
                  setIntakeChannelStatus(null);
                  void (async () => {
                    try {
                      const [emailRes, waRes] = await Promise.all([
                        fetch('/api/booking-intake/email'),
                        fetch('/api/booking-intake/whatsapp'),
                      ]);
                      const email = emailRes.ok ? await emailRes.json() : null;
                      const wa = waRes.ok ? await waRes.json() : null;
                      setIntakeChannelStatus({
                        email: email
                          ? email.polling_configured
                            ? 'Email poll env present (not auto-running until Owner connect).'
                            : 'Email: staff forward only (Shmuel@ / mindy@). Auto-poll waiting on mailbox access.'
                          : 'Email status unavailable.',
                        whatsapp: wa
                          ? wa.mode === 'pc_bridge_token_present'
                            ? 'WhatsApp PC bridge token set on server (read-only; never sends).'
                            : 'WhatsApp: paste chat or PC bridge, token not set on this server yet.'
                          : 'WhatsApp status unavailable.',
                      });
                    } catch {
                      setIntakeChannelStatus({
                        email: 'Email status unavailable.',
                        whatsapp: 'WhatsApp status unavailable.',
                      });
                    }
                  })();
                }}
              >
                Intake draft
              </button>
            )}
            {newButton('New booking', 'booking')}
          </>,
        )}
        <div className="toolbar directory-toolbar">
          {showDraftsFilter ? (
            <>
              <label className="directory-search" htmlFor="drafts-search">
                {' '}
                <input
                  id="drafts-search"
                  type="search"
                  aria-label="Search drafts"
                  placeholder="Search title, customer or source…"
                  value={draftQuery}
                  onChange={(e) => {
                    setDraftQuery(e.target.value);
                    setDraftPage(1);
                  }}
                />
              </label>
              <label className="drafts-source-filter">
                Source{' '}
                <select
                  aria-label="Draft source"
                  value={draftChannelFilter}
                  onChange={(e) => {
                    setDraftChannelFilter(e.target.value);
                    setDraftPage(1);
                  }}
                >
                  <option value="All">All</option>
                  <option value="email">Email</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="staff">Staff file/paste</option>
                  <option value="manual">Manual</option>
                  <option value="historical">Historical</option>
                  <option value="voucher">Voucher</option>
                </select>
              </label>
            </>
          ) : (
            <label className="directory-search" htmlFor="bookings-search">
              {' '}
              <input
                id="bookings-search"
                type="search"
                aria-label="Search bookings"
                placeholder="Search booking #, PNR, customer or ticket…"
                value={bookingQuery}
                onChange={(e) => {
                  setBookingQuery(e.target.value);
                  setBookingPage(1);
                }}
              />
            </label>
          )}
        </div>
        <div className="booking-list-primary" role="toolbar" aria-label="Bookings filters">
          <div className="booking-list-segs" role="tablist" aria-label="Bookings primary filters">
            {BOOKING_PRIMARY_FILTERS.map((f) => {
              const count =
                f === 'Owed'
                  ? owedCount
                  : f === 'Seller unpaid'
                    ? sellerUnpaidCount
                    : f === 'Needs review'
                      ? needsReviewCount
                      : f === 'Drafts'
                        ? draftCount
                        : bks.length;
              const label =
                f === 'Owed'
                  ? 'Owed to me'
                  : f === 'Seller unpaid'
                    ? 'Seller unpaid'
                    : f === 'Drafts'
                      ? draftCount
                        ? `Drafts (${draftCount})`
                        : 'Drafts'
                      : f;
              return (
                <button
                  key={f}
                  type="button"
                  className={bookingPrimaryFilter === f ? 'booking-list-seg on' : 'booking-list-seg'}
                  aria-pressed={bookingPrimaryFilter === f}
                  aria-label={f === 'Drafts' ? `Filter Drafts (${draftCount})` : `Filter ${label}`}
                  title={
                    f === 'Owed'
                      ? 'Known positive customer balance (Unknown ≠ invent)'
                      : f === 'Seller unpaid'
                        ? 'Recorded seller obligation still open'
                        : f === 'Needs review'
                          ? 'Refund pending, missing price, or incomplete cost'
                          : f === 'Drafts'
                            ? 'Non-live intake and sheet drafts only'
                            : 'All bookings'
                  }
                  disabled={f !== 'All' && count === 0 && bookingPrimaryFilter !== f}
                  onClick={() => {
                    setBookingPrimaryFilter(f);
                    setBookingPage(1);
                    if (f === 'Drafts') setDraftPage(1);
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {canSale ? (
            <span
              className="booking-list-owed muted"
              title="Sum of known positive customer balances. Unknown AR stays Incomplete ≠ $0."
            >
              Total owed to me{' '}
              <strong className={owedTotal.owed_cents > 0 ? 'is-warn' : undefined}>
                {bookingListOwedTotalLabel(owedTotal, money)}
              </strong>
            </span>
          ) : null}
        </div>
        {!showDraftsFilter ? (
        <details className="booking-list-more-filters">
          <summary>More filters</summary>
          <div className="booking-list-more-body">
            <div className="booking-list-more-row" role="group" aria-label="Product">
              <span className="booking-list-more-label">Type</span>
              <div className="booking-list-segs">
                {['All', 'Flight', 'Hotel', 'Car', 'Other', 'Voucher / asset sales'].map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={filter === v ? 'booking-list-seg on' : 'booking-list-seg'}
                    aria-pressed={filter === v}
                    onClick={() => {
                      setFilter(v);
                      setBookingPage(1);
                    }}
                  >
                    {v === 'Voucher / asset sales' ? 'Vouchers' : v}
                  </button>
                ))}
              </div>
            </div>

            <div className="booking-list-more-row" role="group" aria-label="Lifecycle status">
              <span className="booking-list-more-label">Stage</span>
              <div className="booking-list-segs">
                <button
                  type="button"
                  className={bookingStatus === 'Held' ? 'booking-list-seg on' : 'booking-list-seg'}
                  aria-pressed={bookingStatus === 'Held'}
                  aria-label="Filter Held PNRs"
                  title="Held PNRs waiting for payment / ticketing"
                  disabled={heldCount === 0 && bookingStatus !== 'Held'}
                  onClick={() => {
                    setBookingStatus(toggleBookingHeldFilter(bookingStatus));
                    setBookingPage(1);
                  }}
                >
                  Held{heldCount ? ` (${heldCount})` : ''}
                </button>
                <button
                  type="button"
                  className={bookingStatus === 'Booked' ? 'booking-list-seg on' : 'booking-list-seg'}
                  aria-pressed={bookingStatus === 'Booked'}
                  aria-label="Filter active bookings"
                  title="Active bookings (Plan Active)"
                  disabled={activeCount === 0 && bookingStatus !== 'Booked'}
                  onClick={() => {
                    setBookingStatus(toggleBookingActiveFilter(bookingStatus));
                    setBookingPage(1);
                  }}
                >
                  Active{activeCount ? ` (${activeCount})` : ''}
                </button>
                <button
                  type="button"
                  className={
                    bookingStatus === 'Traveled' ? 'booking-list-seg on' : 'booking-list-seg'
                  }
                  aria-pressed={bookingStatus === 'Traveled'}
                  aria-label="Filter completed bookings"
                  title="Completed travel (Plan Completed)"
                  disabled={completedCount === 0 && bookingStatus !== 'Traveled'}
                  onClick={() => {
                    setBookingStatus(toggleBookingCompletedFilter(bookingStatus));
                    setBookingPage(1);
                  }}
                >
                  Completed{completedCount ? ` (${completedCount})` : ''}
                </button>
                <button
                  type="button"
                  className={
                    bookingStatus === 'Cancelled' ? 'booking-list-seg on' : 'booking-list-seg'
                  }
                  aria-pressed={bookingStatus === 'Cancelled'}
                  aria-label="Filter cancelled bookings"
                  title="Cancelled bookings (red rows)"
                  disabled={cancelledCount === 0 && bookingStatus !== 'Cancelled'}
                  onClick={() => {
                    setBookingStatus(toggleBookingCancelledFilter(bookingStatus));
                    setBookingPage(1);
                  }}
                >
                  Cancelled{cancelledCount ? ` (${cancelledCount})` : ''}
                </button>
                <button
                  type="button"
                  className={
                    bookingStatus === 'Refund Pending'
                      ? 'booking-list-seg on'
                      : 'booking-list-seg'
                  }
                  aria-pressed={bookingStatus === 'Refund Pending'}
                  aria-label="Filter refund pending bookings"
                  title="Bookings with refund still open"
                  disabled={refundPendingCount === 0 && bookingStatus !== 'Refund Pending'}
                  onClick={() => {
                    setBookingStatus(toggleBookingRefundPendingFilter(bookingStatus));
                    setBookingPage(1);
                  }}
                >
                  Refund pending{refundPendingCount ? ` (${refundPendingCount})` : ''}
                </button>
              </div>
            </div>

            <div className="booking-list-more-fields">
              <label className="booking-list-more-field">
                <span>Status</span>
                <select
                  aria-label="Booking status"
                  value={bookingStatus}
                  onChange={(e) => {
                    setBookingStatus(e.target.value);
                    setBookingPage(1);
                  }}
                >
                  {['All', ...new Set<string>(bks.map((b) => b.reservation_status))].map((v) => (
                    <option key={v} value={v}>
                      {v === 'All' ? 'All' : reservationStatusLabel(v)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="booking-list-more-field">
                <span>How booked</span>
                <select
                  aria-label="How booked"
                  value={bookingHowBooked}
                  onChange={(e) => {
                    setBookingHowBooked(e.target.value);
                    setBookingPage(1);
                  }}
                >
                  {['All', ...bookingListHowBookedOptions(bks)].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="booking-list-more-field">
                <span>Year</span>
                <select
                  aria-label="Booked year"
                  value={bookingYear}
                  onChange={(e) => {
                    setBookingYear(e.target.value);
                    setBookingPage(1);
                  }}
                >
                  {[
                    'All',
                    ...bookingListYearOptions(bks),
                    ...(bks.some((b) =>
                      bookingMatchesYearFilter(b as { booked_on?: string | null }, 'Unknown'),
                    )
                      ? ['Unknown']
                      : []),
                  ].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="booking-list-more-field booking-list-more-field-sort">
                <span>Sort</span>
                <select
                  aria-label="Sort bookings"
                  value={bookingSort}
                  onChange={(e) => {
                    setBookingSort(e.target.value as BookingListSort);
                    setBookingPage(1);
                  }}
                >
                  {BOOKING_LIST_SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {day ? (
              <div className="booking-list-more-row">
                <button type="button" className="booking-list-seg" onClick={() => setDay('')}>
                  {day}
                  <X size={12} aria-hidden />
                </button>
              </div>
            ) : null}
          </div>
        </details>
        ) : null}
        {showDraftsFilter ? (
          (() => {
            const draftPager = pageSlice<R>(filteredDrafts, draftPage, DEFAULT_LIST_PAGE_SIZE);
            const moneyCell = (cents: number | null, blank: 'incomplete' | 'dash') =>
              cents == null ? (
                blank === 'dash' ? (
                  <span className="muted">—</span>
                ) : (
                  <span className="list-status-incomplete">Incomplete</span>
                )
              ) : (
                money(cents)
              );
            return (
              <div className="list-block list-enter" data-draft-table="bookings">
                <Card title="Drafts" count={filteredDrafts.length}>
                  {!filteredDrafts.length ? (
                    <ListEmpty>
                      {draftQuery.trim()
                        ? 'No drafts match this search.'
                        : 'No drafts in this filter.'}
                    </ListEmpty>
                  ) : (
                    <div className="table-wrap booking-table booking-table-home">
                      <table>
                        <thead>
                          <tr>
                            <th>Customer</th>
                            <th>Booking</th>
                            {canSale && <th className="money">Sale</th>}
                            {canCosts && <th className="money">Cost</th>}
                            {canSale && <th className="money">Paid</th>}
                            {canSale && <th className="money">Balance</th>}
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {draftPager.items.map((draft: R) => {
                            const customer =
                              String(draft.intake_customer || draft.customer_name || '').trim() ||
                              '—';
                            const summary = draftListBookingSummary(draft);
                            const sourceChip = draftListSourceChip(draft.intake_source);
                            const status = draftListStatusLabel(draft);
                            const statusTone =
                              status === 'Missing dates' || status === 'Needs review'
                                ? 'amber'
                                : 'gray';
                            const saleCents = draftListSaleCents({
                              sale_cents: draft.sale_cents,
                              sale: draft.sale_cents == null ? draft.intake_sale : undefined,
                            });
                            const costCents = draftListCostCents({ cost: draft.cost_cents });
                            const paidCents = draftListPaidCents({ paid: draft.paid_cents });
                            const continueLabel =
                              draft.kind === 'voucher_sale'
                                ? 'Review voucher'
                                : draft.kind === 'historical_booking'
                                  ? 'View details'
                                  : 'Continue draft';
                            return (
                              <tr
                                key={draft.id}
                                className="clickable"
                                data-draft-status={status}
                                data-draft-sale={saleCents == null ? '' : String(saleCents)}
                                title={continueLabel}
                                onClick={() => void openDraftFromSearch(draft)}
                              >
                                <td>
                                  <div className="booking-home-stack">
                                    <strong title={customer}>{customer}</strong>
                                  </div>
                                </td>
                                <td>
                                  <div className="booking-home-stack">
                                    <strong className="booking-home-trip" title={summary.title}>
                                      {summary.title}
                                    </strong>
                                    {summary.subline || sourceChip ? (
                                      <small>
                                        {summary.subline}
                                        {sourceChip ? (
                                          <>
                                            {summary.subline ? ' · ' : null}
                                            <Badge tone="gray">{sourceChip}</Badge>
                                          </>
                                        ) : null}
                                      </small>
                                    ) : null}
                                  </div>
                                </td>
                                {canSale && (
                                  <td className="money">{moneyCell(saleCents, 'incomplete')}</td>
                                )}
                                {canCosts && (
                                  <td className="money">{moneyCell(costCents, 'incomplete')}</td>
                                )}
                                {canSale && <td className="money">{moneyCell(paidCents, 'dash')}</td>}
                                {canSale && (
                                  <td className="money">
                                    <span className="list-status-incomplete">Incomplete</span>
                                  </td>
                                )}
                                <td>
                                  <div className="booking-home-status">
                                    <Badge tone={statusTone}>{status}</Badge>
                                    <button
                                      type="button"
                                      className="btn small ghost intake-draft-copy-link"
                                      aria-label={`Copy link for ${summary.title}`}
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        const path = workspaceRecordUrl('draft', draft.id);
                                        if (path) void copyWorkspacePath(path);
                                      }}
                                    >
                                      Copy link
                                    </button>
                                    {canAction('booking_draft') ? (
                                      <button
                                        type="button"
                                        className="btn small ghost"
                                        aria-label={`Delete draft ${customer}`}
                                        disabled={busy}
                                        onClick={async (e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          const ok = await askConfirm({
                                            title: 'Delete draft?',
                                            message: `Delete “${String(summary.title).slice(0, 80)}”?`,
                                            confirmLabel: 'Delete',
                                            cancelLabel: 'Cancel',
                                            tone: 'danger',
                                          });
                                          if (!ok) return;
                                          setBusy(true);
                                          try {
                                            await command('booking_draft_delete', {
                                              draft_id: draft.id,
                                            });
                                            setSelected(null);
                                            setDetail(null);
                                            await refresh();
                                            setToast('Draft removed.');
                                          } catch (err) {
                                            setError((err as Error).message);
                                          } finally {
                                            setBusy(false);
                                          }
                                        }}
                                      >
                                        <Trash2 size={14} aria-hidden />
                                      </button>
                                    ) : null}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
                {filteredDrafts.length ? (
                  <ListPager
                    page={draftPager.page}
                    totalPages={draftPager.totalPages}
                    total={draftPager.total}
                    from={draftPager.from}
                    to={draftPager.to}
                    onPage={setDraftPage}
                    label="drafts"
                  />
                ) : null}
              </div>
            );
          })()
        ) : showVoucherSales ? (
          (() => {
            const salePager = pageSlice(voucherSaleRows, bookingPage, 20);
            return (
              <div className="list-block">
                <Card title="Voucher / asset sales" count={voucherSaleRows.length}>
                  {transactionTable(salePager.items)}
                </Card>
                <ListPager
                  page={salePager.page}
                  totalPages={salePager.totalPages}
                  total={salePager.total}
                  from={salePager.from}
                  to={salePager.to}
                  onPage={setBookingPage}
                  label="sales"
                />
              </div>
            );
          })()
        ) : (
          (() => {
            const bookingPager = pageSlice(bookingRows, bookingPage, 20);
            return (
              <div className="list-block">
                <Card title="Bookings" count={bookingRows.length}>
                  {bookingTable(bookingPager.items, { layout: 'home' })}
                </Card>
                <ListPager
                  page={bookingPager.page}
                  totalPages={bookingPager.totalPages}
                  total={bookingPager.total}
                  from={bookingPager.from}
                  to={bookingPager.to}
                  onPage={setBookingPage}
                  label="bookings"
                />
              </div>
            );
          })()
        )}
      </div>
    );
  } else if (isDirectoryPage(page)) {
    const dirScreen = page as DirectoryPage;
    const roleFilters = directoryFilterOptions(dirScreen);
    const activeFilter = roleFilters.includes(filter) ? filter : 'All';
    const list = filterDirectoryParties(dirScreen, parties as R[], {
      filter: activeFilter,
      query: directoryQuery,
      sort: directorySort,
      bookings: bks,
    });
    const directoryPager = pageSlice(list, directoryPage, DEFAULT_LIST_PAGE_SIZE);
    const addLabel =
      dirScreen === 'Companies'
        ? 'Add company'
        : dirScreen === 'Suppliers'
          ? 'Add supplier'
          : dirScreen === 'Sources & Brokers'
            ? 'Add source / broker'
            : activeFilter === 'Travelers'
              ? 'Add traveler'
              : 'Add person';
    view = (
      <div className="list-shell directory-page">
        {heading(
          directoryPageTitle(dirScreen),
          directoryPageSubtitle(dirScreen),
          newButton(addLabel, 'party', {
            entry_context: dirScreen,
            kind:
              dirScreen === 'Companies' || dirScreen === 'Suppliers'
                ? 'company'
                : dirScreen === 'Sources & Brokers'
                  ? 'person'
                  : 'person',
            roles:
              dirScreen === 'Suppliers'
                ? ['supplier']
                : dirScreen === 'Sources & Brokers'
                  ? ['seller']
                  : activeFilter === 'Travelers'
                    ? ['traveler']
                    : ['customer'],
          }),
        )}
        {roleFilters.length > 1 ? (
          <FilterPills
            ariaLabel={`${directoryPageTitle(dirScreen)} filters`}
            pills={roleFilters.map((v) => ({
              id: v,
              label: directoryFilterLabel(v),
              active: activeFilter === v,
              count:
                v === 'All'
                  ? undefined
                  : filterDirectoryParties(dirScreen, parties as R[], {
                      filter: v,
                      query: '',
                      sort: 'name',
                      bookings: bks,
                    }).length || undefined,
            }))}
            onSelect={(id) => {
              setFilter(id);
              setDirectoryPage(1);
            }}
          />
        ) : null}
        <div className="toolbar directory-toolbar">
          <ListSearch
            id="directory-search"
            label="Find name, phone or email"
            placeholder="Search by name, phone or email"
            embedded
            value={directoryQuery}
            onChange={(value) => {
              setDirectoryQuery(value);
              setDirectoryPage(1);
            }}
          />
          <label className="directory-sort">
            <span className="sr-only">Sort</span>
            <select
              aria-label="Sort directory"
              value={
                dirScreen === 'People & Families' ||
                directorySort === 'name' ||
                directorySort === 'name-desc'
                  ? directorySort
                  : 'name'
              }
              onChange={(e) => {
                setDirectorySort(e.target.value);
                setDirectoryPage(1);
              }}
            >
              <option value="name">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
              {dirScreen === 'People & Families' && canSale ? (
                <>
                  <option value="owed-desc">Owes most</option>
                  <option value="owed-asc">Owes least</option>
                </>
              ) : null}
            </select>
          </label>
        </div>
        <div className="list-block">
          {!list.length ? (
            <ListEmpty>
              {directoryEmptyMessage(dirScreen, activeFilter, directoryQuery)}
            </ListEmpty>
          ) : (
            <ListEnter
              className="directory-list"
              key={`${dirScreen}:${activeFilter}:${directoryQuery}:${directorySort}:${directoryPager.page}`}
            >
              <div
                role="list"
                aria-label={directoryPageTitle(dirScreen)}
              >
                {directoryPager.items.map((p) => {
                  const ids = new Set(
                    (s.travelerLinks ?? [])
                      .filter((t: R) => t.person_id === p.id)
                      .map((t: R) => t.booking_id),
                  );
                  (s.fundingComponents ?? [])
                    .filter((f: R) => f.seller_id === p.id && !f.reversed)
                    .forEach((f: R) => ids.add(f.booking_id));
                  (s.travelComponents ?? [])
                    .filter((t: R) => t.provider_id === p.id || t.acquisition_source_id === p.id)
                    .forEach((t: R) => ids.add(t.booking_id));
                  const linked = s.bookings.filter(
                    (b: R) => ids.has(b.id) || b.customer_id === p.id || b.supplier_id === p.id,
                  );
                  const upcoming = linked
                    .filter((b: R) => b.travel_start && b.travel_start >= today)
                    .sort((a: R, b: R) => a.travel_start.localeCompare(b.travel_start))[0];
                  const past = linked
                    .filter((b: R) => b.travel_start && b.travel_start < today)
                    .sort((a: R, b: R) => b.travel_start.localeCompare(a.travel_start))[0];
                  const owes =
                    dirScreen === 'People & Families' &&
                    canSale &&
                    (p.roles ?? []).includes('customer')
                      ? partyCustomerOwes(bks, p.id)
                      : null;
                  const roles = directoryRoleLabels(p.roles);
                  return (
                    <div role="listitem" className="directory-row" key={p.id}>
                      <button
                        type="button"
                        className="directory-identity"
                        onClick={() => openRecord('person', p.id)}
                      >
                        <span className="avatar directory-avatar">{initials(String(p.name || ''))}</span>
                        <span>
                          <strong>{p.name}</strong>
                          <small>
                            {pretty(p.kind === 'company' ? 'organization' : p.kind || 'person')}
                          </small>
                        </span>
                      </button>
                      <div className="directory-roles">
                        {roles.map((role: string) => (
                          <Badge key={role} tone="gray">
                            {({ property: 'Hotel', rental: 'Car rental' } as R)[role] ||
                              pretty(role)}
                          </Badge>
                        ))}
                        {dirScreen === 'Sources & Brokers' &&
                          Array.isArray(p.details?.source_offerings) &&
                          p.details.source_offerings.length > 0 && (
                            <div className="directory-offerings">
                              {p.details.source_offerings.join(' · ')}
                            </div>
                          )}
                      </div>
                      <div className="directory-contact">
                        {p.email || p.phone ? (
                          <>
                            <span>{p.email || p.phone}</span>
                            {p.email && p.phone && <small>{p.phone}</small>}
                          </>
                        ) : canAction('edit_party') ? (
                          <button
                            type="button"
                            className="text-action"
                            onClick={() => action('edit_party', editPartyContactDefaults(p))}
                          >
                            + Add contact
                          </button>
                        ) : (
                          <span className="muted">Contact not recorded</span>
                        )}
                      </div>
                      <div className="directory-history">
                        <strong>
                          {linked.length} {linked.length === 1 ? 'booking' : 'bookings'}
                        </strong>
                        <small>
                          {upcoming
                            ? `Next: ${dateLabel(upcoming.travel_start)}`
                            : past
                              ? `Last: ${dateLabel(past.travel_start)}`
                              : 'No dated travel in view'}
                        </small>
                        {owes ? (
                          <small
                            className={
                              owes.owed_cents != null && owes.owed_cents > 0
                                ? 'directory-owes'
                                : undefined
                            }
                          >
                            Owes {customerOwesListLabel(owes, money)}
                          </small>
                        ) : null}
                      </div>
                      <div className="directory-actions">
                        <button
                          type="button"
                          className="btn small ghost"
                          aria-label={`Copy link for ${p.name}`}
                          onClick={() => {
                            const path = workspaceRecordUrl('person', p.id);
                            if (path) void copyWorkspacePath(path);
                          }}
                        >
                          Copy link
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Open ${p.name}`}
                          onClick={() => openRecord('person', p.id)}
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ListEnter>
          )}
          <ListPager
            page={directoryPager.page}
            totalPages={directoryPager.totalPages}
            total={directoryPager.total}
            from={directoryPager.from}
            to={directoryPager.to}
            onPage={setDirectoryPage}
            label="records"
          />
        </div>
      </div>
    );
  } else if (page === 'Payments') {
    const directionFilters = [
      'All',
      'customer',
      ...new Set<string>(
        s.payments.filter((p: R) => p.direction !== 'customer').map((p: R) => p.direction),
      ),
    ];
    const allocationFilter =
      filter === 'Unallocated' || filter === 'Fully allocated' ? filter : 'All';
    const directionFilter =
      filter === 'Unallocated' || filter === 'Fully allocated' ? 'All' : filter;
    const list = s.payments.filter(
      (p: R) =>
        (directionFilter === 'All' || p.direction === directionFilter) &&
        paymentMatchesAllocationFilter(p, allocationFilter) &&
        paymentMatchesSearch(p, paymentQuery),
    );
    const paymentDupPeers = possibleDuplicatePaymentPeers(s.payments);
    const activity = s.financialActivity ?? [];
    if (moneyCameInMode && canPay) {
      const customerParties = (s.parties as R[])
        .filter((p) => p?.id && Array.isArray(p.roles) && p.roles.includes('customer'))
        .map((p) => ({ id: String(p.id), name: p.name == null ? null : String(p.name) }));
      view = (
        <MoneyCameIn
          key={
            moneyCameInSeed
              ? `mci:${moneyCameInSeed.booking_id || ''}:${moneyCameInSeed.party_id || ''}`
              : 'mci'
          }
          today={s.today || new Date().toISOString().slice(0, 10)}
          parties={customerParties}
          bookings={bks.map((b: R) => ({
            id: String(b.id),
            booked_on: b.booked_on,
            code: b.code,
            customer: b.customer,
            customer_id: b.customer_id,
            customer_balance: b.customer_balance,
            confirmation: b.confirmations || b.pnr || null,
          }))}
          seed={moneyCameInSeed}
          methodExtras={(s.payments as R[]).map((p) => p.method)}
          feeSettings={s.feeSettings}
          money={money}
          onCancel={() => setMoneyCameIn(false)}
          onSave={async (data) => {
            await command(
              'payment',
              {
                party_id: data.party_id,
                direction: 'customer',
                amount: data.amount,
                date: data.date,
                method: data.method,
                reference: data.reference,
                allocations: data.allocations,
                ...(data.customer_card_fee != null
                  ? { customer_card_fee: data.customer_card_fee }
                  : {}),
                ...(data.padova_card_cost != null
                  ? { padova_card_cost: data.padova_card_cost }
                  : {}),
                ...(data.card_fee_splits?.length
                  ? { card_fee_splits: data.card_fee_splits }
                  : {}),
              },
              crypto.randomUUID(),
            );
            await refresh();
            setMoneyCameIn(false);
            setToast(
              data.allocations.length
                ? 'Receipt saved and allocated. Leftover (if any) is customer credit.'
                : 'Receipt saved as customer credit — allocate when a booking is ready.',
            );
          }}
        />
      );
    } else
    view = (
      <div className="payments-page">
        {heading(
          'Payments',
          'Receipt once, then allocate. Fully allocated is not Pending.',
          canPay && (
            <>
              <button type="button" className="btn primary" onClick={() => openMoneyCameIn()}>
                <Plus size={15} />
                Money came in
              </button>
              <button type="button" className="btn" onClick={() => go('Match')}>
                Match
              </button>
              {newButton('Add payment', 'payment')}
            </>
          ),
        )}
        <div
          className="booking-detail-tabs person-detail-tabs payments-list-tabs"
          role="tablist"
          aria-label="Payments views"
        >
          {(
            [
              {
                id: 'receipts' as const,
                label: 'Receipts & allocations',
                count: list.length,
              },
              {
                id: 'activity' as const,
                label: 'Cash, card & bank',
                count: activity.length,
              },
            ] as const
          ).map((tab) => {
            const on = paymentsListTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={on}
                className={on ? 'booking-detail-tab is-active' : 'booking-detail-tab'}
                onClick={() => setPaymentsListTab(tab.id)}
              >
                {tab.label}
                <span className="booking-detail-tab-count">{tab.count}</span>
              </button>
            );
          })}
        </div>
        {paymentsListTab === 'receipts' ? (
          <>
            <div className="toolbar payments-filter-toolbar">
              {[...directionFilters, 'Unallocated', 'Fully allocated'].map((v) => (
                <button
                  className={`btn ${filter === v ? 'primary' : ''}`}
                  key={v}
                  onClick={() => {
                    setFilter(v);
                    setTablePage(1);
                  }}
                >
                  {pretty(v)}
                </button>
              ))}
            </div>
            <div className="toolbar directory-toolbar payments-search-toolbar">
              <label className="directory-search" htmlFor="payments-search">
                {' '}
                <input
                  id="payments-search"
                  type="search"
                  aria-label="Search payments"
                  placeholder="Search party, reference or method…"
                  value={paymentQuery}
                  onChange={(e) => {
                    setPaymentQuery(e.target.value);
                    setTablePage(1);
                  }}
                />
              </label>
            </div>
          </>
        ) : null}
        <div className="payments-stack">
          {paymentsListTab === 'activity'
            ? (() => {
                const activityPager = pageSlice<R>(activity, activityPage, 12);
                return (
                  <div className="payments-block" role="tabpanel">
                    <Card>
                      <p className="section-body payments-card-intro">
                        Actual money movements from the accounting ledger, including direct Padova
                        payments and refunds. Each movement appears once.
                      </p>
                      <div className="table-wrap payments-table payments-activity-table">
                        <table>
                          <thead>
                            <tr>
                              <th>Date / booking</th>
                              <th>Activity</th>
                              <th>Account / reference</th>
                              <th className="money">Amount</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activityPager.items.map((a: R) => (
                              <tr key={a.id}>
                                <td>
                                  <span className="payments-cell-primary">
                                    {dateLabel(a.date)}
                                  </span>
                                  {a.booking_id && (
                                    <button
                                      className="booking-code"
                                      onClick={() => openRecord('booking', a.booking_id)}
                                    >
                                      {a.code}
                                    </button>
                                  )}
                                </td>
                                <td>
                                  <span className="payments-cell-primary">{a.event}</span>
                                  {a.actor ? <small>{a.actor}</small> : null}
                                </td>
                                <td>
                                  <span
                                    className={
                                      a.account === 'Account not specified'
                                        ? 'payments-cell-muted'
                                        : 'payments-cell-primary'
                                    }
                                  >
                                    {a.account}
                                  </span>
                                  {a.reference ? <small>{a.reference}</small> : null}
                                </td>
                                <td className="money">{money(a.amount)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </Card>
                    <ListPager
                      page={activityPager.page}
                      totalPages={activityPager.totalPages}
                      total={activityPager.total}
                      from={activityPager.from}
                      to={activityPager.to}
                      onPage={setActivityPage}
                      label="activity rows"
                    />
                  </div>
                );
              })()
            : (() => {
                const paymentPager = pageSlice<R>(list, tablePage, 12);
                return (
                  <div className="payments-block" role="tabpanel">
                    <Card>
                      <div className="table-wrap payments-table payments-receipts-table">
                        <table>
                          <thead>
                            <tr>
                              <th>Payer / payee</th>
                              <th>Direction</th>
                              <th>Date / reference</th>
                              <th>Method</th>
                              <th className="money">Amount</th>
                              <th className="money">Unallocated</th>
                              <th className="payments-actions-col">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {paymentPager.items.map((p: R) => (
                              <tr
                                key={p.id}
                                id={`payment-row-${p.id}`}
                                className={
                                  focusPaymentId === p.id ? 'is-focused' : undefined
                                }
                              >
                                <td>
                                  <strong className="payments-cell-primary">{p.party}</strong>
                                  <small className="payments-id">{p.id.slice(0, 8)}</small>
                                  {paymentLooksRepeated(p.id, paymentDupPeers) ? (
                                    <small>
                                      <Badge tone="amber">
                                        {paymentLooksRepeatedLabel(
                                          paymentDupPeers.get(p.id)?.length ?? 0,
                                        )}
                                      </Badge>
                                    </small>
                                  ) : null}
                                </td>
                                <td>
                                  <Badge
                                    tone={
                                      ['customer', 'commission'].includes(p.direction)
                                        ? ''
                                        : 'gray'
                                    }
                                  >
                                    {pretty(p.direction)}
                                  </Badge>
                                </td>
                                <td>
                                  <span className="payments-cell-primary">
                                    {dateLabel(p.paid_on)}
                                  </span>
                                  <small>{p.reference || 'No reference'}</small>
                                </td>
                                <td>
                                  <span className="payments-cell-primary">{p.method}</span>
                                  {p.verification ? <small>{p.verification}</small> : null}
                                </td>
                                <td className="money">{money(p.current_amount)}</td>
                                <td className="money">
                                  {paymentUnallocatedColumnLabel(p, money)}
                                  {paymentAllocationStatus(p) === 'cleared' ? (
                                    <small>Cleared</small>
                                  ) : null}
                                </td>
                                <td className="payments-actions-col">
                                  <div className="payments-actions">
                                    <button
                                      type="button"
                                      className="btn small ghost"
                                      onClick={async () => {
                                        const path = workspaceRecordUrl('payment', p.id);
                                        await navigator.clipboard.writeText(
                                          `${window.location.origin}${path}`,
                                        );
                                        setFocusPaymentId(p.id);
                                        setToast('Payment link copied');
                                        if (typeof window !== 'undefined') {
                                          const next = path;
                                          const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
                                          if (current !== next)
                                            window.history.replaceState(null, '', next);
                                        }
                                      }}
                                    >
                                      Copy link
                                    </button>
                                    {canPay &&
                                      ['customer', 'supplier'].includes(p.direction) &&
                                      paymentAllocationStatus(p) === 'open' && (
                                        <button
                                          className="btn small"
                                          onClick={() =>
                                            action('allocate', { payment_id: p.id })
                                          }
                                        >
                                          Allocate
                                        </button>
                                      )}
                                    {canPay &&
                                      (p.direction === 'customer' ||
                                        (p.direction === 'supplier' &&
                                          can('manage_funding'))) && (
                                        <button
                                          className="btn small"
                                          onClick={() =>
                                            action('correct_payment', {
                                              payment_id: p.id,
                                              amount: Number(p.current_amount) / 100,
                                            })
                                          }
                                        >
                                          Correct
                                        </button>
                                      )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {!list.length && <Empty />}
                    </Card>
                    <ListPager
                      page={paymentPager.page}
                      totalPages={paymentPager.totalPages}
                      total={paymentPager.total}
                      from={paymentPager.from}
                      to={paymentPager.to}
                      onPage={setTablePage}
                      label="payments"
                    />
                  </div>
                );
              })()}
        </div>
      </div>
    );
  } else if (page === 'Trade desk') {
    const incompleteTrades = canAssets
      ? listTradesToComplete((s.assets as R[]) ?? []).filter((row) =>
          tradeToCompleteMatchesSearch(row, tradeQuery),
        )
      : [];
    view = (
      <div className="trade-desk-page">
        {heading(
          'Trade desk',
          'Buy or sell points, credits, and vouchers. The rate comes from the amount and the price.',
          can('manage_assets') && (
            <>
              {newButton('New trade', 'trade', { side: 'Buy', stock_mode: 'for_booking' })}
              <button type="button" className="btn ghost" onClick={() => go('Credits & points')}>
                Credits & points
              </button>
            </>
          ),
        )}
        {!canAssets ? (
          <Empty>Trade desk access requires permission.</Empty>
        ) : (
          <>
            <div className="toolbar directory-toolbar trade-search-toolbar">
              <label className="directory-search" htmlFor="trade-search">
                {' '}
                <input
                  id="trade-search"
                  type="search"
                  aria-label="Search trades to complete"
                  placeholder="Search name or missing fact…"
                  value={tradeQuery}
                  onChange={(e) => setTradeQuery(e.target.value)}
                />
              </label>
            </div>
            <div className="list-block">
              <Card title="Trades to complete" count={incompleteTrades.length}>
                {incompleteTrades.length ? (
                  <ul className="trade-to-complete-list">
                    {incompleteTrades.map((row) => (
                      <li key={row.id}>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => openRecord('asset', row.id)}
                        >
                          {row.name}
                        </button>
                        <button
                          type="button"
                          className="btn small ghost"
                          aria-label={`Copy link for ${row.name}`}
                          onClick={() => {
                            const path = workspaceRecordUrl('asset', row.id);
                            if (path) void copyWorkspacePath(path);
                          }}
                        >
                          Copy link
                        </button>
                        <small>Still needed: {row.missing.join(' · ')}</small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>
                    {tradeQuery.trim()
                      ? 'No trades match this search.'
                      : 'Nothing is waiting. A trade can be saved before the other party is filled in.'}
                  </Empty>
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    );
  } else if (page === 'Credits & points' || page === 'Travel Assets') {
    const creditsPointsPage = page === 'Credits & points';
    const scopedAssets = creditsPointsPage
      ? filterCreditsAndPointsAssets(s.assets as R[])
      : (s.assets as R[]);
    const profileLinks = (s.sourceProfileAssets ?? []) as Array<{
      profile_id?: string | null;
      asset_id?: string | null;
    }>;
    const list = scopedAssets.filter(
      (a: R) =>
        (filter === 'All' || a.kind === filter) &&
        assetMatchesCap1ProfileFilter(a.id, cap1ProfileFilter, profileLinks) &&
        assetMatchesSearch(a, assetQuery),
    );
    const assetPager = pageSlice<R>(list, tablePage, 12);
    const expectedEvents = (s.expectedEvents ?? []).filter((e: R) =>
      expectedEventMatchesSearch(e, expectedQuery),
    );
    const expectedPager = pageSlice<R>(expectedEvents, expectedPage, 8);
    view = (
      <div className="credits-page">
        {heading(
          creditsPointsPage ? 'Credits & points' : 'Travel assets',
          creditsPointsPage
            ? 'Balances, expiry, and history per account and batch.'
            : 'Reusable value with provenance and exact cost basis.',
          can('manage_assets') && (
            <>
              {newButton('New trade', 'trade', { side: 'Buy', stock_mode: 'for_booking' })}
              {newButton(
                creditsPointsPage ? 'Acquire points / credit' : 'Buy travel asset',
                'acquire_asset',
              )}
              <button type="button" className="btn ghost" onClick={() => go('Trade desk')}>
                Trade desk
              </button>
              {creditsPointsPage ? (
                <button type="button" className="btn ghost" onClick={() => go('Travel Assets')}>
                  All travel assets
                </button>
              ) : (
                <button type="button" className="btn ghost" onClick={() => go('Credits & points')}>
                  Credits & points
                </button>
              )}
            </>
          ),
        )}
        <div className="toolbar credits-filter-toolbar">
          {['All', ...new Set(scopedAssets.map((a: R) => a.kind))].map((v: any) => (
            <button
              key={v}
              className={`btn ${filter === v ? 'primary' : ''}`}
              onClick={() => {
                setFilter(v);
                setTablePage(1);
              }}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="toolbar directory-toolbar credits-search-toolbar">
          <label className="directory-search" htmlFor="assets-search">
            {' '}
            <input
              id="assets-search"
              type="search"
              aria-label="Search credits and assets"
              placeholder="Search name, issuer or kind…"
              value={assetQuery}
              onChange={(e) => {
                setAssetQuery(e.target.value);
                setTablePage(1);
              }}
            />
          </label>
        </div>
        {canAssets &&
          (() => {
            const incompleteTrades = listTradesToComplete(scopedAssets as R[]);
            if (!incompleteTrades.length) return null;
            return (
              <Card title="Trades to complete" count={incompleteTrades.length}>
                <ul className="trade-to-complete-list">
                  {incompleteTrades.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() => openRecord('asset', row.id)}
                      >
                        {row.name}
                      </button>
                      <button
                        type="button"
                        className="btn small ghost"
                        aria-label={`Copy link for ${row.name}`}
                        onClick={() => {
                          const path = workspaceRecordUrl('asset', row.id);
                          if (path) void copyWorkspacePath(path);
                        }}
                      >
                        Copy link
                      </button>
                      <small>To complete: {row.missing.join(' · ')}</small>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })()}
        {canAssets &&
          (() => {
            const profileRows = listCap1ProfileBalances(
              s.bookingSourceProfiles ?? [],
              s.sourceProfileAssets ?? [],
              assetRows.map((a: R) => ({
                id: a.id,
                kind: a.kind,
                balance: a.balance == null ? null : Number(a.balance),
                voided: a.credit_status === 'voided' || a.voided === true,
              })),
            );
            if (!profileRows.length) return null;
            const selectedProfile = profileRows.find(
              (r) => r.profile_id === cap1ProfileFilter,
            );
            return (
              <Card title="Cap1 credit balances by profile" count={profileRows.length}>
                <p className="muted credits-cap1-hint">
                  Click a profile to filter batches. Unknown linked balances stay Incomplete — never
                  $0.
                </p>
                {selectedProfile ? (
                  <div className="toolbar" style={{ marginBottom: 8 }}>
                    <span className="muted" style={{ fontSize: 12 }}>
                      Showing credits for <strong>{selectedProfile.name}</strong>
                    </span>
                    <button
                      type="button"
                      className="btn small ghost"
                      aria-label="Clear Cap1 profile filter"
                      onClick={() => {
                        setCap1ProfileFilter('All');
                        setTablePage(1);
                      }}
                    >
                      Clear
                    </button>
                  </div>
                ) : null}
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Profile</th>
                        <th>Credits</th>
                        <th className="money">Remaining</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profileRows.map((row) => {
                        const selected = cap1ProfileFilter === row.profile_id;
                        return (
                          <tr
                            key={row.profile_id}
                            className={selected ? 'is-focused' : undefined}
                          >
                            <td>
                              <button
                                type="button"
                                className="btn ghost"
                                style={{ padding: 0, textAlign: 'left' }}
                                aria-pressed={selected}
                                aria-label={`Filter credits for ${row.name}`}
                                onClick={() => {
                                  setCap1ProfileFilter(
                                    toggleCap1ProfileFilter(
                                      cap1ProfileFilter,
                                      row.profile_id,
                                    ),
                                  );
                                  setTablePage(1);
                                }}
                              >
                                <strong>{row.name}</strong>
                              </button>
                              {row.provider ? <small>{row.provider}</small> : null}
                            </td>
                            <td>{row.credit_count}</td>
                            <td
                              className="money"
                              style={{
                                color:
                                  row.balance_cents != null && row.balance_cents > 0
                                    ? '#2f6b4f'
                                    : undefined,
                              }}
                            >
                              {cap1ProfileBalanceLabel(row, money)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            );
          })()}
        <div className="list-block">
        <div className="asset-grid">
          {assetPager.items.map((a: R) => {
            const cap1Credit = a.kind === 'Capital One credit';
            const creditStatus = String(a.credit_status || '').trim();
            const creditVoided = creditStatus === 'voided' || a.credit_voided === true;
            const voucherStatus = isVoucherAsset(a.kind)
              ? String(a.voucher_status || '').trim()
              : '';
            const statusLabel = voucherStatus || (cap1Credit ? creditStatus : '');
            const statusTerminal =
              statusLabel === 'expired' ||
              statusLabel === 'sold' ||
              statusLabel === 'used' ||
              statusLabel === 'voided';
            const balanceNum = a.balance == null ? null : Number(a.balance);
            const hasUsableBalance = balanceNum != null && Number.isFinite(balanceNum) && balanceNum > 0;
            const basisNum =
              a.remaining_basis == null ? null : Number(a.remaining_basis);
            const showBasis =
              a.remaining_basis != null &&
              (basisNum !== 0 || hasUsableBalance || balanceNum == null);
            const showExpiry = Boolean(a.expires_on) || !statusTerminal;
            const ownership = String(a.ownership || '').trim();
            const showOwnership = ownership && ownership !== 'Padova';
            return (
            <div className="card asset-card" key={a.id}>
              <div className="asset-head">
                <div className="asset-head-main">
                  <span className="travel-icon">
                    {isPoints(a) ? <Coins size={19} /> : <Ticket size={19} />}
                  </span>
                  {statusLabel ? (
                    <Badge tone={statusTerminal || creditVoided ? 'amber' : 'green'}>
                      {statusLabel}
                    </Badge>
                  ) : null}
                  {showOwnership ? <Badge tone="amber">{ownership}</Badge> : null}
                </div>
                <div className="asset-head-actions">
                  {!creditVoided && hasUsableBalance ? (
                    <button
                      type="button"
                      className="btn small primary"
                      onClick={() => action('fund', { asset_id: a.id })}
                    >
                      Use for booking
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => openRecord('asset', a.id)}
                    >
                      Open
                    </button>
                  )}
                  <details className="row-actions-menu asset-more-menu">
                    <summary
                      className="btn small ghost asset-more-btn"
                      aria-label={`More actions for ${a.name}`}
                    >
                      <MoreVertical size={14} />
                    </summary>
                    <div className="row-actions-menu-panel" role="menu">
                      {!creditVoided && hasUsableBalance ? (
                        <button
                          type="button"
                          className="btn small"
                          role="menuitem"
                          onClick={() => action('sell_asset', { asset_id: a.id })}
                        >
                          Sell
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="btn small"
                        role="menuitem"
                        onClick={() => openRecord('asset', a.id)}
                      >
                        Ledger
                      </button>
                      <button
                        type="button"
                        className="btn small ghost"
                        role="menuitem"
                        aria-label={`Copy link for ${a.name}`}
                        onClick={() => {
                          const path = workspaceRecordUrl('asset', a.id);
                          if (path) void copyWorkspacePath(path);
                        }}
                      >
                        Copy link
                      </button>
                    </div>
                  </details>
                </div>
              </div>
              <button
                type="button"
                className="asset-title-btn"
                onClick={() => openRecord('asset', a.id)}
              >
                <h3>
                  {a.name} <ChevronRight size={12} />
                </h3>
              </button>
              <p className="asset-meta">
                {a.issuer} · {a.kind}
              </p>
              <div className="balance">{assetQuantity(a, a.balance)}</div>
              {isPoints(a) &&
                (() => {
                  const batch = pointsBatchSummary({
                    remaining: balanceNum,
                    remaining_basis_cents: basisNum,
                    opening:
                      a.opening_quantity == null ? null : Number(a.opening_quantity),
                  });
                  return (
                    <p className="asset-batch-line">
                      {pointsBatchListLabel(batch, (n) =>
                        n.toLocaleString('en-US'),
                      )}
                    </p>
                  );
                })()}
              {showBasis ? (
                <p className="asset-basis-line">
                  Remaining cost basis{' '}
                  <strong>{money(a.remaining_basis)}</strong>
                </p>
              ) : null}
              {showExpiry ? (
                <p className="asset-expiry-line">
                  <Clock size={11} />{' '}
                  {a.expires_on
                    ? `Expires ${dateLabel(a.expires_on, { month: 'short', day: 'numeric', year: 'numeric' })}`
                    : 'No expiration recorded'}
                </p>
              ) : null}
              {a.restrictions ? <p className="asset-restrictions">{a.restrictions}</p> : null}
            </div>
            );
          })}
        </div>
        <ListPager
          page={assetPager.page}
          totalPages={assetPager.totalPages}
          total={assetPager.total}
          from={assetPager.from}
          to={assetPager.to}
          onPage={setTablePage}
          label="assets"
        />
        </div>
        {!canAssets && (
          <Empty>
            {creditsPointsPage ? 'Credits & points' : 'Travel Assets'} access requires permission.
          </Empty>
        )}
        {creditsPointsPage && canAssets && !list.length ? (
          <Empty>No credit or points balances yet. Acquire a batch or record a Cap1 credit.</Empty>
        ) : null}
        {s.fulfillmentEnabled && can('manage_assets') && (
          <div className="detail-section list-block credits-pending-block">
            <Card
              title="Pending transfers & rewards"
              count={expectedPager.total}
              action={newButton('Track expected event', 'expected_event')}
            >
              <div className="section-body expected-events-panel">
                {expectedPager.total > 0 || expectedQuery.trim() ? (
                  <>
                    <p className="expected-events-intro">
                      Expected value does not change inventory or profit. Post only the actual
                      issuer receipt.
                    </p>
                    <label className="directory-search" htmlFor="expected-events-search">
                      {' '}
                      <input
                        id="expected-events-search"
                        type="search"
                        aria-label="Search pending transfers and rewards"
                        placeholder="Search kind, reference or booking…"
                        value={expectedQuery}
                        onChange={(e) => {
                          setExpectedQuery(e.target.value);
                          setExpectedPage(1);
                        }}
                      />
                    </label>
                  </>
                ) : (
                  <p className="expected-events-intro is-empty-hint">
                    Track expected issuer receipts here. Posting stays separate from inventory.
                  </p>
                )}
                {expectedPager.items.length === 0 ? (
                  <Empty>
                    {expectedQuery.trim()
                      ? 'No pending transfers or rewards match this search.'
                      : 'No pending transfers or rewards to show.'}
                  </Empty>
                ) : (
                  <div className="expected-events-list">
                    {expectedPager.items.map((e: R) => {
                      const status = String(e.status || 'Pending');
                      const statusClass = status.toLowerCase().replace(/\s+/g, '-');
                      const expectedQty =
                        e.quantity_expected !== null && e.quantity_expected !== undefined
                          ? Number(e.quantity_expected).toLocaleString()
                          : null;
                      const actualQty =
                        e.quantity_actual !== null && e.quantity_actual !== undefined
                          ? Number(e.quantity_actual).toLocaleString()
                          : null;
                      return (
                        <article className="expected-event-card" key={e.id}>
                          <div className="expected-event-card-main">
                            <div className="expected-event-identity">
                              <div className="expected-event-title-row">
                                <strong>{e.kind}</strong>
                                <span
                                  className={`expected-event-status is-${statusClass}`}
                                >
                                  {status}
                                </span>
                              </div>
                              {e.reference ? (
                                <span className="expected-event-ref">{e.reference}</span>
                              ) : null}
                            </div>
                            <div className="expected-event-metrics">
                              <div className="expected-event-metric">
                                <span className="detail-label">Expected</span>
                                <strong>
                                  {expectedQty ?? 'Unknown'}
                                  <small>points</small>
                                </strong>
                              </div>
                              <div className="expected-event-metric">
                                <span className="detail-label">Received</span>
                                <strong className={actualQty ? '' : 'is-empty'}>
                                  {actualQty ?? '—'}
                                  {actualQty ? <small>points</small> : null}
                                </strong>
                              </div>
                            </div>
                          </div>
                          {(() => {
                            const bookingId = String(e.booking_id || '').trim();
                            const share = expectedEventBookingSharePath(e);
                            const canRecord = !['Denied', 'Reversed'].includes(status);
                            if (!bookingId && !canRecord) return null;
                            return (
                              <div className="expected-event-card-actions">
                                {bookingId ? (
                                  <button
                                    type="button"
                                    className="btn small ghost"
                                    onClick={() => openRecord('booking', bookingId)}
                                  >
                                    Open booking
                                  </button>
                                ) : null}
                                {share ? (
                                  <button
                                    type="button"
                                    className="btn small ghost"
                                    aria-label="Copy link for booking"
                                    onClick={() => void copyWorkspacePath(share)}
                                  >
                                    Copy link
                                  </button>
                                ) : null}
                                {canRecord ? (
                                  <button
                                    className="btn small"
                                    onClick={() =>
                                      action('update_expected_event', { event_id: e.id })
                                    }
                                  >
                                    Record issuer result
                                  </button>
                                ) : null}
                              </div>
                            );
                          })()}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </Card>
            {expectedPager.total > 0 ? (
              <ListPager
                page={expectedPager.page}
                totalPages={expectedPager.totalPages}
                total={expectedPager.total}
                from={expectedPager.from}
                to={expectedPager.to}
                onPage={setExpectedPage}
                label="expected events"
              />
            ) : null}
          </div>
        )}
      </div>
    );
  } else if (page === 'Expected commissions') {
    view = (
      <CommissionsPage
        commissions={s.commissions}
        referrals={s.referrals}
        referralPayments={s.referralPayments ?? []}
        referralTerms={s.referralTerms ?? []}
        referralPaymentAdjustments={s.referralPaymentAdjustments ?? []}
        bookings={bks}
        canManage={can('manage_commissions')}
        canEditPayments={can('edit_payments')}
        payableTermsEnabled={s.payableTermsEnabled}
        today={s.today}
        action={action}
        openBooking={(id) => openRecord('booking', id)}
        copyBookingLink={(id) => {
          const path = calendarBookingSharePath(id);
          if (path) void copyWorkspacePath(path);
        }}
        newCommissionButton={
          can('manage_commissions') && newButton('Add commission', 'commission')
        }
      />
    );
  } else if (page === 'Refunds') {
    view = (
      <div className="refunds-page">
        {heading(
          'Refunds & cancellations',
          'Supplier return and customer refund follow-ups.',
          can('issue_refunds') && newButton('Record cancellation', 'cancel'),
        )}
        <div className="toolbar refunds-filter-toolbar">
          {['Outstanding', 'All'].map((x) => (
            <button
              className={filter === x ? 'btn small primary' : 'btn small'}
              key={x}
              onClick={() => {
                setFilter(x);
                setTablePage(1);
              }}
            >
              {x}
            </button>
          ))}
        </div>
        <div className="toolbar directory-toolbar refunds-search-toolbar">
          <label className="directory-search" htmlFor="refunds-search">
            {' '}
            <input
              id="refunds-search"
              type="search"
              aria-label="Search refunds"
              placeholder="Search booking #, customer or reason…"
              value={refundQuery}
              onChange={(e) => {
                setRefundQuery(e.target.value);
                setTablePage(1);
              }}
            />
          </label>
        </div>
        {(() => {
          const refundRows = s.refunds
            .filter(
              (r: R) =>
                (filter === 'All' || refundIsOutstanding(r)) &&
                refundMatchesSearch(r, refundQuery),
            )
            .slice()
            .sort((a: R, b: R) =>
              compareRefundFollowUpDue(
                { due_on: a.due_on },
                { due_on: b.due_on },
                today,
              ),
            );
          const refundPager = pageSlice<R>(refundRows, tablePage, 12);
          return (
            <div className="list-block">
              <Card title="Refund follow-ups" count={refundRows.length}>
                <div className="table-wrap payments-table refunds-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Booking / reason</th>
                        <th>Follow-up</th>
                        <th>Customer</th>
                        {canRefunds && <th className="money">Supplier</th>}
                        <th className="money">Customer refund</th>
                        <th>Status</th>
                        <th className="payments-actions-col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {refundPager.items.map((r: R) => {
                        const statusLabel = refundOutstandingStatusLabel(r);
                        const statusSettled = statusLabel === 'Paid';
                        const supplierOpen =
                          Number(r.received) < Number(r.supplier_expected);
                        const customerOpen =
                          Number(r.paid) + Number(r.handed_over ?? 0) <
                          Number(r.customer_due);
                        const chargeback = chargebackStatusLabel(
                          parseChargebackStatus(r.reason) ||
                            parseChargebackStatus(r.call_notes_latest),
                        );
                        return (
                          <tr
                            key={r.id}
                            id={`refund-row-${r.id}`}
                            className={focusRefundId === r.id ? 'is-focused' : undefined}
                          >
                            <td className="refunds-booking-cell">
                              <button
                                type="button"
                                className="booking-code"
                                onClick={() => openRecord('booking', r.booking_id)}
                              >
                                {r.code}
                              </button>
                              {r.reason ? (
                                <span className="refunds-reason" title={String(r.reason)}>
                                  {r.reason}
                                </span>
                              ) : (
                                <span className="payments-cell-muted">Not added</span>
                              )}
                              {r.call_notes_latest ? (
                                <small className="refunds-call-note" title={String(r.call_notes_latest)}>
                                  Call note: {r.call_notes_latest}
                                </small>
                              ) : null}
                              {chargeback ? <small>{chargeback}</small> : null}
                            </td>
                            <td>
                              {(() => {
                                const due = refundFollowUpDueOn(r.due_on);
                                if (!due) return <span className="muted">—</span>;
                                const urgency = refundFollowUpUrgency(due, today);
                                const label = refundFollowUpUrgencyLabel(urgency);
                                return (
                                  <>
                                    <span className="payments-cell-primary">{dateLabel(due)}</span>
                                    {label ? (
                                      <Badge
                                        tone={
                                          urgency === 'overdue'
                                            ? 'red'
                                            : urgency === 'due_today'
                                              ? 'amber'
                                              : 'gray'
                                        }
                                      >
                                        {label}
                                      </Badge>
                                    ) : null}
                                  </>
                                );
                              })()}
                            </td>
                            <td>
                              <span className="payments-cell-primary">{r.customer}</span>
                            </td>
                            {canRefunds && (
                              <td className="money">
                                <span className="payments-cell-primary">
                                  {refundValue(r, r.supplier_expected)}
                                </span>
                                <small>
                                  Received {refundValue(r, r.received)}
                                  {r.received_forms ? ` · ${r.received_forms}` : ' · Not received'}
                                </small>
                              </td>
                            )}
                            <td className="money">
                              <span className="payments-cell-primary">{money(r.customer_due)}</span>
                              <small>Paid {money(r.paid)}</small>
                            </td>
                            <td className="refunds-status-cell">
                              <span
                                className={`refund-outstanding-status${statusSettled ? ' is-settled' : ''}`}
                                title={statusLabel}
                              >
                                {statusLabel}
                              </span>
                            </td>
                            <td className="payments-actions-col">
                              <div className="payments-actions">
                                {canRefunds && supplierOpen ? (
                                  <button
                                    className="btn small"
                                    disabled={!canAction('receive_refund')}
                                    onClick={() => action('receive_refund', { refund_id: r.id })}
                                  >
                                    Receive
                                  </button>
                                ) : null}
                                {canRefunds && customerOpen ? (
                                  <button
                                    className="btn small"
                                    disabled={!canAction('pay_refund')}
                                    onClick={() => action('pay_refund', { refund_id: r.id })}
                                  >
                                    Pay customer
                                  </button>
                                ) : null}
                                <details className="row-actions-menu">
                                  <summary className="btn small ghost" aria-label="More refund actions">
                                    ···
                                  </summary>
                                  <div className="row-actions-menu-panel">
                                    <button
                                      type="button"
                                      className="btn small ghost"
                                      onClick={async () => {
                                        const path = workspaceRecordUrl('refund', r.id);
                                        await navigator.clipboard.writeText(
                                          `${window.location.origin}${path}`,
                                        );
                                        setFocusRefundId(r.id);
                                        setFocusPaymentId(null);
                                        setFilter('All');
                                        setToast('Refund link copied');
                                        if (typeof window !== 'undefined') {
                                          const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
                                          if (current !== path)
                                            window.history.replaceState(null, '', path);
                                        }
                                      }}
                                    >
                                      Copy link
                                    </button>
                                    {canRefunds && supplierOpen ? (
                                      <button
                                        className="btn small"
                                        disabled={!canAction('receive_refund')}
                                        onClick={() =>
                                          action('receive_refund', {
                                            refund_id: r.id,
                                            form: SUPPLIER_REFUND_DENIED_FORM,
                                            amount: Math.max(
                                              0,
                                              Number(r.supplier_expected) - Number(r.received),
                                            ),
                                          })
                                        }
                                      >
                                        Deny supplier
                                      </button>
                                    ) : null}
                                    {canRefunds ? (
                                      <button
                                        className="btn small"
                                        disabled={!canAction('note')}
                                        onClick={() =>
                                          action('note', {
                                            call_note: true,
                                            record_type: 'refund',
                                            record_id: r.id,
                                          })
                                        }
                                      >
                                        Call note
                                      </button>
                                    ) : null}
                                  </div>
                                </details>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {!s.refunds.length && <Empty>No refunds recorded.</Empty>}
              </Card>
              <ListPager
                page={refundPager.page}
                totalPages={refundPager.totalPages}
                total={refundPager.total}
                from={refundPager.from}
                to={refundPager.to}
                onPage={setTablePage}
                label="refunds"
              />
            </div>
          );
        })()}
      </div>
    );
  } else if (page === 'Calendar') {
    view = (
      <>
        {heading(
          'Travel calendar',
          'Live booking dates, travelers and status.',
          newButton('New booking', 'booking'),
        )}
        <TravelCalendar
          bookings={bks}
          components={s.travelComponents ?? []}
          today={today}
          open={(id) => openRecord('booking', id)}
          copyLink={async (id) => {
            const path = calendarBookingSharePath(id);
            if (!path) return;
            await navigator.clipboard.writeText(`${window.location.origin}${path}`);
            setToast('Link copied');
            if (typeof window !== 'undefined') {
              const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
              if (current !== path) window.history.replaceState(null, '', path);
            }
          }}
        />
      </>
    );
  } else if (page === 'Match') {
    const matchBookings = bks.map((row: R) => ({
      id: String(row.id),
      code: row.code == null ? null : String(row.code),
      customer: row.customer == null ? null : String(row.customer),
      customer_id: row.customer_id == null ? null : String(row.customer_id),
      customer_balance: row.customer_balance,
      booked_on: row.booked_on == null ? null : String(row.booked_on),
      confirmation: row.confirmations || row.pnr || null,
    }));
    const sources = syntheticMatchSources(matchBookings).filter(
      (source) => !matchSourceFilter || matchSourceFilter.includes(source.id),
    );
    const postedIds = [
      ...matchPosted,
      ...matchSourceIdsAlreadyPosted(
        sources,
        (s.payments as R[]).map((p) => (p.reference == null ? '' : String(p.reference))),
      ),
    ];
    const matchRows = buildMatchQueue(sources, matchBookings, {
      dismissed_ids: matchDismissed,
      held_ids: matchHeld,
      posted_ids: postedIds,
    });
    view = (
      <>
        {heading(
          'Match',
          'Bank lines, ScanPay invoices, and sheet Paid notes wait here until you confirm.',
          <button type="button" className="btn" onClick={() => go('Payments')}>
            Back to receipts
          </button>,
        )}
        <MatchQueue
          rows={matchRows}
          money={money}
          onReview={reviewMatchSuggestion}
          onDismiss={(sourceId) =>
            setMatchDismissed((ids) => (ids.includes(sourceId) ? ids : [...ids, sourceId]))
          }
          onNeedsReview={(sourceId) =>
            setMatchHeld((ids) => (ids.includes(sourceId) ? ids : [...ids, sourceId]))
          }
        />
        {matchSourceFilter ? (
          <p className="muted">
            Candidates for one booking. Nothing posts until you save one receipt.
            <button
              type="button"
              className="btn small ghost"
              onClick={() => setMatchSourceFilter(null)}
            >
              All proposals
            </button>
          </p>
        ) : null}
      </>
    );
  } else if (page === 'Unresolved') {
    const register = buildUnresolvedRegister({
      bookings: bks.map((row: R) => ({
        id: row.id == null ? null : String(row.id),
        code: row.code == null ? null : String(row.code),
        customer: row.customer == null ? null : String(row.customer),
        summary: row.summary == null ? null : String(row.summary),
        reservation_status:
          row.reservation_status == null ? null : String(row.reservation_status),
        sale:
          row.itinerary?.sale_known === false ||
          row.sale == null ||
          !Number.isFinite(Number(row.sale))
            ? null
            : Math.trunc(Number(row.sale)),
        paid:
          row.paid == null || !Number.isFinite(Number(row.paid))
            ? null
            : Math.trunc(Number(row.paid)),
        funding_cost:
          row.supplier_cost_incomplete ||
          row.funding_cost == null ||
          !Number.isFinite(Number(row.funding_cost))
            ? null
            : Math.trunc(Number(row.funding_cost)),
        supplier_cost_incomplete: Boolean(row.supplier_cost_incomplete),
        itinerary: {
          sale_known: row.itinerary?.sale_known ?? null,
          cost_status: row.itinerary?.cost_status ?? null,
        },
      })),
      payments: paymentRows.map((row: R) => ({
        id: row.id == null ? null : String(row.id),
        party: row.party == null ? null : String(row.party),
        reference: row.reference == null ? null : String(row.reference),
        direction: row.direction == null ? null : String(row.direction),
        current_amount: row.current_amount,
        allocated: row.allocated,
        commission_allocated: row.commission_allocated,
        paid_on: row.paid_on == null ? null : String(row.paid_on),
      })),
      tasks: taskRows.map((row: R) => ({
        id: row.id == null ? null : String(row.id),
        title: row.title == null ? null : String(row.title),
        status: row.status == null ? null : String(row.status),
        due_on: row.due_on == null ? null : String(row.due_on),
        record_type: row.record_type == null ? null : String(row.record_type),
        record_id: row.record_id == null ? null : String(row.record_id),
      })),
      sourceReviews: Array.isArray(s.sourceReviews) ? s.sourceReviews : [],
      sourceReviewCount: Number(s.sourceReviewCount ?? 0),
    });
    const unresolvedFilters: Array<{
      id: 'default' | UnresolvedSectionId;
      label: string;
      count: number | undefined;
    }> = [
      { id: 'default', label: 'Default list', count: undefined },
      ...register.sections
        .filter((section) => section.inDefaultList)
        .map((section) => ({
          id: section.id,
          label: section.label,
          count: section.count,
        })),
    ];
    const visibleSections = register.sections.filter((section) => {
      if (!section.inDefaultList) return false;
      if (unresolvedSection === 'default') return true;
      return section.id === unresolvedSection;
    });
    const legacy = register.sections.find((section) => section.id === 'legacy_review');
    const moneyOrRestricted = (cents: number | null | undefined) =>
      canSale ? money(cents) : 'Restricted';
    view = (
      <div className="unresolved-page">
        {heading(
          'Needs review',
          UNRESOLVED_PAGE_COPY,
          <button type="button" className="btn ghost" data-back-to-todo onClick={() => go('To-do')}>
            ← To-do
          </button>,
        )}
        <div className="unresolved-register" data-unresolved-register>
          <div className="toolbar list-filter-pills" role="tablist" aria-label="Needs review sections">
            {unresolvedFilters.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={unresolvedSection === item.id}
                className={`btn ${unresolvedSection === item.id ? 'primary' : ''}`}
                onClick={() => setUnresolvedSection(item.id)}
              >
                {item.label}
                {item.count != null ? ` (${item.count})` : ''}
              </button>
            ))}
          </div>
          {visibleSections.map((section) => (
            <Card key={section.id} title={section.label} count={section.count}>
              {section.id === 'sale_unlinked' ? (
                <div data-sale-unlinked>
                  <p className="muted">
                    Posted sale minus linked receipts. Each booking stays its own row. The
                    difference is {UNLINKED_GAP_LABEL}.
                  </p>
                  {!section.rows.length ? (
                    <Empty>No posted sale is waiting on a linked receipt.</Empty>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Customer</th>
                            <th>Booking</th>
                            <th className="money">Posted sale</th>
                            <th className="money">Linked receipts</th>
                            <th className="money">Difference</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {section.rows.map((row) => (
                            <tr key={row.id} data-sale-unlinked-row={row.booking_id}>
                              <td>{row.customer_label || row.title}</td>
                              <td>
                                <button
                                  type="button"
                                  className="btn small ghost"
                                  data-unresolved-row={row.id}
                                  onClick={() => openUnresolvedRow(row)}
                                >
                                  {row.booking_code || 'Booking'}
                                </button>
                              </td>
                              <td className="money">{moneyOrRestricted(row.posted_sale_cents)}</td>
                              <td className="money">{moneyOrRestricted(row.linked_receipt_cents)}</td>
                              <td className="money sale-unlinked-difference">
                                <span data-sale-unlinked-label={UNLINKED_GAP_LABEL}>
                                  {moneyOrRestricted(row.amount_cents)}
                                </span>
                                <small className="muted">{UNLINKED_GAP_LABEL}</small>
                              </td>
                              <td>
                                {saleUnlinkedReview.includes(String(row.booking_id || '')) ? (
                                  <span className="badge" data-sale-unlinked-review={row.booking_id}>
                                    Needs review
                                  </span>
                                ) : null}
                                {canPay ? (
                                  <button
                                    type="button"
                                    className="btn small"
                                    data-find-source={row.booking_id}
                                    onClick={() => openSaleUnlinkedSource(String(row.booking_id || ''))}
                                  >
                                    Find source
                                  </button>
                                ) : (
                                  <span className="badge">Needs review</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : !section.rows.length ? (
                <Empty>Nothing in this section.</Empty>
              ) : (
                <ul className="plain-list dashboard-todo-list">
                  {section.rows.map((row) => (
                    <li key={row.id} className="dashboard-todo-item">
                      <button
                        type="button"
                        className="dashboard-todo-main"
                        data-unresolved-row={row.id}
                        onClick={() => openUnresolvedRow(row)}
                      >
                        <strong>{row.title}</strong>
                        {row.detail ? <small>{row.detail}</small> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
          {legacy ? (
            <details className="unresolved-legacy-quarantine" data-legacy-quarantine>
              <summary>
                {UNRESOLVED_SECTION_LABELS.legacy_review}
                <span className="unresolved-section-count">
                  {' '}
                  <strong>{legacy.count}</strong>
                </span>
              </summary>
              {!legacy.rows.length ? (
                <p className="muted">No legacy rows in this sample.</p>
              ) : (
                <ul className="plain-list dashboard-todo-list">
                  {legacy.rows.map((row) => (
                    <li key={row.id} className="dashboard-todo-item unresolved-legacy-row">
                      <div className="dashboard-todo-main" data-unresolved-row={row.id}>
                        <strong>{row.title}</strong>
                        {row.detail ? <small>{row.detail}</small> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </details>
          ) : null}
        </div>
      </div>
    );
  } else if (page === 'To-do') {
    const activeTodoTab =
      todoCategory ??
      planTodoDefaultTab({
        open: openTodoCount,
        categories: planTodoCats,
        all: planTodosAll.length,
      });
    const sourceTodos =
      activeTodoTab === 'Open'
        ? planTodosOpen
        : activeTodoTab === 'All'
          ? planTodosAll
          : filterPlanTodoList(planTodosAll, activeTodoTab);
    const filteredTodos = sourceTodos.filter((item) =>
      planTodoMatchesSearch(item, todoQuery),
    );
    const todoPager = pageSlice(filteredTodos, todoPage, DEFAULT_LIST_PAGE_SIZE);
    const categoryCounts = PLAN_TODO_CATEGORIES.map((cat) => ({
      cat,
      count: planTodoCats[cat],
    }));
    const selectTodoTab = (tab: PlanTodoTab) => {
      setTodoCategory(tab);
      setTodoPage(1);
    };
    view = (
      <div className="todo-page">
        {heading('To-do', '', newButton('New task', 'task'))}
        <div
          className="toolbar transactions-toolbar todo-filter-toolbar"
          role="group"
          aria-label="To-do category"
        >
          <button
            type="button"
            className={`btn ${activeTodoTab === 'Open' ? 'primary' : ''}${
              openTodoCount === 0 ? ' is-zero-tab' : ''
            }`}
            disabled={openTodoCount === 0 && planTodosAll.length > 0}
            aria-disabled={openTodoCount === 0 && planTodosAll.length > 0}
            onClick={() => selectTodoTab('Open')}
          >
            Open ({openTodoCount})
          </button>
          {categoryCounts
            .filter((c) => c.count > 0)
            .map(({ cat, count }) => (
              <button
                type="button"
                key={cat}
                className={`btn ${activeTodoTab === cat ? 'primary' : ''}`}
                onClick={() => selectTodoTab(cat)}
              >
                {PLAN_TODO_CATEGORY_LABELS[cat]} ({count})
              </button>
            ))}
          <button
            type="button"
            className={`btn ${activeTodoTab === 'All' ? 'primary' : ''}`}
            onClick={() => selectTodoTab('All')}
          >
            All ({planTodosAll.length})
          </button>
          <button
            type="button"
            className="btn"
            data-open-unresolved
            onClick={() => go('Unresolved')}
          >
            Needs review
          </button>
        </div>
        <div className="toolbar directory-toolbar todo-search-toolbar">
          <label className="directory-search" htmlFor="todo-search">
            <input
              id="todo-search"
              type="search"
              aria-label="Search to-do"
              placeholder="Search title, detail or booking…"
              value={todoQuery}
              onChange={(e) => {
                setTodoQuery(e.target.value);
                setTodoPage(1);
              }}
            />
          </label>
        </div>
        <Card count={filteredTodos.length}>
          {!filteredTodos.length ? (
            <Empty>Nothing in this To-do view right now.</Empty>
          ) : (
            <>
              <ul className="plain-list dashboard-todo-list todo-list-page">
                {todoPager.items.map((item) => {
                  const titleParts = String(item.title || '').split(/\s·\s/);
                  const titleCode = titleParts.length > 1 ? titleParts[0] : null;
                  const titleRest =
                    titleParts.length > 1 ? titleParts.slice(1).join(' · ') : item.title;
                  const showCategory =
                    Boolean(item.category) &&
                    (activeTodoTab === 'Open' || activeTodoTab === 'All');
                  return (
                    <li key={item.id} className="dashboard-todo-item">
                      <button
                        type="button"
                        className="dashboard-todo-main"
                        onClick={() => {
                          if (item.booking_id) void openRecord('booking', item.booking_id);
                          else if (item.record_type && item.record_id)
                            void openRecord(item.record_type, item.record_id);
                          else if (item.kind === 'task') go('Tasks');
                          else {
                            setFollowupSelected('Needs Attention');
                            go('Follow-up');
                          }
                        }}
                      >
                        <strong>
                          {titleCode ? (
                            <>
                              <span className="todo-item-code">{titleCode}</span>
                              <span className="todo-item-sep"> · </span>
                              <span className="todo-item-title">{titleRest}</span>
                            </>
                          ) : (
                            titleRest
                          )}
                        </strong>
                        {showCategory && item.category ? (
                          <small className="todo-item-cat">
                            {PLAN_TODO_CATEGORY_LABELS[item.category]}
                          </small>
                        ) : null}
                        {item.detail ? <small className="todo-item-detail">{item.detail}</small> : null}
                        {item.due_on ? (
                          <small className="todo-item-due">Due {dateLabel(item.due_on)}</small>
                        ) : null}
                      </button>
                      {item.kind === 'task' && item.task_id ? (
                        <div className="dashboard-todo-actions">
                          <button
                            type="button"
                            className="btn small ghost"
                            disabled={busy}
                            onClick={() => action('complete_task', { task_id: item.task_id })}
                          >
                            Done
                          </button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              <ListPager
                page={todoPager.page}
                totalPages={todoPager.totalPages}
                total={todoPager.total}
                from={todoPager.from}
                to={todoPager.to}
                onPage={setTodoPage}
                label="items"
              />
            </>
          )}
        </Card>
      </div>
    );
  } else if (page === 'Follow-up') {
    view = (
      <>
        {heading('Operational follow-up', 'Exceptions from recorded transactions.')}
        <OperationalViews
          initialSelected={followupSelected}
          views={s.operationalViews ?? {}}
          open={(r: R) =>
            void openRecord(
              r.booking_id ? 'booking' : (r.record_type ?? 'asset'),
              r.booking_id ?? r.record_id,
            )
          }
          copyLink={copyWorkspacePath}
        />
      </>
    );
  } else if (page === 'Tasks' || page === 'Attention') {
    view = (
      <>
        {heading(
          page === 'Tasks' ? 'Tasks & follow-ups' : 'Things that need attention',
          page === 'Tasks'
            ? 'Human follow-ups alongside system-generated exceptions.'
            : 'Live checks derived from bookings, payments, assets, and refunds.',
          newButton('New task', 'task'),
        )}
        <div className="toolbar">
          <button
            className={`btn ${page === 'Tasks' ? 'primary' : ''}`}
            onClick={() => go('Tasks')}
          >
            Tasks
          </button>
          <button
            className={`btn ${page === 'Attention' ? 'primary' : ''}`}
            onClick={() => go('Attention')}
          >
            Needs attention <Badge tone="amber">{attentionMoneyBadge}</Badge>
          </button>
        </div>
        {page === 'Attention' ? (
          <>
            <div className="toolbar directory-toolbar">
              <label className="directory-search" htmlFor="attention-search">
                {' '}
                <input
                  id="attention-search"
                  type="search"
                  aria-label="Search attention"
                  placeholder="Search title, detail or booking…"
                  value={attentionQuery}
                  onChange={(e) => setAttentionQuery(e.target.value)}
                />
              </label>
              <div
                className="commissions-sample-segment"
                role="tablist"
                aria-label="Attention scope"
              >
                {(
                  [
                    ['money', 'Money'],
                    ['all', 'All'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={attentionScope === value ? 'is-active' : undefined}
                    aria-selected={attentionScope === value}
                    onClick={() => setAttentionScope(value)}
                  >
                    {label}
                    <span className="commissions-sample-count">
                      {value === 'money' ? attentionMoneyBadge : attentionAll.length}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            {(() => {
              const scoped = filterAttentionByScope(attentionAll, attentionScope);
              const filteredAttention = scoped.filter((a) =>
                followupRowMatchesSearch(a, attentionQuery),
              );
              const softOnlyEmpty =
                !filteredAttention.length &&
                !attentionQuery.trim() &&
                attentionScope === 'money' &&
                attentionAll.length > 0;
              return (
                <Card title="Open exceptions" count={filteredAttention.length}>
                  {filteredAttention.length ? (
                    attentionRows(filteredAttention)
                  ) : (
                    <Empty>
                      {attentionQuery.trim()
                        ? 'No exceptions match this search.'
                        : softOnlyEmpty
                          ? 'No money exceptions. Soft follow-ups (traveler, dates, method) are under All.'
                          : 'All current exceptions have been resolved.'}
                    </Empty>
                  )}
                </Card>
              );
            })()}
          </>
        ) : (
          <>
            <div className="toolbar directory-toolbar">
              <label className="directory-search" htmlFor="tasks-search">
                {' '}
                <input
                  id="tasks-search"
                  type="search"
                  aria-label="Search team tasks"
                  placeholder="Search title, notes or assignee…"
                  value={taskQuery}
                  onChange={(e) => setTaskQuery(e.target.value)}
                />
              </label>
            </div>
            {(() => {
              const filteredTasks = (s.tasks as R[]).filter((t) =>
                teamTaskMatchesSearch(
                  {
                    ...t,
                    assignee_name: t.assignee_id
                      ? (s.staff.find((person: R) => person.id === t.assignee_id)?.name ??
                        'Inactive staff member')
                      : null,
                  },
                  taskQuery,
                ),
              );
              const openCount = filteredTasks.filter((t) => t.status === 'Open').length;
              return (
                <Card title="Team tasks" count={openCount}>
                  {!filteredTasks.length ? (
                    <Empty>No team tasks match this search.</Empty>
                  ) : (
                    filteredTasks.map((t: R) => (
                      <div className="attention-row" key={t.id}>
                        <button
                          className="icon-button"
                          disabled={t.status === 'Done' || busy}
                          aria-label={
                            t.status === 'Done'
                              ? `Completed task: ${t.title}`
                              : `Complete task: ${t.title}`
                          }
                          onClick={() => action('complete_task', { task_id: t.id })}
                        >
                          <CheckCircle2
                            size={20}
                            color={t.status === 'Done' ? '#69977b' : '#c6d0c9'}
                          />
                        </button>
                        <div className="attention-text">
                          <strong
                            style={{
                              textDecoration: t.status === 'Done' ? 'line-through' : '',
                            }}
                          >
                            {t.title}
                          </strong>
                          <small>
                            {t.due_on ? `Due ${dateLabel(t.due_on)}` : 'No due date'} · {t.status}
                            {t.assignee_id &&
                              ` · ${s.staff.find((person: R) => person.id === t.assignee_id)?.name ?? 'Inactive staff member'}`}
                            {t.notes && ` · ${t.notes}`}
                          </small>
                        </div>
                        <Badge tone={t.priority === 'Normal' ? 'gray' : 'amber'}>
                          {t.priority}
                        </Badge>
                        <button
                          className="btn ghost"
                          onClick={() => action('update_task', { ...t, task_id: t.id })}
                        >
                          Edit
                        </button>
                        {(() => {
                          const sharePath = planTodoRecordUrl({
                            booking_id:
                              t.record_type === 'booking' ? t.record_id : undefined,
                            record_type: t.record_type,
                            record_id: t.record_id,
                          });
                          if (!sharePath) return null;
                          return (
                            <>
                              <button
                                type="button"
                                className="btn ghost"
                                onClick={() =>
                                  void openRecord(
                                    t.record_type === 'booking' ? 'booking' : t.record_type,
                                    t.record_id,
                                  )
                                }
                              >
                                {t.record_type === 'booking' ? 'Booking' : 'Open'}{' '}
                                <ChevronRight size={12} />
                              </button>
                              <button
                                type="button"
                                className="btn small ghost"
                                onClick={async () => {
                                  await navigator.clipboard.writeText(
                                    `${window.location.origin}${sharePath}`,
                                  );
                                  setToast('Link copied');
                                  if (typeof window !== 'undefined') {
                                    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
                                    if (current !== sharePath)
                                      window.history.replaceState(null, '', sharePath);
                                  }
                                }}
                              >
                                Copy link
                              </button>
                            </>
                          );
                        })()}
                      </div>
                    ))
                  )}
                </Card>
              );
            })()}
          </>
        )}
        {page === 'Attention' && s.travelerReview && (
          <Card title="Traveler source review" count={s.travelerReview.remaining}>
            <TravelerSourceReview
              review={s.travelerReview}
              parties={parties}
              save={async (data) => {
                await command('review_resolution', data);
                await refresh();
              }}
            />
          </Card>
        )}
        {page === 'Attention' && historicalPreparation && (
          <div className="detail-section" style={{ marginTop: 22 }}>
            <Card
              title="Historical booking preparation"
              count={historicalPreparation.reconciliation.totalSourceRows}
            >
              <div className="section-body">
                <p>
                  {historicalPreparation.reconciliation.uniquePreparedBookings} prepared bookings ·{' '}
                  {historicalPreparation.reconciliation.mappedSourceRows} mapped source rows ·{' '}
                  {historicalPreparation.reconciliation.counts['Needs Review']} rows need review.
                  All source fields are retained. Financial claims remain staged.
                </p>
                <label htmlFor="historical-search">
                  Find historical customer, route, confirmation or source
                </label>
                <input
                  id="historical-search"
                  value={historicalQuery}
                  onChange={(e) => setHistoricalQuery(e.target.value)}
                />
                <label htmlFor="historical-status">Preparation status</label>
                <select
                  id="historical-status"
                  value={historicalStatus}
                  onChange={(e) => setHistoricalStatus(e.target.value)}
                >
                  {[
                    'Prepared booking',
                    'Needs Review',
                    'Linked supporting row',
                    'Preserved supporting row',
                    'All',
                  ].map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
                <p className="muted">
                  Showing up to 100 matching source rows. Prepared records are separate from live
                  financial bookings.
                </p>
              </div>
              <div className="toolbar">
                <button
                  className="btn ghost"
                  disabled={historicalOffset === 0}
                  onClick={() => setHistoricalOffset(Math.max(0, historicalOffset - 100))}
                >
                  Previous
                </button>
                <span>
                  Rows {historicalOffset + 1}�{historicalOffset + historicalPreparation.rows.length}
                </span>
                <button
                  className="btn ghost"
                  disabled={!historicalPreparation.hasMore}
                  onClick={() => setHistoricalOffset(historicalOffset + 100)}
                >
                  Next
                </button>
              </div>
              {historicalPreparation.rows.map((r: R) => (
                <div className="attention-row" key={r.id}>
                  <div className="attention-text">
                    <strong>
                      {r.customer ?? 'Identity not confirmed'} · {r.route ?? r.tab}
                    </strong>
                    <small>
                      {r.workbook} · {r.tab} · row {r.row} · {(r.confirmations ?? []).join(' · ')}
                    </small>
                  </div>
                  <Badge tone="amber">{r.status}</Badge>
                  <button className="btn ghost" onClick={() => openRecord('historical', r.id)}>
                    Source details <ChevronRight size={12} />
                  </button>
                </div>
              ))}
            </Card>
          </div>
        )}
        {page === 'Attention' && s.sourceReviewCount > 0 && (
          <div className="detail-section" style={{ marginTop: 22 }}>
            <Card title="Preserved source reviews" count={s.sourceReviewCount}>
              <div className="section-body">
                <p className="subtitle">
                  Historical evidence remains separate from live bookings and payments. Showing up
                  to 100 open reviews; these records are read-only here.
                </p>
              </div>
              {s.sourceReviews.map((r: R) => (
                <div className="attention-row" key={r.id}>
                  <div className="attention-text">
                    <strong>{r.title}</strong>
                    <small>
                      {r.category} · {r.status}
                    </small>
                  </div>
                  <Badge tone="amber">Source review</Badge>
                  {s.finalIntegrityEnabled && (
                    <button
                      className="btn small"
                      onClick={() =>
                        action('review_resolution', {
                          source_key: `review_case:${r.id}`,
                          source_link: `padova.review_cases/${r.id}`,
                          issue_type: r.category,
                          status: 'Held',
                          source_locator: { review_case_id: r.id },
                        })
                      }
                    >
                      Record decision
                    </button>
                  )}
                </div>
              ))}
            </Card>
          </div>
        )}
        {page === 'Attention' && s.finalIntegrityEnabled && s.actor.role === 'OWNER' && (
          <Card title="Source resolution history" count={s.reviewResolutionEvents?.length ?? 0}>
            <div className="section-body">
              <button
                className="btn"
                onClick={() => action('review_resolution', { status: 'Held' })}
              >
                Record source review decision
              </button>
              <p className="subtitle">
                Append decisions against stable source keys. Original evidence and previously
                approved mappings remain preserved. Counts for preparation, source cases, traveler
                holds and financial flags remain separate.
              </p>
              {(s.reviewResolutionEvents ?? []).map((e: R) => (
                <p key={e.id}>
                  <strong>{e.source_key}</strong> · {e.status} · {e.decision} · {e.actor} ·{' '}
                  {dateLabel(e.created_at)}
                </p>
              ))}
            </div>
          </Card>
        )}
      </>
    );
  } else if (page === 'Accounting') {
    const movements = s.movements.filter((m: R) => m.effective_on.slice(0, 7) === month),
      prior = movements
        .filter((m: R) => m.booking_month && m.booking_month !== month)
        .reduce((a: number, m: R) => a + Number(m.amount), 0),
      net = movements.reduce((a: number, m: R) => a + Number(m.amount), 0);
    const cash = s.cashMovements
      .filter((m: R) => m.effective_on.slice(0, 7) === month)
      .reduce((a: number, m: R) => a + Number(m.amount), 0);
    const reportYear = Number(month.slice(0, 4)) || new Date().getFullYear();
    const profitByMonth = canTotalProfit
      ? buildProfitByMonth(
          bks.map((b) => ({
            booked_on: b.booked_on,
            created_at: b.created_at,
            profit: b.profit == null ? null : Number(b.profit),
            reservation_status: b.reservation_status,
          })),
        )
      : [];
    view = (
      <>
        {heading(
          'Accounting & profit',
          'On-demand reports. Company totals are Owner-only.',
          <input
            aria-label="Reporting month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="btn"
          />,
        )}
        {finance || canTotalProfit ? (
          <>
            <div className="month-report">
              <div className="metric">
                <div className="metric-label">Prior-period / bookkeeping adjustments</div>
                <div className="report-num">{money(canTotalProfit ? prior : undefined)}</div>
                <p className="subtitle">Older bookings changed this month</p>
              </div>
              <div className="metric">
                <div className="metric-label">Net monthly profit movement</div>
                <div className="report-num">{money(canTotalProfit ? net : undefined)}</div>
                <p className="subtitle">New bookings, adjustments, assets & commissions</p>
              </div>
              <div className="metric">
                <div className="metric-label">Net cash movement</div>
                <div className="report-num">{money(finance ? cash : undefined)}</div>
                <p className="subtitle">Actual receipts less actual payments</p>
              </div>
            </div>
            {canTotalProfit && (
              <>
                <Card
                  title="Profit by month"
                  action={
                    <button
                      className="btn ghost"
                      onClick={() =>
                        downloadCSV(
                          yearEndFileNames(reportYear).profit_by_month,
                          profitByMonth.map((r) => ({ ...r })),
                        )
                      }
                    >
                      <Download size={13} />
                      Export CSV
                    </button>
                  }
                >
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Month</th>
                          <th className="money">Bookings</th>
                          <th className="money">Confirmed profit</th>
                          <th className="money">Incomplete</th>
                        </tr>
                      </thead>
                      <tbody>
                        {profitByMonth.map((r) => (
                          <tr key={r.month}>
                            <td>{r.month}</td>
                            <td className="money">{r.booking_count}</td>
                            <td className="money">
                              {r.confirmed_profit_usd === 'incomplete'
                                ? 'Incomplete'
                                : `$${r.confirmed_profit_usd}`}
                            </td>
                            <td className="money">{r.incomplete_bookings}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!profitByMonth.length && (
                    <Empty>No booked months with profit data yet.</Empty>
                  )}
                  <p className="subtitle" style={{ marginTop: 10 }}>
                    Incomplete months keep Unknown profit — never shown as $0.
                  </p>
                </Card>
                <Card
                  title={`Year-end accountant pack · ${reportYear}`}
                  action={
                    <button
                      className="btn ghost"
                      onClick={() => {
                        const pack = buildYearEndExportPack({
                          year: reportYear,
                          bookings: bks,
                          payments: s.payments ?? [],
                          commissions: s.commissions ?? [],
                          referrals: s.referrals ?? [],
                          referralPayments: s.referralPayments ?? [],
                        });
                        const names = yearEndFileNames(reportYear);
                        const files: [string, Record<string, string>[]][] = [
                          [names.bookings, pack.bookings],
                          [names.payments, pack.payments],
                          [names.commissions, pack.commissions],
                          [names.referrer_payments, pack.referrer_payments],
                        ];
                        for (const [name, rows] of files) {
                          if (rows.length) downloadCSV(name, rows);
                          else
                            downloadText(
                              name,
                              rowsToCsv([
                                {
                                  note: `No ${name.replace(`padova-${reportYear}-`, '').replace('.csv', '')} rows for ${reportYear}`,
                                },
                              ]),
                            );
                        }
                        setToast(`Downloaded ${reportYear} accountant CSVs (open in Excel).`);
                      }}
                    >
                      <Download size={13} />
                      Download CSVs
                    </button>
                  }
                >
                  <p className="subtitle">
                    Bookings, payments, commissions, and referrer payments for the year of the
                    month picker. CSV opens in Excel. Staff accounts do not see this pack.
                  </p>
                </Card>
              </>
            )}
            <Card
              title="Monthly financial movements"
              action={
                <button
                  className="btn ghost"
                  onClick={() =>
                    downloadCSV(
                      `padova-profit-${month}.csv`,
                      movements.map(({ amount, ...record }: R) => ({
                        ...record,
                        amount_usd: (Number(amount) / 100).toFixed(2),
                      })),
                    )
                  }
                >
                  <Download size={13} />
                  Export CSV (USD)
                </button>
              }
            >
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Booking</th>
                      <th>Movement</th>
                      <th className="money">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.map((m: R) => (
                      <tr key={m.id}>
                        <td>{dateLabel(m.effective_on)}</td>
                        <td>{m.code ?? 'Asset sale'}</td>
                        <td>{pretty(m.kind)}</td>
                        <td className={`money ${Number(m.amount) < 0 ? 'text-red' : 'text-green'}`}>
                          {money(m.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!movements.length && <Empty>No financial movement in this month.</Empty>}
            </Card>
            <div style={{ marginTop: 22 }}>
              <Card title="Operational trial balance" action={<Badge>USD · all dates</Badge>}>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Account</th>
                        <th className="money">Debits</th>
                        <th className="money">Credits</th>
                        <th className="money">Net</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.journal.map((r: R) => (
                        <tr key={r.account}>
                          <td>{pretty(r.account)}</td>
                          <td className="money">{money(r.debit)}</td>
                          <td className="money">{money(r.credit)}</td>
                          <td className="money">{money(Number(r.debit) - Number(r.credit))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          </>
        ) : (
          <Empty>Financial reporting requires permission.</Empty>
        )}
      </>
    );
  } else if (page === 'Activity') {
    view = (
      <>
        {heading(
          'Activity history',
          'Attributed, chronological events. Financial history is append-only.',
        )}
        <div className="toolbar directory-toolbar">
          <label className="directory-search" htmlFor="activity-search">
            {' '}
            <input
              id="activity-search"
              type="search"
              aria-label="Search activity"
              placeholder="Search summary, actor or source…"
              value={activityQuery}
              onChange={(e) => {
                setActivityQuery(e.target.value);
                setTablePage(1);
              }}
            />
          </label>
        </div>
        {(() => {
          const filteredAudit = (s.audit as R[]).filter((a) =>
            auditMatchesSearch(a, activityQuery),
          );
          const activityPager = pageSlice<R>(filteredAudit, tablePage, 12);
          return (
            <div className="list-block">
              <Card title="Recent events" count={filteredAudit.length}>
                {!filteredAudit.length ? (
                  <Empty>No recent events.</Empty>
                ) : (
                  activityPager.items.map((a: R) => (
                    <div className="activity" key={a.id}>
                      <span className="activity-dot" />
                      <div>
                        <strong>{a.summary || pretty(a.kind)}</strong>
                        <p>
                          {dateTimeLabel(a.created_at)} · {a.actor_name ?? a.actor}
                          {a.source_label ? (
                            <>
                              {' · '}
                              <Badge
                                tone={
                                  a.source_channel === 'whatsapp' || a.source_channel === 'email'
                                    ? 'blue'
                                    : a.source_channel === 'import'
                                      ? 'amber'
                                      : 'gray'
                                }
                              >
                                {a.source_label}
                              </Badge>
                            </>
                          ) : null}
                        </p>
                        {bks.some((b) => b.id === a.record_id) ? (
                          <div className="activity-actions" style={{ marginTop: 8 }}>
                            <button
                              className="btn ghost"
                              onClick={() => openRecord('booking', a.record_id)}
                            >
                              Open booking <ArrowRight size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn small ghost"
                              aria-label="Copy shareable link"
                              onClick={() => {
                                const path = calendarBookingSharePath(a.record_id);
                                if (path) void copyWorkspacePath(path);
                              }}
                            >
                              Copy link
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </Card>
              <ListPager
                page={activityPager.page}
                totalPages={activityPager.totalPages}
                total={activityPager.total}
                from={activityPager.from}
                to={activityPager.to}
                onPage={setTablePage}
                label="events"
              />
            </div>
          );
        })()}
      </>
    );
  } else if (page === 'Users & Permissions') {
    view = (
      <>
        {heading('Users & permissions', 'Individual accounts, role defaults and explicit grants.')}
        {can('manage_users') ? (
          <UserAdministration />
        ) : (
          <Empty>User administration requires permission.</Empty>
        )}
      </>
    );
  } else {
    view = (
      <>
        {heading(
          'Your account & settings',
          'Your individual identity and authorized workspace settings.',
        )}
        <div className="detail-section">
          <Card title="Signed-in user">
            <div className="section-body">
              <strong>{s.actor.name}</strong>
              <p className="subtitle">
                {s.actor.role === 'OWNER' ? 'Owner / Admin' : 'Employee / Worker'} · Individual
                staff account
              </p>
              <p className="subtitle">
                Your actions are attributed to your account and recorded with a timestamp.
              </p>
            </div>
          </Card>
        </div>
        <PasswordChange />
        <PersonalRecoveryCodes />
        {can('manage_settings') && (
          <div className="detail-section">
            <Card title="Programs, instruments & holder accounts">
              <div className="section-body">
                {s.fulfillmentEnabled ? (
                  <>
                    <div className="heading-actions">
                      {newButton('Add program', 'program')}
                      {newButton('Add instrument', 'instrument')}
                      {newButton('Add holder account', 'program_account')}
                    </div>
                    {(s.programs ?? []).map((p: R) => (
                      <div className="note" key={p.id}>
                        <strong>{p.name}</strong> · {p.category}
                        {(s.instruments ?? [])
                          .filter((i: R) => i.program_id === p.id)
                          .map((i: R) => (
                            <p key={i.id}>
                              {i.name} · {i.unit} · {i.role}
                            </p>
                          ))}
                      </div>
                    ))}
                    {(s.programAccounts ?? []).map((a: R) => (
                      <p key={a.id}>
                        {a.name} · {person(a.holder_id)} · {a.ownership}
                        {a.masked_reference && ` · …${a.masked_reference}`}
                      </p>
                    ))}
                  </>
                ) : (
                  <p>
                    The incremental program/fulfillment extension is prepared locally. This
                    workspace continues using its installed adapter until the extension has been
                    reviewed and applied.
                  </p>
                )}
              </div>
            </Card>
          </div>
        )}
        {can('manage_settings') && (
          <div className="detail-section" style={{ marginTop: 22 }}>
            <Card title="Card fee defaults">
              <div className="section-body">
                <ul className="plain-list">
                  <li>
                    Customer card fee:{' '}
                    {(Number(s.feeSettings?.customer_card_fee_bps ?? 290) / 100).toFixed(2)}%
                    pass-through
                  </li>
                  <li>
                    Padova card cost:{' '}
                    {(Number(s.feeSettings?.padova_card_fee_bps ?? 270) / 100).toFixed(2)}% +{' '}
                    {money(s.feeSettings?.padova_card_fee_flat_cents ?? 30)}
                  </li>
                  {!s.feeSettingsEnabled && (
                    <li>
                      Using Plan defaults in this workspace until the fee-settings extension is
                      installed. Values still guide booking Card fee suggestions.
                    </li>
                  )}
                </ul>
                <button
                  className="btn"
                  disabled={!s.feeSettingsEnabled}
                  onClick={() =>
                    action('update_fee_settings', {
                      customer_card_fee_bps: s.feeSettings?.customer_card_fee_bps ?? 290,
                      padova_card_fee_bps: s.feeSettings?.padova_card_fee_bps ?? 270,
                      padova_card_fee_flat_cents: s.feeSettings?.padova_card_fee_flat_cents ?? 30,
                    })
                  }
                >
                  Edit card fee defaults
                </button>
              </div>
            </Card>
          </div>
        )}
        {can('manage_settings') && (
          <div className="detail-section" style={{ marginTop: 22 }}>
            <Card title="Workspace & backup administration">
              <div className="section-body">
                <button className="btn" onClick={() => action('payment_account')}>
                  Add reusable payment account
                </button>
                <ul className="plain-list">
                  {s.paymentAccounts.map((a: R) => (
                    <li key={a.id}>
                      {a.name} · {a.kind}
                      {a.last_four && ' · ' + a.last_four}
                    </li>
                  ))}
                  <li>Reporting currency: USD</li>
                  {s.operationalGate && (
                    <li>
                      Business timezone: {s.operationalGate.business_timezone}. Operational entry:{' '}
                      {s.operationalGate.operational_entry_enabled &&
                      s.operationalGate.backup_verified_at
                        ? 'Enabled'
                        : 'Locked pending independent backup and restore verification'}
                      .
                    </li>
                  )}
                  <li>Independent scheduled backups and production hosting remain unconfigured.</li>
                  <li>
                    Encrypted backup export and isolated restore checks are implemented. See
                    BUILD_STATE for operational recovery setup.
                  </li>
                </ul>
              </div>
            </Card>
          </div>
        )}
      </>
    );
  }
  return (
    <div className="app">
      {mobile && (
        <button
          className="navigation-shade"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside
        id="workspace-navigation"
        className={`sidebar ${mobile ? 'open' : ''}`}
        aria-label="Workspace navigation"
      >
        <div className="brand">
          <div className="brand-symbol">P</div>
          <div>
            <strong>PADOVA</strong>
            <small>TRAVEL OPERATIONS</small>
          </div>
          <button className="mobile-close" onClick={() => setMobile(false)} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>
        {(() => {
          const sidebarModel = buildSidebarNavModel(
            s.actor,
            sidebarCapsFromActor(s.actor, {
              canAssets,
              canCommissions,
              canRefunds,
              canPay,
              finance,
              canTotalProfit,
            }),
          );
          const moreOpen = sidebarMoreOpen ?? sidebarModel.moreDefaultOpen;
          const renderNavPage = (name: string) => {
            const I = navIconByPage[name as keyof typeof navIconByPage] ?? ClipboardList;
            const active = sidebarPageIsActive(name, page, {
              bookingRevise: Boolean(bookingRevise),
              moneyCameInMode,
            });
            return (
              <button
                key={name}
                type="button"
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => {
                  if (name === 'Payments') {
                    go('Payments');
                    setMoneyCameIn(false);
                    return;
                  }
                  go(name);
                }}
              >
                <I />
                {sidebarPageLabel(name)}
                {name === 'To-do' && openTodoCount > 0 ? (
                  <span className="nav-count">{openTodoCount}</span>
                ) : null}
              </button>
            );
          };
          return (
            <>
              <div className="nav-label">DAILY</div>
              {sidebarModel.daily.map(renderNavPage)}
              {sidebarModel.showMore ? (
                <div className="sidebar-more">
                  <button
                    type="button"
                    className="nav-label sidebar-more-toggle"
                    aria-expanded={moreOpen}
                    onClick={() => setSidebarMoreOpen(!moreOpen)}
                  >
                    MORE
                    <ChevronDown
                      size={14}
                      className={`sidebar-more-chevron${moreOpen ? ' is-open' : ''}`}
                    />
                  </button>
                  {moreOpen ? sidebarModel.advanced.map(renderNavPage) : null}
                </div>
              ) : null}
              <div className="sidebar-bottom">
                <div className="workspace-mark">
                  <span className="avatar">PT</span>
                  <div>
                    <strong>Padova Travel</strong>
                    <small>Private workspace</small>
                  </div>
                  <ShieldCheck size={15} style={{ marginLeft: 'auto' }} />
                </div>
              </div>
            </>
          );
        })()}
      </aside>
      <main className="main">
        <header className="topbar">
          <button
            className="mobile-menu"
            onClick={() => setMobile(true)}
            aria-label="Open navigation"
            aria-expanded={mobile}
            aria-controls="workspace-navigation"
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumb">
            Workspace <ChevronRight size={12} />
            <b>
              {selected
                ? 'Record details'
                : page === 'People & Families'
                  ? 'Customers'
                  : page}
            </b>
          </div>
          <div className="top-right">
            <div className="search">
              <Search size={15} color="#9ca69f" />
              <input
                aria-label="Global search"
                placeholder="Search customers, bookings, PNRs, tickets…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <kbd>Search</kbd>
            </div>
            <button
              className="icon-button"
              onClick={() => go('Attention')}
              title="Things that need attention"
            >
              <Bell size={18} />
            </button>
            {s.qaMode && (
              <details className="action-menu qa-help">
                <summary className="btn">Help</summary>
                <div className="action-menu-panel">
                  <QAReports
                    owner={s.actor.role === 'OWNER'}
                    section={
                      selected
                        ? 'Record details'
                        : page === 'People & Families'
                          ? 'Customers'
                          : page
                    }
                    booking={detail?.booking?.code ?? detail?.code ?? selected?.id ?? ''}
                  />
                </div>
              </details>
            )}
            <span className="divider" />
            <button className="avatar" onClick={() => go('Settings')} title={s.actor.name}>
              {initials(s.actor.name)}
            </button>
            {!s.localDemo && (
              <button
                className="icon-button"
                title="Sign out"
                onClick={async () => {
                  await fetch('/api/auth', { method: 'DELETE' });
                  setUnauth(true);
                  setS(null);
                  setSelected(null);
                  setDetail(null);
                  setModal(null);
                  setQuery('');
                  setPage(WORKSPACE_HOME_PAGE);
                }}
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
          {query && (
            <div className="search-results">
              {searchHits.length ? (
                searchHits.map((h, i) => (
                  <button
                    key={i}
                    className="search-result"
                    onClick={() =>
                      'open' in h && h.open
                        ? h.open()
                        : h.page
                          ? go(h.page)
                          : openRecord(h.type!, h.id!)
                    }
                  >
                    {h.label}
                    <small>{h.sub}</small>
                  </button>
                ))
              ) : (
                <Empty>
                  {/^pdv[-\s]?\d+/i.test(query.trim()) && s.qaMode
                    ? 'No matching records on QA. Production booking codes (PDV-…) usually live only on production, not in this QA database.'
                    : 'No matching records.'}
                </Empty>
              )}
            </div>
          )}
        </header>
        <div className="content">
          <FormAlert onDismiss={() => setError('')}>{error}</FormAlert>
          {view}
          <div className="footer-note">
            <span>PADOVA TRAVEL · Private operating workspace</span>
            <span>USD · All financial changes preserve history</span>
          </div>
        </div>
      </main>
      {intakeOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            if (!intakeBusy) closeIntake();
          }}
        >
          <div
            className={`modal intake-modal intake-modal-client${intakeBusy ? ' is-busy' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="intake-draft-title"
            aria-busy={intakeBusy}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head intake-modal-head">
              <div>
                <h2 id="intake-draft-title">Intake draft</h2>
                <p>
                  Paste reservation details or drop a file. We fill in what we can – you review
                  before saving.
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Close intake draft"
                onClick={() => closeIntake()}
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body intake-modal-body">
              <section className="intake-preview intake-preview-client" aria-live="polite">
                <div className="intake-preview-grid">
                  {intakeBusy && (
                    <div className="intake-loading-overlay" role="status" aria-live="assertive">
                      <span className="intake-loading-spinner" aria-hidden />
                      <strong>
                        {intakeProgress
                          ? `Uploading ${intakeProgress.processed.toLocaleString()}/${intakeProgress.total.toLocaleString()}…`
                          : intakeFile && !intakeText.trim()
                            ? `Reading ${intakeFile.name}…`
                            : 'Working…'}
                      </strong>
                      <span>Press Escape to cancel</span>
                    </div>
                  )}
                  <div className="intake-preview-left">
                    <div
                      className={`intake-paste-box${intakeDrag ? ' is-dragging' : ''}`}
                      onDragEnter={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!intakeBusy) setIntakeDrag(true);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!intakeBusy) setIntakeDrag(true);
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIntakeDrag(false);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIntakeDrag(false);
                        if (intakeBusy) return;
                        const file = e.dataTransfer.files?.[0] ?? null;
                        if (file) void chooseIntakeFile(file);
                      }}
                    >
                      <div className="intake-panel-head-row">
                        <h3>What you pasted</h3>
                      </div>
                      <textarea
                        id="intake-text"
                        className="intake-preview-raw intake-preview-editable"
                        rows={12}
                        value={intakeText}
                        disabled={intakeBusy}
                        aria-label="What you pasted"
                        placeholder="Paste Field: Value lines here…"
                        onChange={(e) => {
                          setIntakeText(e.target.value);
                          setIntakeOverrides({});
                          setIntakeRemapRow(null);
                        }}
                      />
                      <div className="intake-paste-actions">
                        <label className="intake-file-link" htmlFor="intake-file">
                          <Upload size={14} aria-hidden />
                          Drop a file or browse
                          <input
                            id="intake-file"
                            type="file"
                            className="intake-file-input"
                            disabled={intakeBusy}
                            accept=".txt,.csv,.md,.eml,.json,.pdf,.png,.jpg,.jpeg,text/plain,text/csv,message/rfc822,application/pdf,image/png,image/jpeg"
                            onChange={(e) => {
                              const file = e.target.files?.[0] ?? null;
                              void chooseIntakeFile(file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          className="intake-sample-btn"
                          disabled={intakeBusy}
                          onClick={() => {
                            setIntakeText(INTAKE_SAMPLE_PASTE);
                            setIntakeOverrides({});
                            setIntakeRemapRow(null);
                            setIntakeFile(null);
                            setIntakePreview(null);
                          }}
                        >
                          Use sample
                        </button>
                        {intakeFile && (
                          <span className="intake-file-chip">
                            {intakeFile.name}
                            <button
                              type="button"
                              className="btn small ghost"
                              disabled={intakeBusy}
                              onClick={() => {
                                setIntakeFile(null);
                              }}
                            >
                              Remove
                            </button>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="intake-preview-right">
                    <div className="intake-preview-right-head">
                      <h3>What we’ll fill in</h3>
                      {liveIntakePreview &&
                        !liveIntakePreview.unread &&
                        Boolean(intakeText.trim()) && (
                          <span className="intake-preview-count">
                            {liveIntakePreview.found} found
                            {liveIntakePreview.missing
                              ? ` · ${liveIntakePreview.missing} missing`
                              : ''}
                          </span>
                        )}
                    </div>
                    <div className="intake-preview-scroll">
                      {liveIntakePreview?.reservationBlock ? (
                        <p className="intake-preview-unread intake-reservation-gate" role="alert">
                          {liveIntakePreview.reservationBlock}
                        </p>
                      ) : null}
                      {liveIntakePreview?.unread ? (
                        <p className="intake-preview-unread" role="alert">
                          {liveIntakePreview.unreadMessage || UNREAD_FILE_MESSAGE}
                        </p>
                      ) : !intakeText.trim() ? (
                        <div className="intake-preview-empty-state">
                          <p>Mapping shows here after you paste or drop a file.</p>
                        </div>
                      ) : liveIntakePreview ? (
                        <ul className="intake-preview-rows">
                          {liveIntakePreview.rows.map((row) => {
                            const selected =
                              row.id in intakeOverrides
                                ? intakeOverrides[row.id]
                                : undefined;
                            const remapping = intakeRemapRow === row.id;
                            const remapped = selected !== undefined;
                            const required = INTAKE_REQUIRED_ROWS.has(row.id);
                            const needsAttention =
                              (row.status === 'missing' || row.status === 'confirm') &&
                              required;
                            return (
                              <li
                                key={row.id}
                                className={`${row.status}${remapped ? ' is-remapped' : ''}${remapping ? ' is-open' : ''}${needsAttention ? ' is-required-missing' : ''}`}
                              >
                                <div className="intake-preview-main">
                                  <div className="intake-preview-meta">
                                    <strong>
                                      {row.fieldLabel}
                                      {required ? (
                                        <span className="intake-required-tag">Required</span>
                                      ) : null}
                                    </strong>
                                    {(row.sourceLabel || row.sourceHint) &&
                                    (row.status === 'found' || row.status === 'confirm') ? (
                                      <small>
                                        {row.sourceLabel ? `from “${row.sourceLabel}”` : ''}
                                        {row.sourceLabel && row.sourceHint ? ' · ' : ''}
                                        {row.sourceHint || ''}
                                      </small>
                                    ) : null}
                                  </div>
                                  <div className="intake-preview-result">
                                    <span className="intake-preview-value">{row.value}</span>
                                    <span
                                      className="intake-preview-mark"
                                      aria-label={intakePreviewMarkLabel(row.status)}
                                    >
                                      {intakePreviewMark(row.status)}
                                    </span>
                                    <button
                                      type="button"
                                      className="intake-remap-toggle"
                                      disabled={
                                        intakeBusy || !liveIntakePreview.lines.length
                                      }
                                      aria-expanded={remapping}
                                      onClick={() =>
                                        setIntakeRemapRow(remapping ? null : row.id)
                                      }
                                    >
                                      {remapped ? 'Mapped' : 'Map'}
                                    </button>
                                  </div>
                                </div>
                                {remapping && (
                                  <label className="intake-remap">
                                    <span>Use paste line</span>
                                    <select
                                      autoFocus
                                      value={
                                        selected === undefined
                                          ? '__auto__'
                                          : selected || '__clear__'
                                      }
                                      disabled={intakeBusy}
                                      aria-label={`Map ${row.fieldLabel}`}
                                      onChange={(e) => {
                                        const v = e.target.value;
                                        setIntakeOverrides((prev) => {
                                          const next = { ...prev };
                                          if (v === '__auto__') delete next[row.id];
                                          else if (v === '__clear__') next[row.id] = '';
                                          else next[row.id] = v;
                                          return next;
                                        });
                                        setIntakeRemapRow(null);
                                      }}
                                    >
                                      <option value="__auto__">
                                        {row.sourceLabel
                                          ? `Auto · ${row.sourceLabel}`
                                          : 'Auto-detect'}
                                      </option>
                                      <option value="__clear__">Clear · add after</option>
                                      {liveIntakePreview.lines.map((line) => (
                                        <option key={line.id} value={line.id}>
                                          {line.label}: {line.value.slice(0, 56)}
                                          {line.value.length > 56 ? '…' : ''}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                </div>
              </section>

              <details className="intake-advanced">
                <summary>Email / WhatsApp options</summary>
                {intakeChannelStatus && (
                  <div className="intake-hint" role="status">
                    <strong>Channel status</strong>
                    <span>{intakeChannelStatus.email}</span>
                    <span>{intakeChannelStatus.whatsapp}</span>
                  </div>
                )}
                <label className="intake-email-toggle">
                  <input
                    type="checkbox"
                    checked={intakeAsEmail}
                    disabled={intakeBusy}
                    onChange={(e) => {
                      const on = e.target.checked;
                      setIntakeAsEmail(on);
                      if (on) setIntakeAsWhatsApp(false);
                    }}
                  />
                  Forwarded email (Shmuel@ or mindy@ only). Saves as an email intake draft.
                </label>
                {intakeAsEmail && (
                  <div className="intake-email-fields">
                    <label>
                      Intake mailbox
                      <select
                        value={intakeMailbox}
                        disabled={intakeBusy}
                        onChange={(e) =>
                          setIntakeMailbox(e.target.value as (typeof INTAKE_EMAIL_MAILBOXES)[number])
                        }
                      >
                        {INTAKE_EMAIL_MAILBOXES.map((box) => (
                          <option key={box} value={box}>
                            {box}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      From
                      <input
                        value={intakeEmailFrom}
                        disabled={intakeBusy}
                        placeholder="sender@example.com"
                        onChange={(e) => setIntakeEmailFrom(e.target.value)}
                      />
                    </label>
                    <label>
                      Subject
                      <input
                        value={intakeEmailSubject}
                        disabled={intakeBusy}
                        placeholder="Reservation confirmation"
                        onChange={(e) => setIntakeEmailSubject(e.target.value)}
                      />
                    </label>
                  </div>
                )}
                <label className="intake-email-toggle">
                  <input
                    type="checkbox"
                    checked={intakeAsWhatsApp}
                    disabled={intakeBusy}
                    onChange={(e) => {
                      const on = e.target.checked;
                      setIntakeAsWhatsApp(on);
                      if (on) setIntakeAsEmail(false);
                    }}
                  />
                  WhatsApp chat paste. Saves as a WhatsApp intake draft (read-only; never sends).
                </label>
                {intakeAsWhatsApp && (
                  <div className="intake-email-fields">
                    <label>
                      Chat name (optional)
                      <input
                        value={intakeWaChat}
                        disabled={intakeBusy}
                        placeholder="Customer chat"
                        onChange={(e) => setIntakeWaChat(e.target.value)}
                      />
                    </label>
                    <label>
                      From number (optional)
                      <input
                        value={intakeWaFrom}
                        disabled={intakeBusy}
                        placeholder="+1…"
                        onChange={(e) => setIntakeWaFrom(e.target.value)}
                      />
                    </label>
                  </div>
                )}
              </details>

              {intakeProgress && (
                <div className="intake-progress" role="status" aria-live="polite">
                  <div className="intake-progress-meta">
                    <strong>
                      {intakeProgress.processed.toLocaleString()} /{' '}
                      {intakeProgress.total.toLocaleString()} uploaded
                    </strong>
                    <span>
                      {intakeProgress.remaining.toLocaleString()} remaining
                      {intakeProgress.total
                        ? ` · ${Math.min(
                            100,
                            Math.round((intakeProgress.processed / intakeProgress.total) * 100),
                          )}%`
                        : ''}
                    </span>
                  </div>
                  <div
                    className="progress intake-progress-bar"
                    aria-valuemin={0}
                    aria-valuemax={intakeProgress.total}
                    aria-valuenow={intakeProgress.processed}
                  >
                    <span
                      style={{
                        width: `${
                          intakeProgress.total
                            ? Math.min(
                                100,
                                (intakeProgress.processed / intakeProgress.total) * 100,
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}
              {intakeStatus && (
                <p className="intake-status form-error" role="alert">
                  {intakeStatus}
                </p>
              )}
            </div>
            <div className="modal-footer intake-modal-footer">
              <p className="intake-preview-summary">
                {intakeBusy
                  ? intakeProgress
                    ? `Uploading ${intakeProgress.processed.toLocaleString()}/${intakeProgress.total.toLocaleString()}…`
                    : intakeFile && !intakeText.trim()
                      ? 'Reading file…'
                      : 'Working…'
                  : liveIntakePreview?.unread
                    ? 'Could not read. Paste text instead.'
                    : !intakeText.trim()
                      ? 'Paste text or Use sample to map fields'
                      : liveIntakePreview
                        ? `${liveIntakePreview.found} found · ${liveIntakePreview.missing} to add yourself`
                        : 'Paste or drop a file to preview'}
              </p>
              <div className="intake-footer-actions">
                <button
                  type="button"
                  className="btn"
                  disabled={intakeBusy}
                  onClick={() => closeIntake()}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn primary"
                  disabled={
                    intakeBusy ||
                    (!intakeText.trim() && !intakeFile) ||
                    Boolean(liveIntakePreview?.unread) ||
                    Boolean(liveIntakePreview?.reservationBlock) ||
                    !liveIntakePreview ||
                    liveIntakePreview.found === 0
                  }
                  onClick={() => {
                    void (async () => {
                      setIntakeStatus('');
                      setError('');
                      try {
                        const emlFile = Boolean(
                          intakeFile &&
                            (/\.eml$/i.test(intakeFile.name) ||
                              intakeFile.type === 'message/rfc822'),
                        );
                        const mailbox = String(intakeMailbox || '').trim() || undefined;
                        const asEmail = Boolean(intakeAsEmail || (emlFile && mailbox));
                        const asWhatsApp = Boolean(intakeAsWhatsApp && !asEmail);
                        const fromAddress = asWhatsApp
                          ? intakeWaFrom.trim() || undefined
                          : intakeEmailFrom.trim() || undefined;
                        const subject = asWhatsApp
                          ? intakeWaChat.trim() || undefined
                          : intakeEmailSubject.trim() || undefined;

                        const binary =
                          !asEmail &&
                          !asWhatsApp &&
                          intakeFile &&
                          !/\.(txt|csv|md|eml|json)$/i.test(intakeFile.name) &&
                          !/^text\//i.test(intakeFile.type || '');

                        if (!liveIntakePreview || liveIntakePreview.unread)
                          throw new Error('Review the mapping before creating a draft');
                        if (liveIntakePreview.reservationBlock)
                          throw new Error(liveIntakePreview.reservationBlock);
                        if (!intakeText.trim() && !intakeFile)
                          throw new Error('Paste reservation text or drop a file first');

                        const mappedText = applyIntakeFieldOverrides(
                          intakeText,
                          liveIntakePreview.rows,
                          intakeOverrides,
                          liveIntakePreview.lines,
                        );

                        setIntakeBusy(true);
                      setIntakeProgress(null);
                      let created = 0;
                      let lastTitle = '';

                      if (binary && intakeFile) {
                        if (!mappedText.trim()) throw new Error(UNREAD_FILE_MESSAGE);
                        setIntakeProgress({ processed: 0, total: 1, remaining: 1 });
                        const data = new FormData();
                        data.append('command_id', crypto.randomUUID());
                        data.append('file', intakeFile);
                        data.append('source', 'staff_upload');
                        data.append('text', mappedText);
                        if (fromAddress) data.append('from_address', fromAddress);
                        if (subject) data.append('subject', subject);
                        if (mailbox) data.append('mailbox', mailbox);
                        const response = await fetch('/api/booking-intake', {
                          method: 'POST',
                          body: data,
                        });
                        const result = await response.json();
                        if (!response.ok) throw new Error(result.error || 'Intake failed');
                        created = Number(result.count) || 1;
                        lastTitle = String(result.title || '');
                        setIntakeProgress({ processed: created, total: created, remaining: 0 });
                      } else {
                        let raw = mappedText;
                        if (intakeFile && !asWhatsApp && !mappedText.trim()) {
                          const fileText = await intakeFile.text();
                          const stripped =
                            looksLikeEml(fileText, intakeFile.name) ||
                            /\.eml$/i.test(intakeFile.name)
                              ? extractTextFromEml(fileText)
                              : fileText;
                          raw = stripped;
                        }
                        if (asEmail && !raw.trim())
                          throw new Error(
                            'Paste the email body or choose a .eml file; drafts never post money',
                          );
                        if (asWhatsApp && !raw.trim())
                          throw new Error(
                            'Paste the WhatsApp chat text as Field: Value; drafts never post money',
                          );
                        const entries = splitIntakeEntries(
                          raw,
                          asWhatsApp ? undefined : intakeFile?.name,
                        );
                        if (!entries.length)
                          throw new Error(
                            'Provide intake text and/or a file; drafts never post money',
                          );
                        if (entries.length > INTAKE_MAX_ENTRIES)
                          throw new Error(
                            `Intake supports up to ${INTAKE_MAX_ENTRIES.toLocaleString()} entries`,
                          );
                        const total = entries.length;
                        setIntakeProgress({ processed: 0, total, remaining: total });
                        const source = asEmail
                          ? 'email'
                          : asWhatsApp
                            ? 'whatsapp'
                            : intakeFile
                              ? 'staff_upload'
                              : 'staff_paste';
                        const filename = asWhatsApp
                          ? intakeWaChat.trim()
                            ? `whatsapp-chat:${intakeWaChat.trim()}`
                            : 'whatsapp-paste'
                          : intakeFile?.name;
                        for (let offset = 0; offset < total; offset += INTAKE_BATCH_SIZE) {
                          const batch = entries.slice(offset, offset + INTAKE_BATCH_SIZE);
                          const response = await fetch('/api/booking-intake', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              source,
                              filename,
                              command_id: crypto.randomUUID(),
                              entries: batch,
                              entry_offset: offset,
                              entry_total: total,
                              from_address: fromAddress,
                              subject,
                              mailbox: asEmail ? mailbox : undefined,
                            }),
                          });
                          const result = await response.json();
                          if (!response.ok) throw new Error(result.error || 'Intake failed');
                          created += Number(result.count) || batch.length;
                          lastTitle = String(result.title || lastTitle);
                          const processed = Math.min(
                            total,
                            Number(result.processed) || offset + batch.length,
                          );
                          setIntakeProgress({
                            processed,
                            total,
                            remaining: Math.max(0, total - processed),
                          });
                        }
                      }

                      await refresh();
                      setIntakeOpen(false);
                      resetIntakeChannels(true);
                      setToast(
                        created > 1
                          ? `${created.toLocaleString()} intake drafts created. Open each from Drafts, review, then Save Booking.`
                          : `Intake draft saved${lastTitle ? `: ${lastTitle}` : ''}. Open it from Drafts, review, then Save Booking.`,
                      );
                    } catch (err) {
                      setIntakeStatus(err instanceof Error ? err.message : 'Intake failed');
                    } finally {
                      setIntakeBusy(false);
                    }
                  })();
                }}
              >
                {intakeBusy
                  ? intakeProgress
                    ? `Uploading ${intakeProgress.processed.toLocaleString()}/${intakeProgress.total.toLocaleString()}…`
                    : 'Saving draft…'
                  : 'Create intake draft'}
              </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {invoicePreview && (
        <div className="modal-backdrop" role="presentation" onClick={() => setInvoicePreview(null)}>
          <div
            className="modal"
            role="dialog"
            aria-label="Invoice preview"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <h2>Invoice preview · Draft · {invoicePreview.preview.customer_name}</h2>
              <button type="button" className="btn" onClick={() => setInvoicePreview(null)}>
                Close
              </button>
            </div>
            <p className="note">
              Status: Draft. Sending is not connected. Draft only. Nothing emails the customer
              automatically.
            </p>
            {invoicePreview.preview.incomplete && (
              <p className="note">Some line amounts are unknown — total is incomplete.</p>
            )}
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Line</th>
                    <th className="money">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {invoicePreview.preview.lines.map((line, i) => (
                    <tr key={`${line.kind}-${i}`}>
                      <td>
                        {line.kind === 'total' ? <strong>{line.label}</strong> : line.label}
                      </td>
                      <td className="money">
                        {line.amount_cents == null ? 'Unknown' : money(line.amount_cents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {invoicePreview.preview.payment && (
              <div className="note" style={{ marginTop: 12 }}>
                <div className="detail-label">Payment receipt</div>
                {formatInvoicePaymentReceiptLines(invoicePreview.preview.payment).map((row) => (
                  <div key={row}>{row}</div>
                ))}
              </div>
            )}
            <div className="modal-actions" style={{ marginTop: 12, display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn primary"
                disabled={invoiceBusy || !can('view_sale_price')}
                onClick={() => {
                  void (async () => {
                    setInvoiceBusy(true);
                    try {
                      await command('invoice_draft', {
                        customer_id: invoicePreview.customer_id,
                        customer_name: invoicePreview.preview.customer_name,
                        lines: invoicePreview.preview.lines,
                        total_cents: invoicePreview.preview.total_cents,
                        incomplete: invoicePreview.preview.incomplete,
                        note: '',
                      });
                      setInvoicePreview(null);
                      setToast('Invoice draft saved. Status Draft.');
                      await refresh();
                      if (selected)
                        await openRecord(selected.type, selected.id, {
                          keepTab: bookingDetailTab === 'documents',
                        });
                    } catch (e) {
                      setError((e as Error).message);
                    } finally {
                      setInvoiceBusy(false);
                    }
                  })();
                }}
              >
                {invoiceBusy ? 'Saving…' : 'Save draft'}
              </button>
              <button type="button" className="btn" disabled aria-disabled="true">
                Mark sent
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  void (async () => {
                    try {
                      await navigator.clipboard.writeText(
                        formatInvoicePreviewPlainText(invoicePreview.preview),
                      );
                      setToast('Invoice text copied — paste into WhatsApp or email yourself.');
                    } catch {
                      setToast('Could not copy invoice text.');
                    }
                  })();
                }}
              >
                Copy text
              </button>
              <button type="button" className="btn" onClick={() => setInvoicePreview(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {statementPreview && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setStatementPreview(null)}
        >
          <div
            className="modal"
            role="dialog"
            aria-label="Customer statement preview"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <h2>Statement · {statementPreview.customer_name}</h2>
              <button type="button" className="btn" onClick={() => setStatementPreview(null)}>
                Close
              </button>
            </div>
            <p className="note">
              On-demand statement across bookings and payments as of{' '}
              {dateLabel(statementPreview.as_of)}. Preview only — nothing emails automatically.
              Owner sample layout still ☐ open.
            </p>
            {statementPreview.incomplete && (
              <p className="note">Some amounts are unknown — statement is incomplete.</p>
            )}
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th className="money">Charge</th>
                    <th className="money">Payment</th>
                    <th className="money">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {statementPreview.lines.map((line, i) => (
                    <tr key={`${line.date}-${i}`}>
                      <td>{line.date ? dateLabel(line.date) : '—'}</td>
                      <td>{line.label}</td>
                      <td className="money">
                        {line.charge_cents == null ? '—' : money(line.charge_cents)}
                      </td>
                      <td className="money">
                        {line.payment_cents == null ? '—' : money(line.payment_cents)}
                      </td>
                      <td className="money">
                        {line.balance_cents == null ? 'Unknown' : money(line.balance_cents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="statement-balance" style={{ marginTop: 12 }}>
              <span>Closing balance</span>
              <span>
                {statementPreview.closing_balance_cents == null
                  ? 'Unknown'
                  : money(statementPreview.closing_balance_cents)}
              </span>
            </div>
            <div className="modal-actions" style={{ marginTop: 12, display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  void (async () => {
                    try {
                      await navigator.clipboard.writeText(
                        formatCustomerStatementPlainText(statementPreview),
                      );
                      setToast('Statement text copied — paste into WhatsApp or email yourself.');
                    } catch {
                      setToast('Could not copy statement text.');
                    }
                  })();
                }}
              >
                Copy text
              </button>
              <button type="button" className="btn" onClick={() => setStatementPreview(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {modal && (
        <CommandForm
          key={modal.key}
          config={modal}
          state={s}
          onClose={() => {
            setModal(null);
            refreshRecoveryOffer();
          }}
          onCreateParty={async (data: R, key: string) => {
            // Party create merges into booking local state — skip full /api/state wait.
            return command('party', data, key);
          }}
          onInlineCommand={async (kind: string, data: R, key: string) => {
            const result = await command(kind, data, key);
            // Inline party create is merged by BookingEntry; other commands still need refresh.
            if (kind !== 'party') await refresh();
            return result;
          }}
          onSubmit={async (data: R) => {
            const r = await command(modal.kind, data, modal.key);
            await refresh();
            setModal(null);
            refreshRecoveryOffer();
            if (modal.kind === 'booking') {
              await openRecord('booking', r.id);
              setToast('Booking saved');
            } else {
              setToast('Saved. Linked balances and history updated.');
              if (modal.kind === 'party') await openRecord('person', r.id);
              else if (selected) await openRecord(selected.type, selected.id);
            }
          }}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={14} style={{ verticalAlign: 'middle', marginRight: 7 }} />
          {toast}
        </div>
      )}
      {confirmDialog}
    </div>
  );
}

function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadCSV(name: string, rows: R[]) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]),
    cell = csvCell;
  const text = [
    keys.map(cell).join(','),
    ...rows.map((r) => keys.map((k) => cell(r[k])).join(',')),
  ].join('\r\n');
  downloadText(name, text);
}
