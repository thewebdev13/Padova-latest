'use client';
import {
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type ReactNode,
  type FormEvent,
} from 'react';
import { Upload } from 'lucide-react';
import SearchableSelect from './searchable-select';
import AirportInput from './airport-input';
import FlightTripFields, { FlightTripTypeChips } from './flight-trip-fields';
import BookingProfitBreakdown from './booking-profit-breakdown';
import BookingTicketing from './booking-ticketing';
import PnrInput from './pnr-input';
import BookingTravelerDetails from './booking-traveler-details';
import {
  travelerNames,
  travelerPasteNeedsReview,
  flightEndpoints,
  flightEndpointChange,
  flightDisplayRoute,
  applyFlightTripType,
  inventoryOption,
  entryBookedCostCents,
} from '@/lib/booking-ux';
import CommandForm from './command-form';
import BookingPartySelect from './booking-party-select';
import {
  clearBookingRecovery,
  snoozeBookingRecoveryAutoOpen,
  writeBookingRecovery,
  type BookingRecovery,
} from '@/lib/booking-recovery';
import { similarTravelerName } from '@/lib/traveler-candidates';
import {
  bookingPastCarLocations,
  bookingPastHotelPlaces,
  carPlacePair,
  looksLikeDateOnlyPlace,
} from '@/lib/booking-place-options';
import { fixedMenuStyleFromRect } from '@/lib/fixed-menu-style';
import { assetUnit } from '@/lib/asset-units';
import {
  derivedTravel,
  travelDateLabels,
  alignSegmentDates,
  orderedDateChange,
  travelDateOrderIssue,
  bookingTravelEndMissingMessage,
  bookingTypeConfirmationLabel,
  bookedThroughConfirmationLabel,
  sheetSourceConfirmationLabel,
  isCap1BookingChannel,
  directCardOwner,
} from '@/lib/booking-derived';
import {
  bookingSaveGapFocusId,
  bookingSaveGaps,
  type BookingSaveGapId,
} from '@/lib/booking-save-gaps';
import {
  addEntryPaymentLine,
  entryPaymentLinesCents,
  removeEntryPaymentLine,
  type EntryPaymentLine,
} from '@/lib/booking-entry-payment-lines';
import {
  decimalUnits,
  parseList,
  PAYMENT_METHOD_OTHER,
  HOW_BOOKED_PRESETS,
  mergePaymentMethodOptions,
  resolvePaymentMethod,
  type HowBookedPreset,
} from '@/lib/entry-options';
import {
  defaultBookingCostComponentSeed,
  howBookedHint,
  howBookedVisibility,
} from '@/lib/how-booked';
import {
  computeDraftProfit,
  defaultOurCommissionSharePercent,
  profitDriverFieldsFor,
  resolveProfitFamily,
} from '@/lib/profit-by-how-booked';
import {
  buildDraftProfitDrivers,
  buildProfitComputeOptions,
  draftProfitDriversForSave,
  parsePnrCreatedBy,
} from '@/lib/draft-profit-drivers';
import {
  bookedThroughControlValue,
  buildBookedThroughOptions,
  resolveBookedThroughSelection,
} from '@/lib/booking-source-methods-ui';
import { draftListCostCents, draftListSaleCents } from '@/lib/booking-list';
import {
  HOTEL_PAID_BY_OPTIONS,
  hotelPaidByDefaultPaymentType,
  hotelPaidByHint,
  hotelPaidBySetsPadovaOwedZero,
  isHotelPaidBy,
  type HotelPaidBy,
} from '@/lib/hotel-paid-by';
import {
  GDS_COMMISSIONABLE_OPTIONS,
  gdsCommissionableHint,
  gdsCommissionExpectedSeed,
  isGdsCommissionable,
  type GdsCommissionable,
} from '@/lib/gds-commissionable';
import { hotelCommissionEntryTerms } from '@/lib/booking-commission-split';
import {
  OUTSIDE_SELLER_BP_LABEL,
  OUTSIDE_SELLER_BP_SUMMARY,
  OUTSIDE_SELLER_COST_HINT,
  OUTSIDE_SELLER_REBATE_LABEL,
  outsideSellerAllowsRebateExpected,
} from '@/lib/outside-seller';
import { sellerUnpaidEntryHint } from '@/lib/seller-unpaid';
import {
  costEstimateEntryHint,
  normalizeOtherCurrencyNote,
} from '@/lib/cost-estimate';
import {
  eligibleParty,
  providerRole,
  accountSupports,
  type DirectoryRole,
} from '@/lib/directory-eligibility';
import {
  exactSamePersonTravelerMatches,
  partyAlreadyTraveler,
  partyReusableAsTraveler,
  rolesWithTraveler,
  samePersonCustomerTravelerMatch,
} from '@/lib/same-person-traveler';
import {
  looksLikePersonName,
  oddTravelerNameMessage,
} from '@/lib/traveler-name-guard';
import {
  parseQuickPaste,
  resolveBookingSourceMethodFromPaste,
  exactEligibleMatch,
  exactPointCost,
  parsePaymentStatus,
  parseBoughtValue,
  normalizePasteValue,
  quickPasteAIInstructions,
  quickPasteExample,
} from '@/lib/quick-paste';
import { formatIntakeProvenanceLine } from '@/lib/intake-channel-label';
import {
  buildIntakeMappingPreview,
  INTAKE_REQUIRED_ROWS,
  INTAKE_SAMPLE_PASTE,
  UNREAD_FILE_MESSAGE,
  intakePreviewMark,
  intakePreviewMarkLabel,
} from '@/lib/intake-preview';
import { intakeReservationBlockReason } from '@/lib/booking-message-detect';
import {
  customerCardFeeCents,
  DEFAULT_CUSTOMER_CARD_FEE_BPS,
  isCardPaymentMethod,
  paidNowCardFeeFieldTexts,
} from '@/lib/card-fees';
import { centsToUsdInput } from '@/lib/sruly-fees';
import {
  buildStandingDealExpectations,
  mergeStandingDealExpectations,
  normalizeEntryExtraIncomeDraft,
  partyStandingDeals,
  STANDING_DEAL_BASES,
} from '@/lib/standing-deals';
import {
  extractTextFromEml,
  looksLikeEml,
  parseEmlEnvelope,
} from '@/lib/booking-intake-split';
import {
  fixedMarginPrice,
  percentagePrice,
  percentageCommission,
  sourceConfirmationLabel,
} from '@/lib/v1-entry';
import {
  transitionBookingProduct,
  bookingProductDetails,
  sellerPaymentState,
  customerReceivedAmount,
  bookingEntryPrimaryNav,
  bookingEntrySectionVisible,
  bookingEntryMoreShouldOpen,
  bookingEntryFhrMoreShouldOpen,
  bookingEntryHeldMoreShouldOpen,
  bookingEntryNotesMoreShouldOpen,
  bookingTravelMoreShouldOpen,
  bookingPercentPricingShouldOpen,
  bookingFixedMarginShouldOpen,
  bookingEntryValuesForDepth,
  otherWhatIsItText,
  type BookingEntryDepth,
} from '@/lib/booking-entry-state';
import {
  buildBookingReviseMoneyFollowups,
  buildBookingReviseSubmit,
  reviseDisplayedPaidCents,
} from '@/lib/booking-revise-entry';
import {
  BOOKING_DOCUMENT_KINDS,
  appendBookingDocument,
  bookingDocumentKindLabel,
  normalizeEntryDocumentDraft,
} from '@/lib/booking-documents';
import { useConfirmDialog } from '@/components/confirm-dialog';
import BookingEntryExpandPreview from '@/components/booking-entry-expand-preview';
import Cap1PmFieldGroup from '@/components/cap1-pm-field-group';
import { buildCap1PmEvidenceFields } from '@/lib/cap1-pm-entry';
import {
  applyOnlinePriceReference,
  creditsPointsPath,
  onlinePriceDetailsPatch,
  ownedValueFaceBasisCue,
  paidCashEvidencePatch,
  paidSheetEvidencePatch,
  tcVoucherEvidencePatch,
} from '@/lib/booking-credits-online';
import { BOOKING_ENTRY_DEPTH } from '@/lib/booking-entry-shell';
import {
  ENTRY_SEARCH_DEBOUNCE_MS,
  partyContactAutofill,
  rememberRecentPlace,
  recentPlaces,
} from '@/lib/entry-search';
type R = Record<string, any>;
type Props = {
  config: R;
  state: R;
  onClose: () => void;
  onSubmit: (data: R) => Promise<void>;
  onInlineCommand?: (kind: string, data: R, key: string) => Promise<R>;
  onCreateParty?: (data: R, key: string) => Promise<R>;
  /** Plan/mock: dedicated page — no modal popup. Default modal for legacy CommandForm only. */
  presentation?: 'modal' | 'page' | 'module';
};
function pasteTextFromUpload(raw: string, filename: string): { text: string; note: string } {
  if (looksLikeEml(raw, filename) || /\.eml$/i.test(filename)) {
    const body = extractTextFromEml(raw).trim();
    const envelope = parseEmlEnvelope(raw);
    const meta = [
      envelope.mailbox ? `mailbox ${envelope.mailbox}` : '',
      envelope.from_address ? `from ${envelope.from_address}` : '',
      envelope.subject ? `“${envelope.subject}”` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    return {
      text: body || raw,
      note: `Loaded “${filename}” as email body${meta ? ` (${meta})` : ''}. Review, then Preview or Save as intake draft.`,
    };
  }
  return {
    text: raw,
    note: `Loaded “${filename}” into paste. Review, then Preview or Save as intake draft.`,
  };
}
const products = ['Flight', 'Hotel', 'Car', 'Other'];
const componentTypes = [
  'Padova payment',
  'Customer card',
  'Outside seller',
  'Owned value',
  'Other',
];
const suppliedTypes = [
  'Complete Booking / Ticket',
  'Points / Miles',
  'Voucher / Travel Credit',
  'Certificate / Award',
  'Hotel Booking / Stay',
  'Other / Custom',
];
const usd = (v: any) => (v === '' || v == null ? undefined : decimalUnits(String(v)));
const dollars = (v: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v / 100);
const bpNet = (gross: unknown, percent: unknown) => {
  try {
    if (!gross || percent === '') return undefined;
    return percentagePrice(Number(gross), decimalUnits(String(percent ?? 35)));
  } catch {
    return undefined;
  }
};
function Field({
  label,
  children,
  full = false,
  required = false,
  error = '',
  hint,
  className = '',
}: {
  label: string;
  children: ReactNode;
  full?: boolean;
  required?: boolean;
  error?: string;
  /** Non-blocking guidance (e.g. Paid now leftover → customer credit). */
  hint?: string;
  className?: string;
}) {
  return (
    <div
      className={`form-field ${full ? 'full' : ''} ${label === 'Travelers' ? 'traveler-field' : ''} ${error ? 'has-error' : ''} ${className}`.trim()}
    >
      <label>
        {label}
        {required ? (
          <span className="req-star" aria-hidden="true">
            {' '}
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <small className="field-hint-error" role="alert">
          {error}
        </small>
      ) : hint ? (
        <small className="field-hint">{hint}</small>
      ) : null}
    </div>
  );
}

function OptionalSummary({
  title,
  hint,
  filled = 0,
}: {
  title: string;
  hint?: string;
  filled?: number;
}) {
  return (
    <summary>
      <span>
        <strong>{title}</strong>
        {hint ? <small>{hint}</small> : null}
      </span>
      <span className="optional-tag">{filled ? `${filled} filled` : 'Optional'}</span>
    </summary>
  );
}

export default function BookingEntry(props: Props) {
  const { state, onClose, onSubmit, onInlineCommand } = props;
  const moduleMode = props.presentation === 'module';
  const pageMode = props.presentation === 'page' || moduleMode;
  const isRevise = props.config.kind === 'revise';
  const reviseMoneyReadonly = Boolean(props.config.defaults?.revise_money_readonly);
  const { confirm: askConfirm, dialog: confirmDialog } = useConfirmDialog();
  const [v, setV] = useState<R>({
    product: 'Flight',
    // Mock Simple sample is RT; Expand can switch to One Way / Multi-City.
    trip_type: pageMode ? 'Round Trip' : 'One Way',
    customer_id: '',
    traveler_ids: [],
    new_travelers: [],
    payment_status: 'Unpaid',
    booked_on: state.today,
    receipt_date: state.today,
    // Mock Simple How paid defaults to Zelle (blank until staff picks still OK on Expand).
    ...(pageMode && props.config.kind !== 'revise' ? { receipt_method: 'Zelle' } : {}),
    ...props.config.defaults,
    // Sheet drafts store integer sale_cents. The form input is dollars. Never invent a sale.
    ...(() => {
      const d = props.config.defaults ?? {};
      if (d.sale != null && d.sale !== '') return {};
      const cents = draftListSaleCents({ sale_cents: d.sale_cents, sale: d.sale });
      return cents == null ? {} : { sale: (cents / 100).toFixed(2) };
    })(),
  });
  const [components, setComponents] = useState<R[]>(() => {
    const seed = props.config.defaults.components;
    if (!Array.isArray(seed) || !seed.length) {
      // Plan QA #3: blank How booked → Padova payment (not Purchased from seller).
      const base = defaultBookingCostComponentSeed();
      const costCents = draftListCostCents({ cost: props.config.defaults?.cost });
      if (costCents == null) return [base];
      return [{ ...base, cost: (costCents / 100).toFixed(2) }];
    }
    return seed.map((c: R) => ({
      ...c,
      cost_is_estimate: !!c.cost_is_estimate,
      other_currency_code: c.other_currency_code ?? c.other_currency?.code ?? '',
      other_currency_amount: c.other_currency_amount ?? c.other_currency?.amount ?? '',
      other_currency_rate: c.other_currency_rate ?? c.other_currency?.rate ?? '',
    }));
  });
  const initialPaste = String(
    props.config.defaults.recovery_paste ||
      props.config.defaults.intake_raw_text ||
      '',
  );
  const [paste, setPaste] = useState(initialPaste);
  const [pasteIssues, setPasteIssues] = useState<string[]>([]);
  const [copyStatus, setCopyStatus] = useState('');
  // Open when continuing a draft/recovery that already has paste text.
  const [quickPasteOpen, setQuickPasteOpen] = useState(() => Boolean(initialPaste.trim()));
  const [pasteDrag, setPasteDrag] = useState(false);
  const [pasteFileName, setPasteFileName] = useState('');
  /** Transient helper status: Reading PDF… / Filled N fields — never invents money. */
  const [pasteHelperStatus, setPasteHelperStatus] = useState('');
  const intakeAutoApplied = useRef(false);
  const pasteApplyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quickPasteRef = useRef<HTMLDetailsElement>(null);
  const ignoreQuickPasteToggle = useRef(false);
  const userClosedQuickPaste = useRef(false);
  const hadPasteContent = useRef(Boolean(initialPaste.trim()));
  const livePastePreview = useMemo(
    () =>
      buildIntakeMappingPreview(paste, {
        parties: (state.parties ?? []) as { name?: string }[],
      }),
    [paste, state.parties],
  );
  const intakePartyKeys = useRef(new Map<string, string>());
  const setQuickPasteOpenSafe = (open: boolean) => {
    ignoreQuickPasteToggle.current = true;
    setQuickPasteOpen(open);
    if (quickPasteRef.current) quickPasteRef.current.open = open;
    queueMicrotask(() => {
      ignoreQuickPasteToggle.current = false;
    });
  };
  useEffect(() => {
    const has = Boolean(paste.trim());
    if (!has) {
      hadPasteContent.current = false;
      userClosedQuickPaste.current = false;
      return;
    }
    // First content (or returning from empty) → open and stay until user collapses.
    if (!hadPasteContent.current && !userClosedQuickPaste.current) {
      setQuickPasteOpenSafe(true);
    }
    hadPasteContent.current = true;
  }, [paste]);
  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus(`${label} copied`);
      window.setTimeout(() => setCopyStatus(''), 2000);
    } catch {
      setCopyStatus('Clipboard unavailable');
      setPaste(value);
      window.setTimeout(() => setCopyStatus(''), 3000);
    }
  };
  const queueApplyPaste = (text: string) => {
    if (pasteApplyTimer.current) clearTimeout(pasteApplyTimer.current);
    pasteApplyTimer.current = setTimeout(() => {
      if (text.trim()) {
        if (!userClosedQuickPaste.current) setQuickPasteOpenSafe(true);
        void applyPaste(text);
      } else setPasteIssues([]);
    }, 350);
  };
  const [traveler, setTraveler] = useState(
    props.config.defaults.pending_traveler || props.config.defaults.traveler_batch || '',
  );
  /** PDF #6: odd-name confirm / use-existing before a pending chip. */
  const [travelerAddPrompt, setTravelerAddPrompt] = useState<
    | { kind: 'odd_name'; name: string; forceNew: boolean }
    | { kind: 'duplicate'; name: string; person: R; forceNew: boolean }
    | null
  >(null);
  const [, setTravelerBatch] = useState<string>('');
  const [batchReview, setBatchReview] = useState<R[]>([]);
  const ticketingCache = useRef(new Map());
  const ticketingDirty = useRef(new Set<string>());
  const hasUnsavedTicketing = () =>
    [...new Set([...ticketingDirty.current, ...ticketingCache.current.keys()])].some((id) =>
      v.traveler_ids.includes(id),
    );
  const pasteReadAbortRef = useRef<AbortController | null>(null);
  const [readingPasteFile, setReadingPasteFile] = useState(false);
  const stopPasteFileRead = (message = 'Stopped reading file.') => {
    pasteReadAbortRef.current?.abort();
    pasteReadAbortRef.current = null;
    setReadingPasteFile(false);
    setBusy(false);
    setPasteHelperStatus('');
    setError(message);
  };
  const closeBooking = async () => {
    // Plan Do-now: Cancel / Esc must work while a file read is in progress.
    if (readingPasteFile) {
      stopPasteFileRead('Stopped reading file.');
      return;
    }
    if (busy) return;
    if (hasUnsavedTicketing()) {
      const ok = await askConfirm({
        title: 'Leave without saving?',
        message: 'Traveler profile edits are not saved. Leave anyway?',
        confirmLabel: 'Leave',
        cancelLabel: 'Cancel',
        tone: 'default',
      });
      if (!ok) return;
    }
    // Server drafts are reopened from Drafts — do not keep forcing them after Cancel.
    if (props.config.defaults.draft_id) {
      recoveryFinished.current = true;
      clearBookingRecovery(state.actor.id);
    } else {
      // Keep local crash recovery, but do not auto-pop again this browser tab after Cancel.
      snoozeBookingRecoveryAutoOpen(state.actor.id);
    }
    onClose();
  };
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (ticketingCache.current.size || ticketingDirty.current.size) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const [travelerDetailsId, setTravelerDetailsId] = useState('');
  const batchLookup = useRef(0);
  const reviewTravelers = async (input = traveler) => {
    const request = ++batchLookup.current;
    setBusy(true);
    setError('');
    try {
      const names = travelerNames(input);
      if (names.length > 30) throw Error('Add up to 30 travelers at a time.');
      const review = await Promise.all(
        names.map(async (name) => {
          const r = await fetch(`/api/directory?traveler=true&q=${encodeURIComponent(name)}`);
          if (!r.ok) throw Error('Traveler lookup failed. Retry before creating people.');
          const results = (await r.json()).results.filter(
            (p: R) =>
              eligibleParty(p, 'traveler') ||
              (partyReusableAsTraveler(p) &&
                Array.isArray(p.roles) &&
                (p.roles.includes('customer') || p.roles.includes('payer'))),
          );
          const exact = results.filter((p: R) => p.name.toLowerCase() === name.toLowerCase());
          // Prefer selected customer when the pasted name is exactly that person.
          const customer = rows('parties').find((p) => p.id === v.customer_id);
          const preferCustomer =
            samePersonCustomerTravelerMatch(name, customer) && customer?.id
              ? customer.id
              : exact.length === 1
                ? exact[0].id
                : results.length
                  ? ''
                  : 'new';
          return {
            name,
            results,
            selected: preferCustomer,
            key: crypto.randomUUID(),
          };
        }),
      );
      if (request === batchLookup.current) {
        // Page mock: all-new → chips only (people created on Save). Exact matches → link now.
        if (pageMode && review.length > 0 && review.every((r) => r.selected === 'new')) {
          const existing = new Set(
            [
              ...v.new_travelers.map((n: string) => n.toLowerCase()),
              ...v.traveler_ids.map((id: string) =>
                String(rows('parties').find((p) => p.id === id)?.name || '').toLowerCase(),
              ),
            ].filter(Boolean),
          );
          const toAdd = review
            .map((r) => r.name)
            .filter((n) => !existing.has(n.toLowerCase()));
          if (toAdd.length) change('new_travelers', [...v.new_travelers, ...toAdd]);
          setBatchReview([]);
          setTraveler('');
          setError('');
          return;
        }
        setBatchReview(review);
        if (
          pageMode &&
          review.length > 0 &&
          review.every((r) => r.selected) &&
          !review.some(
            (r) =>
              r.results.filter((p: R) => p.name.toLowerCase() === r.name.toLowerCase()).length > 1,
          )
        ) {
          await confirmTravelers(review);
        }
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const travelerAlreadyNames = () =>
    new Set(
      [
        ...v.new_travelers.map((n: string) => n.toLowerCase()),
        ...v.traveler_ids.map((id: string) =>
          String(rows('parties').find((p) => p.id === id)?.name || '').toLowerCase(),
        ),
      ].filter(Boolean),
    );

  /** Feedback #1/#6: pending chip only — Customer row is created on booking Save. */
  const pushNewTravelerChip = (rawName: string) => {
    const label = String(rawName || '').trim();
    if (!label) return false;
    const existing = travelerAlreadyNames();
    if (existing.has(label.toLowerCase())) {
      setTraveler('');
      armTravelerChip(false);
      setTravelerAddPrompt(null);
      setError('');
      return true;
    }
    change('new_travelers', [...v.new_travelers, label]);
    setTraveler('');
    armTravelerChip(false);
    setTravelerAddPrompt(null);
    setBatchReview([]);
    setError('');
    travelerInput.current?.focus();
    return true;
  };

  /**
   * PDF #6 gates before linking or pending chip:
   * 1) odd name → confirm (even if a junk Customer already exists)
   * 2) forceNew + same name exists → Use existing first
   * 3) Enter on unique existing → link (no second Customer)
   * Never posts a party / Activity until booking Save (pending path).
   */
  const requestPendingTraveler = (
    rawName: string,
    opts?: {
      forceNew?: boolean;
      skipOddConfirm?: boolean;
      skipDuplicateOffer?: boolean;
    },
  ) => {
    const label = String(rawName || '').trim();
    if (!label) return;
    const forceNew = Boolean(opts?.forceNew);
    if (!opts?.skipOddConfirm && !looksLikePersonName(label)) {
      setTravelerAddPrompt({ kind: 'odd_name', name: label, forceNew });
      return;
    }
    const exact = exactSamePersonTravelerMatches(label, [
      ...travelerResults,
      ...rows('parties'),
    ]).filter((p) => partyReusableAsTraveler(p));
    const notYetLinked = exact.filter((p) => !v.traveler_ids.includes(String(p.id)));
    if (exact.length === 1 && v.traveler_ids.includes(String(exact[0].id))) {
      setTraveler('');
      armTravelerChip(false);
      setTravelerAddPrompt(null);
      return;
    }
    if (!opts?.skipDuplicateOffer && notYetLinked.length > 1) {
      setError('Choose which existing person to use as traveler.');
      setTravelerAddPrompt(null);
      return;
    }
    if (!opts?.skipDuplicateOffer && notYetLinked.length === 1) {
      if (forceNew) {
        // SAMPLE: Add as new when a match exists → offer Use existing first.
        setTravelerAddPrompt({
          kind: 'duplicate',
          name: label,
          person: notYetLinked[0] as R,
          forceNew,
        });
        return;
      }
      // Enter / blur: unique match → reuse that person (no pending duplicate).
      setTravelerAddPrompt(null);
      void linkTravelerPerson(notYetLinked[0] as R);
      return;
    }
    pushNewTravelerChip(label);
  };

  const removeLastTravelerChip = () => {
    if (v.new_travelers.length) {
      change('new_travelers', v.new_travelers.slice(0, -1));
      return true;
    }
    if (v.traveler_ids.length) {
      change('traveler_ids', v.traveler_ids.slice(0, -1));
      return true;
    }
    return false;
  };

  /**
   * Mock Simple travelers picker:
   * - First + last (spaces OK, no comma) = one person → pick existing or chip as new.
   * - Commas / newlines / safe "and" = multi paste → chips (people on Save).
   * Feedback #1: never invent a standalone “person” row for half-typed text.
   * Feedback #6: new names stay pending until Save; odd names / duplicates confirm first.
   */
  const commitMockTravelerPaste = (raw: string, opts?: { forceNew?: boolean }) => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return;
    const names = travelerNames(trimmed);
    const ambiguousPhrase =
      travelerPasteNeedsReview(trimmed) &&
      (names.length > 1 || /\band\b/i.test(trimmed));
    if (ambiguousPhrase) {
      void reviewTravelers(trimmed);
      return;
    }
    const multi =
      names.length > 1 || /[,\r\n]/.test(trimmed) || (/\band\b/i.test(trimmed) && names.length > 1);
    if (!multi && names.length <= 1) {
      // One person: never split on spaces. Odd-name + duplicate gates, then link or pending.
      const label = (names[0] || trimmed).trim();
      if (!label) return;
      requestPendingTraveler(label, { forceNew: Boolean(opts?.forceNew) });
      return;
    }
    const list = names.length ? names : [trimmed];
    const existing = travelerAlreadyNames();
    const odd = list.filter((n) => !looksLikePersonName(n));
    if (odd.length) {
      setTravelerAddPrompt({ kind: 'odd_name', name: odd[0], forceNew: false });
      setError(
        odd.length === 1
          ? oddTravelerNameMessage(odd[0])
          : `${odd.length} pasted names don’t look like names. Fix them, or add one at a time.`,
      );
      return;
    }
    const toAdd = list.filter((n) => !existing.has(n.toLowerCase()));
    if (toAdd.length) change('new_travelers', [...v.new_travelers, ...toAdd]);
    setTraveler('');
    armTravelerChip(false);
    setTravelerAddPrompt(null);
    setBatchReview([]);
    setError('');
  };

  const confirmTravelers = async (rowsIn = batchReview) => {
    if (!rowsIn.length || rowsIn.some((r) => !r.selected)) return;
    setBusy(true);
    setError('');
    try {
      const ids: string[] = [];
      const customer = rows('parties').find((p) => p.id === v.customer_id);
      const pendingNames: string[] = [];
      for (const row of rowsIn) {
        if (row.selected === 'new') {
          // Plan: typed name matches selected customer → reuse, do not create a duplicate.
          if (samePersonCustomerTravelerMatch(row.name, customer) && customer?.id) {
            if (!partyAlreadyTraveler(customer) && onInlineCommand) {
              const nextRoles = rolesWithTraveler(customer.roles);
              await onInlineCommand(
                'edit_party',
                {
                  party_id: customer.id,
                  name: customer.name,
                  email: customer.email ?? '',
                  phone: customer.phone ?? '',
                  roles: nextRoles,
                  details: customer.details ?? {},
                  reason: 'Add traveler role — same person as customer (Plan one record)',
                },
                row.key || crypto.randomUUID(),
              );
              setExtra((old) => ({
                ...old,
                parties: [...(old.parties ?? []), { ...customer, roles: nextRoles }],
              }));
            }
            ids.push(customer.id);
            continue;
          }
          // PDF #6: page booking form keeps new names pending until Save.
          if (pageMode) {
            pendingNames.push(String(row.name || '').trim());
            continue;
          }
          if (!props.onCreateParty) throw Error('Traveler creation is unavailable.');
          const p = await props.onCreateParty(
            { name: row.name, kind: 'person', roles: ['traveler'] },
            row.key,
          );
          ids.push(p.id);
          setExtra((old) => ({
            ...old,
            parties: [
              ...(old.parties ?? []),
              { name: row.name, kind: 'person', roles: ['traveler'], ...p },
            ],
          }));
        } else {
          const picked =
            row.results?.find((p: R) => p.id === row.selected) ||
            rows('parties').find((p) => p.id === row.selected);
          if (picked && !partyAlreadyTraveler(picked) && onInlineCommand) {
            const nextRoles = rolesWithTraveler(picked.roles);
            await onInlineCommand(
              'edit_party',
              {
                party_id: picked.id,
                name: picked.name,
                email: picked.email ?? '',
                phone: picked.phone ?? '',
                roles: nextRoles,
                details: picked.details ?? {},
                reason: 'Add traveler role — same person (Plan one record)',
              },
              crypto.randomUUID(),
            );
            setExtra((old) => ({
              ...old,
              parties: [...(old.parties ?? []), { ...picked, roles: nextRoles }],
            }));
          }
          ids.push(row.selected);
        }
      }
      const pendingClean = pendingNames.filter(Boolean);
      setV((old) => {
        const already = new Set([
          ...old.new_travelers.map((n: string) => n.toLowerCase()),
          ...old.traveler_ids.map((id: string) =>
            String(rows('parties').find((p) => p.id === id)?.name || '').toLowerCase(),
          ),
        ]);
        const addPending = pendingClean.filter((n) => !already.has(n.toLowerCase()));
        return {
          ...old,
          traveler_ids: [...new Set([...old.traveler_ids, ...ids])],
          new_travelers: addPending.length
            ? [...old.new_travelers, ...addPending]
            : old.new_travelers,
          traveler_batch: '',
        };
      });
      setExtra((old) => ({
        ...old,
        parties: [
          ...(old.parties ?? []),
          ...rowsIn.flatMap((row) => row.results.filter((p: R) => p.id === row.selected)),
        ],
      }));
      setBatchReview([]);
      setTravelerBatch('');
      setTraveler('');
      setTravelerAddPrompt(null);
      travelerInput.current?.focus();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const travelerInput = useRef<HTMLInputElement>(null);
  const travelerControlRef = useRef<HTMLDivElement>(null);
  const [travelerResults, setTravelerResults] = useState<R[]>([]);
  const [travelerSearching, setTravelerSearching] = useState(false);
  const [travelerSearchFailed, setTravelerSearchFailed] = useState(false);
  /** Feedback #1: empty-input Backspace/Delete arms last chip, then removes it. */
  const [travelerChipArmed, setTravelerChipArmed] = useState(false);
  /** Sync arm flag so two quick Backspaces cannot both see “unarmed”. */
  const travelerChipArmedRef = useRef(false);
  const armTravelerChip = (on: boolean) => {
    travelerChipArmedRef.current = on;
    setTravelerChipArmed(on);
  };
  /** Feedback #1: highlighted row in the traveler match / Add menu. */
  const [travelerMenuHighlight, setTravelerMenuHighlight] = useState(0);
  const travelerCreation = useRef<{ name: string; key: string; pending?: boolean } | null>(null);
  useEffect(() => {
    const names = travelerNames(traveler);
    // Multi-name paste: modal still opens yellow review; page mock never live-opens it.
    if (names.length > 1) {
      if (pageMode) {
        setTravelerResults([]);
        setTravelerSearching(false);
        return;
      }
      const timer = setTimeout(() => void reviewTravelers(traveler), 180);
      return () => {
        clearTimeout(timer);
        batchLookup.current++;
      };
    }
    if (!traveler.trim()) {
      setTravelerResults([]);
      setTravelerSearching(false);
      setTravelerSearchFailed(false);
      return;
    }
    // Single name (first + last with spaces OK): live directory search — cancel in-flight; no form lock.
    setTravelerSearchFailed(false);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setTravelerSearching(true);
      fetch(`/api/directory?traveler=true&q=${encodeURIComponent(traveler)}`, {
        signal: controller.signal,
      })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((r) => {
          setTravelerResults(r.results);
          setTravelerSearching(false);
          setTravelerSearchFailed(false);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setTravelerSearching(false);
            setTravelerSearchFailed(true);
          }
        });
    }, ENTRY_SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [traveler, pageMode]);
  const [error, setError] = useState('');
  const [attemptedSave, setAttemptedSave] = useState(false);
  const [highlightedSaveGap, setHighlightedSaveGap] = useState('');
  const [paymentDraftError, setPaymentDraftError] = useState('');
  /** One click / Enter must append one line. Blocks a second handler in the same turn. */
  const paymentAddLock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [inline, setInline] = useState<R | null>(null);
  const [howBooked, setHowBooked] = useState<HowBookedPreset | ''>(() => {
    const raw = String(props.config.defaults?.how_booked || '').trim();
    return (HOW_BOOKED_PRESETS as readonly string[]).includes(raw)
      ? (raw as HowBookedPreset)
      : '';
  });
  const [moreOpen, setMoreOpen] = useState(() =>
    bookingEntryMoreShouldOpen(props.config.defaults ?? {}),
  );
  // Page New + Edit open Simple by default; list-open / Save-and-open may seed Expand.
  const [entryDepth, setEntryDepth] = useState<BookingEntryDepth>(() => {
    const seeded = String(props.config.defaults?.entry_depth || '');
    if (seeded === BOOKING_ENTRY_DEPTH.expand || seeded === BOOKING_ENTRY_DEPTH.simple) {
      return seeded;
    }
    return props.presentation === 'page' || props.presentation === 'module'
      ? BOOKING_ENTRY_DEPTH.simple
      : BOOKING_ENTRY_DEPTH.expand;
  });
  const howVis = howBookedVisibility(howBooked);
  const primaryNav = bookingEntryPrimaryNav(entryDepth);
  const simpleMode = entryDepth === 'simple';
  /** Page Expand = Plan depth on top of mock card (tabs — not old Legal name shell). */
  const pageExpand = pageMode && !simpleMode;
  /** Page New+Edit always uses mock one-card layout (Simple and Expand). */
  const mockCard = pageMode;
  /** Simple-only chrome (footer calc, no How/Cost/More tabs). */
  const mockSimple = pageMode && simpleMode;
  // Page Simple: primary Save opens the shareable booking URL (list stays one click away).
  const openAfterSaveRef = useRef(true);
  useEffect(() => {
    if (bookingEntryMoreShouldOpen(v)) setMoreOpen(true);
  }, [
    v.referring_organization_id,
    v.held_pnr,
    v.ticketing_deadline,
    v.program_rate_name,
    v.program_perks,
    v.program_benefit_gained,
    v.additional_charge,
    v.additional_charge_note,
    v.notes,
    v.price_breakdown_note,
    v.summary_override,
    v.document_label,
    v.document_url,
    v.document_note,
    v.extra_income_label,
    v.extra_income_percent,
    v.extra_income_note,
    v.tax_amount,
    v.tax_bearer,
  ]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Nested dialogs / open comboboxes handle Escape themselves (stopPropagation).
      if (inline || travelerDetailsId) return;
      // Plan Do-now: Esc always stops a stuck file read; other busy states stay protected.
      if (readingPasteFile) {
        event.preventDefault();
        stopPasteFileRead('Stopped reading file.');
        return;
      }
      if (busy) return;
      event.preventDefault();
      void closeBooking();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, readingPasteFile, inline, travelerDetailsId]);
  const [extra, setExtra] = useState<Record<string, R[]>>({});
  const [hotelDirectoryHits, setHotelDirectoryHits] = useState<R[]>([]);
  const [hotelDirectoryNote, setHotelDirectoryNote] = useState('');
  /** Optional corp/IATA override only — Property / Hotel is the real hotel field. */
  const [hotelDirectoryQuery, setHotelDirectoryQuery] = useState('');
  const [hotelTipsOpen, setHotelTipsOpen] = useState(false);
  const [travelerMenuStyle, setTravelerMenuStyle] = useState<CSSProperties | undefined>();
  const [recoveryAvailable, setRecoveryAvailable] = useState(true);
  const recovery = useRef<BookingRecovery | null>(null);
  const recoveryFinished = useRef(false);
  recovery.current = {
    version: 1,
    actorId: state.actor.id,
    commandKey: props.config.key,
    savedAt: new Date().toISOString(),
    values: v,
    components,
    traveler,
    paste,
  };
  useEffect(() => {
    if (!recoveryFinished.current && recovery.current?.commandKey)
      setRecoveryAvailable(writeBookingRecovery(recovery.current));
  }, [v, components, traveler, paste]);
  useEffect(() => {
    const persist = () => {
      if (!recoveryFinished.current && recovery.current?.commandKey)
        writeBookingRecovery(recovery.current);
    };
    window.addEventListener('pagehide', persist);
    return () => {
      persist();
      window.removeEventListener('pagehide', persist);
    };
  }, []);
  const [entitySearch, setEntitySearch] = useState<Record<string, string>>({});
  const can = (p: string) => state.actor.role === 'OWNER' || state.actor.permissions.includes(p);
  const change = (key: string, value: any) => {
    if (key === 'received') setPaymentDraftError('');
    if (key === 'trip_type') {
      setV((old) => applyFlightTripType(old, value));
      return;
    }
    setV((old) => {
      const next: R = {
        ...old,
        [key]: value,
        ...(key === 'sale' ? { sale_touched: true } : {}),
        ...(key === 'source_method_id' && value !== old.source_method_id
          ? { award_program_id: '', source_profile_id: '' }
          : {}),
        ...(key === 'payment_status'
          ? { received: '', received_manual: false, customer_status_unresolved: false }
          : {}),
        ...(key === 'received'
          ? {
              received_manual: true,
              payment_status: Number(value) > 0 ? 'Partial' : 'Unpaid',
              customer_status_unresolved: false,
            }
          : {}),
      };
      // Plan: Paid now + Card → suggest separate card fee (not mixed into sale).
      if (key === 'receipt_method' || key === 'received' || key === 'payment_status') {
        const suggested = paidNowCardFeeFieldTexts(
          next.received,
          next.receipt_method,
          state.feeSettings,
        );
        if (!suggested) {
          next.receipt_customer_card_fee = '';
          next.receipt_padova_card_cost = '';
        } else if (key === 'receipt_method' || key === 'received' || key === 'payment_status') {
          next.receipt_customer_card_fee = suggested.customer_card_fee;
          next.receipt_padova_card_cost = suggested.padova_card_cost;
        }
      }
      if (key === 'travel_start' || key === 'travel_end') {
        const aligned = orderedDateChange(
          old.travel_start,
          old.travel_end,
          key === 'travel_start' ? 'earlier' : 'later',
          value,
        );
        next.travel_start = aligned.earlier;
        next.travel_end = aligned.later;
      }
      return next;
    });
  };
  const changeProduct = (product: string) =>
    setV((old) => {
      return transitionBookingProduct(old, product, rows('bookingSourceMethods'));
    });
  const patch = (i: number, key: string, value: any) =>
    setComponents((old) =>
      old.map((c, j) =>
        i === j
          ? {
              ...c,
              [key]: value,
              ...(key === 'method' ? { account_id: '' } : {}),
              ...(['bp_gross_points', 'bp_rebate_percent'].includes(key) && c.use_bp_economics
                ? {
                    quantity:
                      bpNet(
                        key === 'bp_gross_points' ? value : c.bp_gross_points,
                        key === 'bp_rebate_percent' ? value : c.bp_rebate_percent,
                      )?.toString() ?? '',
                  }
                : {}),
              ...(key === 'supplied'
                ? {
                    supplied_unresolved: false,
                    ...(value !== 'Points / Miles' ? { use_bp_economics: false } : {}),
                    quantity: '',
                    quoted_rate: '',
                    rate_unit: value === 'Points / Miles' ? 'cents per point' : '',
                    instrument_id: '',
                    program_id: '',
                    face_value: '',
                  }
                : {}),
              ...(key === 'payment_status' ? { paid: '', seller_status_unresolved: false } : {}),
              ...(key === 'paid'
                ? {
                    payment_status: Number(value) > 0 ? 'Partial' : 'Unpaid',
                    seller_status_unresolved: false,
                  }
                : {}),
            }
          : c,
      ),
    );
  const rows = (source: string) =>
    [...(extra[source] ?? []), ...(state[source] ?? [])].filter(
      (r: R, i: number, a: R[]) => a.findIndex((x) => x.id === r.id) === i,
    );
  const text = (
    key: string,
    label: string,
    type = 'text',
    required = false,
    large = false,
    fieldError = '',
    /** Native date/number min. Travel end uses the start date so earlier days are disabled. */
    inputMin?: string | number,
    inputMax?: string | number,
  ) => (
    <Field
      key={key}
      label={label}
      full={large}
      required={required}
      error={fieldError}
      className={highlightedSaveGap === key ? 'is-save-target' : ''}
    >
      {large ? (
        <textarea
          id={`save-field-${key}`}
          aria-label={label}
          rows={2}
          value={v[key] ?? ''}
          onInput={(e) => {
            e.currentTarget.style.height = 'auto';
            e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
          }}
          onChange={(e) => change(key, e.target.value)}
        />
      ) : (
        <input
          id={`save-field-${key}`}
          aria-label={label}
          type={type}
          title={
            type === 'date' && inputMin
              ? `${label} cannot be before ${inputMin}`
              : undefined
          }
          step={type === 'number' ? '0.01' : undefined}
          min={
            type === 'number'
              ? inputMin != null
                ? inputMin
                : 0
              : type === 'date' && inputMin != null
                ? String(inputMin)
                : undefined
          }
          max={type === 'date' && inputMax != null && inputMax !== '' ? String(inputMax) : undefined}
          value={v[key] ?? ''}
          onInput={(e) => {
            if (type === 'date' || type === 'datetime-local') change(key, e.currentTarget.value);
          }}
          onChange={(e) => change(key, e.target.value)}
        />
      )}
    </Field>
  );
  const select = (
    key: string,
    label: string,
    values: string[],
    set = (value: string) => change(key, value),
    value = v[key] ?? '',
    required = false,
  ) => (
    <Field label={label} required={required}>
      <SearchableSelect
        id={`entry-${key}`}
        label={label}
        value={value}
        hideCount
        options={values.map((s) => ({
          value: s,
          label: key.startsWith('type-')
            ? (
                {
                  'Padova payment': 'Paid by Padova',
                  'Customer card': 'Customer paid provider',
                  'Outside seller': 'Purchased from seller',
                  'Owned value': 'Use Padova points / credit',
                  Other: 'Other / custom',
                } as Record<string, string>
              )[s] || s
            : s,
        }))}
        onChange={set}
      />
    </Field>
  );
  const entity = (
    key: string,
    label: string,
    source: string,
    kind: string,
    defaults: R = {},
    set = (value: string) => change(key, value),
    value = v[key] ?? '',
    filter = (r: R) => true,
  ) => (
    <Field
      label={label}
      required={Boolean(defaults.required)}
      error={String(defaults.fieldError || '')}
    >
      <>
        {source === 'parties' ? (
          <BookingPartySelect
            id={`entry-${key}`}
            label={label}
            role={
              (defaults.roles?.[0] ??
                (key === 'provider_id' ? providerRole(v.product) : 'customer')) as DirectoryRole
            }
            allowedIds={key.startsWith('owner-') ? [v.customer_id, ...v.traveler_ids] : undefined}
            value={value}
            compactCreate={mockCard && key === 'customer_id'}
            initial={rows(source)
              .filter(filter)
              .filter((p) =>
                key.startsWith('owner-')
                  ? [v.customer_id, ...v.traveler_ids].includes(p.id)
                  : eligibleParty(
                      p,
                      (defaults.roles?.[0] ??
                        (key === 'provider_id'
                          ? providerRole(v.product)
                          : 'customer')) as DirectoryRole,
                    ),
              )}
            onChange={set}
            onSelectParty={
              key === 'customer_id'
                ? (party) => {
                    const contact = partyContactAutofill(party);
                    setV((old) => ({
                      ...old,
                      // Autofill known phone/email from selected party — never invent.
                      intake_customer_phone: contact.phone || old.intake_customer_phone || '',
                      intake_customer_email: contact.email || old.intake_customer_email || '',
                      // Never touch Sale from customer select.
                    }));
                  }
                : undefined
            }
            createDefaults={
              key === 'customer_id'
                ? {
                    phone: String(v.intake_customer_phone ?? ''),
                    email: String(v.intake_customer_email ?? ''),
                    notes: String(v.intake_customer_notes ?? ''),
                  }
                : undefined
            }
            onCreate={
              !key.startsWith('owner-') && onInlineCommand
                ? async (name, commandKey, partyKind, extras) => {
                    const role =
                      defaults.roles?.[0] ??
                      (key === 'provider_id' ? providerRole(v.product) : 'customer');
                    const details = {
                      ...(defaults.details ?? {}),
                      ...(extras?.notes
                        ? { relationship_notes: extras.notes.slice(0, 2000) }
                        : {}),
                    };
                    const data = {
                      ...defaults,
                      name,
                      kind:
                        partyKind ??
                        defaults.kind ??
                        (['airline', 'property', 'rental', 'commission_payer'].includes(role)
                          ? 'company'
                          : 'person'),
                      roles: [role],
                      phone: extras?.phone?.slice(0, 100) || '',
                      email: extras?.email || '',
                      details,
                    };
                    // Do not lock the whole booking form — party create is local + fast.
                      const result = await onInlineCommand('party', data, commandKey);
                      const row = { ...data, ...result };
                      setExtra((old) => ({ ...old, parties: [...(old.parties ?? []), row] }));
                      return row;
                  }
                : undefined
            }
          />
        ) : (
          <SearchableSelect
            onSearch={(query) => setEntitySearch((old) => ({ ...old, [key]: query }))}
            id={`entry-${key}`}
            label={label}
            value={value}
            options={rows(source)
              .filter(filter)
              .map((r: R) => ({
                ...(source === 'assets'
                  ? inventoryOption(r, assetUnit(r))
                  : { value: r.id, label: r.name }),
              }))}
            onChange={set}
            hideCount
            onAdd={
              !key.startsWith('owner-') && onInlineCommand
                ? (name) =>
                    setInline({
                      kind,
                      source,
                      defaults: { ...defaults, ...(name ? { name } : {}) },
                      set,
                    })
                : undefined
            }
            addLabel={(name) => {
              const item =
                source === 'bookingSourceMethods'
                  ? 'booking method'
                  : source === 'bookingSourceProfiles'
                    ? 'profile'
                    : source === 'paymentAccounts'
                      ? 'card / account'
                      : source === 'assets'
                        ? 'Padova inventory'
                        : label.toLowerCase();
              return name ? `Add “${name}” as a new ${item}` : `Add new ${item}`;
            }}
            emptyLabel={
              source === 'bookingSourceProfiles'
                ? `No matching ${defaults.provider ?? ''} profiles. Add one below.`
                : undefined
            }
          />
        )}
      </>
      {source === 'bookingSourceProfiles' && onInlineCommand && !value ? (
      <div className="inline-actions">
          <button
            type="button"
            className="btn small"
            onClick={() =>
              setInline({
                kind,
                source,
                defaults: {
                  ...defaults,
                  ...(entitySearch[key]?.trim() ? { name: entitySearch[key].trim() } : {}),
                },
                set,
              })
            }
          >
            + New profile
          </button>
      </div>
      ) : null}
    </Field>
  );
  const linkTravelerPerson = async (person: R, editDetails = false) => {
    let linked = person;
    if (!partyAlreadyTraveler(person) && onInlineCommand) {
      const nextRoles = rolesWithTraveler(person.roles);
      try {
        const updated = await onInlineCommand(
          'edit_party',
          {
            party_id: person.id,
            name: person.name,
            email: person.email ?? '',
            phone: person.phone ?? '',
            roles: nextRoles,
            details: person.details ?? {},
            reason: 'Add traveler role — same person as customer (Plan one record)',
          },
          crypto.randomUUID(),
        );
        linked = { ...person, ...updated, roles: nextRoles };
      } catch {
        // Booking save still ensurePartyHasTravelerRole — link the same person now.
        linked = { ...person, roles: nextRoles };
      }
    }
    change('traveler_ids', [...new Set([...v.traveler_ids, linked.id])]);
    setExtra((old) => ({ ...old, parties: [...(old.parties ?? []), linked] }));
    setTraveler('');
    armTravelerChip(false);
    travelerInput.current?.focus();
    if (editDetails) setTravelerDetailsId(linked.id);
  };
  /** Legacy entry path: never create a Customer early — PDF #6 pending until Save. */
  const addTraveler = async (editDetails = false, opts?: { force?: boolean }) => {
    const name = traveler.trim();
    if (!name || travelerCreation.current?.pending) return;
    // Enter/blur force-commit may run while the directory debounce is still in flight.
    if (!opts?.force && (travelerSearching || travelerSearchFailed)) return;
    if (opts?.force && travelerSearchFailed) {
      setError('Traveler search failed. Retry before creating a new person.');
      return;
    }
    setError('');
    try {
      const customer = rows('parties').find((p) => p.id === v.customer_id);
      // Plan: same person as customer → reuse (add traveler role), never a second row.
      if (samePersonCustomerTravelerMatch(name, customer)) {
        await linkTravelerPerson(customer!, editDetails);
        return;
      }
      const exact = exactSamePersonTravelerMatches(name, [
        ...travelerResults,
        ...rows('parties'),
      ]).filter((p) => partyReusableAsTraveler(p));
      if (exact.length === 1) {
        await linkTravelerPerson(exact[0] as R, editDetails);
        return;
      }
      if (exact.length > 1) throw Error('Choose which existing person to use as traveler.');
      // PDF #6: pending chip only — party + Activity happen on booking Save.
      requestPendingTraveler(name, { forceNew: true });
      if (editDetails) {
        setError('Save the booking first, then open traveler details.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create traveler');
      if (travelerCreation.current) travelerCreation.current.pending = false;
    }
  };
  const method = rows('bookingSourceMethods').find((m) => m.id === v.source_method_id);
  const allSourceMethods = rows('bookingSourceMethods') as Array<{
    id: string;
    name: string;
    products?: string[];
    award?: boolean;
  }>;
  const bookedThroughBuilt = useMemo(
    () =>
      buildBookedThroughOptions({
        methods: allSourceMethods,
        product: v.product,
        selectedId: v.source_method_id,
        selectedHowBooked: howBooked,
      }),
    [allSourceMethods, v.product, v.source_method_id, howBooked],
  );
  const cap1Channel = isCap1BookingChannel({
    howBooked,
    methodName: method?.name,
  });
  const bpSource = /amex.*(?:travel|platinum)|business platinum/i.test(method?.name ?? '');
  // Booked through Capital One → soft How booked Capital One (Cap1 Simple fields).
  useEffect(() => {
    if (!mockCard) return;
    if (!cap1Channel) return;
    if (howBooked) return;
    setHowBooked('Capital One');
    change('how_booked', 'Capital One');
    // change/howBooked intentionally omitted — only react to Cap1 channel detect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mockCard, cap1Channel, howBooked, method?.id]);
  const inheritedProgram = method?.award
    ? v.award_program_id
    : bpSource
      ? rows('programs').find((p) => /membership.*rewards|amex.*\bmr\b/i.test(p.name))?.id
      : '';
  const providerDirect = components.some((c) => c.type === 'Customer card');
  const bookedCostCents = entryBookedCostCents(components, usd);
  const customerDirectCents = entryBookedCostCents(
    components.filter((c) => c.type === 'Customer card'),
    usd,
  );
  const bookedCostLabel =
    bookedCostCents === undefined ? undefined : dollars(bookedCostCents);
  const activeProfile = rows('bookingSourceProfiles').find((p) => p.id === v.source_profile_id);
  const sourceContact = rows('parties').find((p) => p.id === activeProfile?.holder_id);
  useEffect(() => {
    if (bpSource)
      setComponents((old) =>
        old.map((c) =>
          c.type === 'Outside seller' &&
          c.entry_placeholder &&
          !c.bp_inferred &&
          !c.bp_custom_supply &&
          !c.different_program
            ? {
                ...c,
                supplied: 'Points / Miles',
                unit: 'points',
                program_id: c.program_id || inheritedProgram,
                bp_inferred: true,
                rate_unit: c.rate_unit || 'cents per point',
                bp_rebate_percent: c.bp_rebate_percent ?? '35',
              }
            : c,
        ),
      );
  }, [v.source_method_id, inheritedProgram]);
  // Soft-default sale until staff edits it:
  // - Customer paid provider → $0 (trip already paid to provider; fee goes in Extra charge)
  // - Padova paid → booked cost (typical customer price matches trip cost)
  // Incomplete percent pricing falls back to Manual so the summary always shows dollars.
  // Same as Cost / Fixed Margin keep their Plan method while cost updates.
  useEffect(() => {
    if (!can('edit_customer_charges')) return;
    if (bookedCostCents === undefined && !providerDirect) return;
    setV((old) => {
      if (old.sale_touched && old.pricing_method === 'Manual Customer Price') return old;
      // Pasted / staff-entered price must never be overwritten by cost (Plan QA finding).
      if (
        old.pricing_method === 'Manual Customer Price' &&
        old.sale !== '' &&
        old.sale != null &&
        !old.sale_seeded_from_cost
      )
        return old;
      const percentIncomplete =
        old.pricing_method === 'Percentage Off Comparable Online Price' &&
        !old.price_override &&
        (old.comparable_price === '' ||
          old.comparable_price == null ||
          old.discount_percent === '' ||
          old.discount_percent == null);
      if (
        old.pricing_method === 'Percentage Off Comparable Online Price' &&
        !old.price_override &&
        !percentIncomplete
      )
        return old;
      if (old.pricing_method === 'Fixed Margin') {
        if (bookedCostCents === undefined) return old;
        const margin = (() => {
          try {
            return usd(old.fixed_margin);
          } catch {
            return undefined;
          }
        })();
        if (margin === undefined) return old;
        const next = (fixedMarginPrice(bookedCostCents, margin) / 100).toFixed(2);
        if (String(old.sale ?? '') === next) return old;
        return { ...old, sale: next, sale_seeded_from_cost: false };
      }
      if (old.pricing_method === 'Same as Cost') {
        if (bookedCostCents === undefined) return old;
        const next = (bookedCostCents / 100).toFixed(2);
        if (String(old.sale ?? '') === next) return old;
        return { ...old, sale: next, sale_seeded_from_cost: true };
      }
      const next = providerDirect
        ? '0'
        : bookedCostCents === undefined
          ? undefined
          : (bookedCostCents / 100).toFixed(2);
      if (next === undefined) return old;
      if (String(old.sale ?? '') === next && !percentIncomplete) return old;
      return {
        ...old,
        pricing_method: 'Manual Customer Price',
        price_override: false,
        sale: next,
        sale_seeded_from_cost: !providerDirect,
      };
    });
  }, [bookedCostCents, providerDirect]);
  const selectedProvider = rows('parties').find((p) => p.id === v.provider_id);
  const derived = derivedTravel(v, selectedProvider?.name);
  const dateLabels = travelDateLabels(v.product, v.trip_type);
  /** PDF #5: Hotel says Guests; Flight / Car / Other stay Travelers (Pax). */
  const guestPeopleField = v.product === 'Hotel';
  const peopleFieldLabel = guestPeopleField ? 'Guests' : 'Travelers (Pax)';
  const peopleFieldHint = guestPeopleField ? 'guest' : 'traveler';
  /** Save list uses the real trip type — One way does not keep a required Return. */
  const saveDateLabels = travelDateLabels(
    String(v.product || 'Flight'),
    String(v.trip_type || 'Round Trip'),
  );
  const dateOrderIssue = travelDateOrderIssue(v);
  const errorBannerRef = useRef<HTMLDivElement | null>(null);
  const customerFieldRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!error) return;
    if (/select a customer/i.test(error)) {
      customerFieldRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [error]);
  useEffect(() => {
    if (!error) return;
    const msg = error.toLowerCase();
    if (msg.includes('select a customer') && v.customer_id) setError('');
    else if (msg.includes('typed name') && !traveler.trim()) setError('');
    else if (
      msg.includes('travel date') &&
      (v.trip_type === 'Multi-City' ? v.segments?.[0]?.date : v.travel_start)
    )
      setError('');
    else if (
      (msg.includes('return') || msg.includes('check-out') || msg.includes('drop-off')) &&
      v.travel_end
    )
      setError('');
    else if (msg.includes('what this booking is for') && v.description?.trim()) setError('');
    else if (msg.includes('partial customer payment') && v.received) setError('');
    else if (msg.includes('customer payment status') && !v.customer_status_unresolved)
      setError('');
    else if (!dateOrderIssue && /check-in|check-out|drop-off|return|start.+end|end.+start/i.test(msg))
      setError('');
    else if (msg.includes('exceeds this sale')) {
      const saleCents = usd(v.sale);
      const paidCents = usd(v.received);
      if (saleCents == null || paidCents == null || paidCents <= saleCents) setError('');
    } else if (msg.includes('how paid') && String(v.receipt_method || '').trim()) setError('');
    else if (
      msg.includes('past') &&
      !(
        (v.travel_start && v.travel_start < state.today) ||
        (v.travel_end && v.travel_end < state.today)
      )
    )
      setError('');
  }, [
    error,
    v.customer_id,
    traveler,
    v.trip_type,
    v.segments,
    v.travel_start,
    v.travel_end,
    v.description,
    v.received,
    v.sale,
    v.receipt_method,
    v.customer_status_unresolved,
    dateOrderIssue,
    state.today,
  ]);
  const customerMissing = attemptedSave && !v.customer_id;
  const travelStartMissing =
    attemptedSave &&
    !(v.trip_type === 'Multi-City' ? v.segments?.[0]?.date : v.travel_start);
  const travelEndMissing =
    attemptedSave && Boolean(bookingTravelEndMissingMessage(v));
  const otherDescriptionMissing =
    attemptedSave && v.product === 'Other' && !otherWhatIsItText(v);
  /** Mock Simple Flight uses From·To pickers — one side alone is Incomplete. */
  const fromToPairMissing = (() => {
    if (!attemptedSave || v.product !== 'Flight' || v.trip_type === 'Multi-City') return false;
    const { origin, destination } = flightEndpoints(v);
    const originField = String(origin || '').trim();
    const destField = String(destination || '').trim();
    return !!(originField || destField) && !!originField !== !!destField;
  })();
  const fromToPairMessage = 'Enter both From and To, or leave both unknown.';
  /**
   * Historical bookings are first-class: past check-in/out are allowed.
   * Keep date-order validation only — do not block Save for past travel.
   */
  const travelStartPast = false;
  const travelEndPast = false;
  const travelStartInlineError = travelStartMissing
    ? pageMode
      ? 'Enter the travel date before saving.'
      : 'Enter the travel date, or use Save Draft.'
    : '';
  const travelEndInlineError = travelEndMissing
    ? bookingTravelEndMissingMessage(v) || ''
    : dateOrderIssue || '';
  const percentPricing = v.pricing_method === 'Percentage Off Comparable Online Price';
  const sameAsCostPricing = v.pricing_method === 'Same as Cost';
  const fixedMarginPricing = v.pricing_method === 'Fixed Margin';
  let calculatedSale: number | undefined;
  try {
    if (
      percentPricing &&
      v.comparable_price !== '' &&
      v.comparable_price != null &&
      v.discount_percent !== '' &&
      v.discount_percent != null
    )
      calculatedSale = percentagePrice(usd(v.comparable_price)!, decimalUnits(v.discount_percent));
    else if (sameAsCostPricing && bookedCostCents !== undefined)
      calculatedSale = bookedCostCents;
    else if (
      fixedMarginPricing &&
      bookedCostCents !== undefined &&
      v.fixed_margin !== '' &&
      v.fixed_margin != null
    ) {
      const margin = usd(v.fixed_margin);
      if (margin !== undefined) calculatedSale = fixedMarginPrice(bookedCostCents, margin);
    }
  } catch {
    /* Incomplete input remains unknown until validated on Save. */
  }
  const baseSale = can('edit_customer_charges')
      ? (percentPricing && !v.price_override) || sameAsCostPricing || fixedMarginPricing
        ? calculatedSale
        : usd(v.sale)
      : undefined,
    extraCharge = can('edit_customer_charges') ? (usd(v.additional_charge) ?? 0) : 0;
  const profitFamily = resolveProfitFamily({
    howBooked,
    methodName: method?.name,
  });
  const profitOpts = buildProfitComputeOptions(v);
  const draftProfit = computeDraftProfit({
    howBooked,
    methodName: method?.name,
    drivers: buildDraftProfitDrivers({
      family: profitFamily,
      saleCents: baseSale ?? null,
      costCents: bookedCostCents ?? null,
      values: v,
      primaryComponent: components[0] ?? null,
    }),
    ...profitOpts,
  });
  const profitDriverFields = profitDriverFieldsFor(profitFamily, profitOpts);
  const total = (baseSale ?? 0) + extraCharge;
  const entryPaymentLines: EntryPaymentLine[] = Array.isArray(v.entry_payment_lines)
    ? v.entry_payment_lines
    : [];
  const committedPaidCents = entryPaymentLinesCents(
    entryPaymentLines,
    v.payments_explained_by_lines ? undefined : { skipRecorded: true },
  );
  const statusReceived = can('edit_payments')
    ? customerReceivedAmount(v.payment_status, usd(v.received), total, !!v.received_manual)
    : 0;
  // Paid-in-full (not typed) already means the whole sale. Lines add on top of a typed draft.
  const received =
    v.payment_status === 'Paid' && !v.received_manual
      ? statusReceived
      : statusReceived + committedPaidCents;
  const saveGaps = bookingSaveGaps(v);
  const openSaveGapIds = saveGaps.map((gap) => gap.id).join('|');
  const showSaveGapBanner = attemptedSave && saveGaps.length > 0;
  useEffect(() => {
    if (!highlightedSaveGap) return;
    if (!openSaveGapIds.split('|').filter(Boolean).includes(highlightedSaveGap))
      setHighlightedSaveGap('');
  }, [highlightedSaveGap, openSaveGapIds]);
  /** Live money check — Paid now > sale is OK: leftover = customer credit (rule 08 / MCI). */
  const paidExceedsSale =
    !reviseMoneyReadonly &&
    can('edit_payments') &&
    baseSale !== undefined &&
    String(v.received ?? '').trim() !== '' &&
    received > total;
  const paidCreditCents = paidExceedsSale ? received - total : 0;
  const paidExceedsMessage =
    paidCreditCents > 0
      ? `Extra $${(paidCreditCents / 100).toFixed(2)} stays as customer credit (not a second sale).`
      : '';
  const howPaidMissing =
    attemptedSave &&
    !reviseMoneyReadonly &&
    can('edit_payments') &&
    received > 0 &&
    !String(v.receipt_method || '').trim();
  const inlineMappedError =
    /select a customer/i.test(error) ||
    /how paid for paid now/i.test(error) ||
    /travel date/i.test(error) ||
    /enter (return|check-out|drop-off|end)/i.test(error) ||
    /cannot be in the past/i.test(error) ||
    (!!dateOrderIssue && /before/i.test(error)) ||
    (fromToPairMissing && /both From and To/i.test(error));
  /** Single how-booked ask: chips sync Booked through when a matching method exists. Never flips Flight↔Hotel. */
  const applyHowBookedPreset = (preset: HowBookedPreset) => {
    const vis = howBookedVisibility(preset);
    setHowBooked(preset);
    change('how_booked', preset);
    if (preset !== 'Hotel with commission') change('hotel_paid_by', '');
    if (preset !== 'Cash / GDS') change('gds_commissionable', '');
    const methods = (state.bookingSourceMethods ?? []) as R[];
    const pickMethod = (re: RegExp) => methods.find((m) => re.test(String(m.name || '')));
    if (preset === 'Capital One') {
      setComponents([
        {
          type: 'Padova payment',
          method: 'Card',
          date: v.booked_on,
          unit: 'money',
          payment_status: 'Paid',
          entry_placeholder: true,
          cap1_role: 'card',
        },
        {
          type: 'Owned value',
          date: v.booked_on,
          unit: 'money',
          payment_status: 'Paid',
          entry_placeholder: true,
          cap1_role: 'old_credit',
        },
      ]);
      const cap1 = pickMethod(/capital\s*one/i);
      if (cap1?.id) change('source_method_id', cap1.id);
    } else {
      setComponents((old) => {
        if (!old.length)
          return [
            defaultBookingCostComponentSeed({
              howBooked: preset,
              booked_on: v.booked_on,
            }),
          ];
        return old.map((row, idx) =>
          idx === 0
            ? {
                ...row,
                type: vis.defaultPaymentType,
                cap1_role: undefined,
                ...(vis.defaultPaymentType === 'Outside seller' && !row.supplied
                  ? { supplied: 'Complete Booking / Ticket' }
                  : {}),
                entry_placeholder:
                  vis.defaultPaymentType === 'Owned value' ? row.entry_placeholder : undefined,
              }
            : row,
        );
      });
      // Keep Booked through aligned so the two controls cannot disagree (PDF #2).
      // Do not invent a website channel; only set when a clear main method exists.
      if (preset === 'Points (Padova-owned)') {
        const award = pickMethod(/award\s*booking/i);
        if (award?.id) change('source_method_id', award.id);
        else change('source_method_id', '');
      } else if (preset === 'Cash / GDS') {
        const gds = pickMethod(/^gds$/i) || pickMethod(/direct\s*airline/i);
        if (gds?.id && method && /capital\s*one|amex|award/i.test(String(method.name || ''))) {
          change('source_method_id', gds.id);
        }
      } else if (
        preset === 'Hotel with commission' ||
        preset === 'Hotel at program rate (FHR)' ||
        preset === 'Outside seller' ||
        preset === 'Voucher / credit'
      ) {
        // Virtual main ways — clear Cap1/Award so How booked is the single truth.
        if (method && /capital\s*one|award\s*booking/i.test(String(method.name || ''))) {
          change('source_method_id', '');
        }
      }
    }
    // PDF #2: changing how-booked must never change booking type Flight ↔ Hotel.
  };
  /** Booked through picker (grouped) — sets how_booked in lockstep. */
  const applyBookedThrough = (raw: string) => {
    const resolved = resolveBookedThroughSelection(raw, allSourceMethods);
    const pickedMethod = allSourceMethods.find((m) => m.id === resolved.source_method_id);
    const nextFamily = resolveProfitFamily({
      howBooked: (resolved.how_booked as HowBookedPreset | '') || howBooked,
      methodName: pickedMethod?.name,
    });
    change('source_method_id', resolved.source_method_id);
    // Amex (and other non-GDS families) may sync How booked to Cash / GDS — drop Sruly answers.
    if (nextFamily !== 'cash_gds') {
      change('gds_commissionable', '');
      change('pnr_created_by', '');
      change('sruly_voucher_used', '');
    }
    if (resolved.how_booked && HOW_BOOKED_PRESETS.includes(resolved.how_booked as HowBookedPreset)) {
      const preset = resolved.how_booked as HowBookedPreset;
      setHowBooked(preset);
      change('how_booked', preset);
      if (preset === 'Capital One') {
        // Soft-seed Cap1 cost lines when picking Capital One Travel from Booked through.
        if (!components.some((c) => c.cap1_role === 'card')) {
          setComponents([
            {
              type: 'Padova payment',
              method: 'Card',
              date: v.booked_on,
              unit: 'money',
              payment_status: 'Paid',
              entry_placeholder: true,
              cap1_role: 'card',
              cost: components[0]?.cost,
            },
            {
              type: 'Owned value',
              date: v.booked_on,
              unit: 'money',
              payment_status: 'Paid',
              entry_placeholder: true,
              cap1_role: 'old_credit',
            },
          ]);
        }
      }
    }
  };
  const applyHotelPaidBy = (path: HotelPaidBy) => {
    const payType = hotelPaidByDefaultPaymentType(path);
    const zeroRoom = hotelPaidBySetsPadovaOwedZero(path);
    setV((old) => {
      const saleBlank = old.sale == null || String(old.sale).trim() === '';
      return {
        ...old,
        hotel_paid_by: path,
        ...(zeroRoom && saleBlank ? { sale: '0', sale_touched: true } : {}),
      };
    });
    if (payType) {
      setComponents((old) => {
        if (!old.length)
          return [
            {
              type: payType,
              date: v.booked_on,
              unit: 'money',
              payment_status: path === 'Customer pays at checkout' ? 'Paid' : 'Unpaid',
            },
          ];
        return old.map((row, idx) => (idx === 0 ? { ...row, type: payType } : row));
      });
    }
  };
  const matches = [
    ...travelerResults,
    ...rows('parties')
      .filter((p) => similarTravelerName(p.name, traveler))
      .slice(0, 5),
  ]
    .filter((p, i, all) => all.findIndex((r) => r.id === p.id) === i)
    .filter(
      (p) =>
        // Plan: customer (same person) may appear before traveler role is added.
        partyReusableAsTraveler(p) &&
        (eligibleParty(p, 'traveler') ||
          (Array.isArray(p.roles) &&
            (p.roles.includes('customer') || p.roles.includes('payer')))) &&
        (p.name.toLowerCase().includes(traveler.trim().toLowerCase()) ||
          similarTravelerName(p.name, traveler)),
    )
    // Feedback #1: never surface the half-typed query as a fake “person” row.
    .filter((p) => String(p.id || '').length > 0)
    .slice(0, 20);
  const travelerQuery = traveler.trim();
  const travelerMenuPeople = matches.map((person) => ({
    person,
    alreadyAdded:
      v.traveler_ids.includes(person.id) ||
      v.new_travelers.some((n: string) => n.toLowerCase() === String(person.name || '').toLowerCase()),
  }));
  // Feedback #1/#6: matching people first, then “+ Add ‘…’ as a new traveler”.
  // Exact matches still show Add — forceNew offers Use existing before a pending chip.
  const canCreateTravelerFromTyped =
    Boolean(travelerQuery) &&
    travelerNames(traveler).length === 1 &&
    !travelerAlreadyNames().has(travelerQuery.toLowerCase());
  const showTravelerMatches =
    Boolean(travelerQuery) && travelerNames(traveler).length === 1 && matches.length > 0;
  const showTravelerMenu =
    Boolean(travelerQuery) &&
    travelerNames(traveler).length === 1 &&
    (showTravelerMatches || (canCreateTravelerFromTyped && !travelerSearching));
  type TravelerMenuRow =
    | { kind: 'person'; person: R; alreadyAdded: boolean }
    | { kind: 'create'; label: string };
  const travelerMenuRows: TravelerMenuRow[] = [
    ...travelerMenuPeople.map((row) => ({
      kind: 'person' as const,
      person: row.person,
      alreadyAdded: row.alreadyAdded,
    })),
    ...(canCreateTravelerFromTyped && !travelerSearching
      ? [{ kind: 'create' as const, label: travelerQuery }]
      : []),
  ];
  const travelerSelectableIndexes = travelerMenuRows
    .map((row, i) => (row.kind === 'create' || (row.kind === 'person' && !row.alreadyAdded) ? i : -1))
    .filter((i) => i >= 0);
  useEffect(() => {
    if (!showTravelerMenu) {
      setTravelerMenuHighlight(0);
      return;
    }
    setTravelerMenuHighlight((prev) =>
      travelerSelectableIndexes.includes(prev)
        ? prev
        : (travelerSelectableIndexes[0] ?? 0),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when menu contents change
  }, [showTravelerMenu, travelerQuery, matches.length, canCreateTravelerFromTyped, travelerSearching]);
  const selectTravelerMenuRow = (index: number) => {
    const row = travelerMenuRows[index];
    if (!row) return;
    if (row.kind === 'person') {
      if (row.alreadyAdded) return;
      // PDF #6: odd-looking names confirm before linking even an existing junk row.
      requestPendingTraveler(String(row.person.name || ''), { forceNew: false });
      return;
    }
    commitMockTravelerPaste(row.label, { forceNew: true });
  };
  useLayoutEffect(() => {
    if (!showTravelerMenu) {
      setTravelerMenuStyle(undefined);
      return;
    }
    const place = () => {
      const rect =
        travelerControlRef.current?.getBoundingClientRect() ||
        travelerInput.current?.getBoundingClientRect();
      if (!rect) return;
      setTravelerMenuStyle(fixedMenuStyleFromRect(rect, { minWidth: Math.max(220, rect.width) }));
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [showTravelerMenu, traveler, matches.length, canCreateTravelerFromTyped]);
  const pastHotelPlaceOptions = useMemo(() => {
    const seen = new Set<string>();
    const out: { value: string; label: string }[] = [];
    const push = (raw: unknown) => {
      const s = String(raw || '')
        .trim()
        .replace(/\s+/g, ' ');
      if (!s) return;
      const key = s.toLocaleLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ value: s, label: s });
    };
    for (const p of recentPlaces('hotel-places')) push(p);
    for (const p of bookingPastHotelPlaces(state.bookings ?? [])) push(p);
    for (const p of rows('parties')) {
      if (Array.isArray(p.roles) && p.roles.includes('property')) push(p.name);
    }
    const current = String(v.location || v.reservation_summary || '').trim();
    if (current) push(current);
    return out;
  }, [state.bookings, extra.parties, state.parties, v.location, v.reservation_summary]);
  const pastCarLocationOptions = useMemo(() => {
    const seen = new Set<string>();
    const out: { value: string; label: string }[] = [];
    const push = (raw: unknown) => {
      const s = String(raw || '')
        .trim()
        .replace(/\s+/g, ' ');
      if (!s || looksLikeDateOnlyPlace(s)) return;
      const key = s.toLocaleLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ value: s, label: s });
    };
    for (const p of recentPlaces('car-places')) push(p);
    for (const p of bookingPastCarLocations(state.bookings ?? [])) push(p);
    const pair = carPlacePair(v);
    if (pair.pickup) push(pair.pickup);
    if (pair.dropoff) push(pair.dropoff);
    return out;
  }, [
    state.bookings,
    v.pickup_location,
    v.dropoff_location,
    v.reservation_summary,
    v.route,
  ]);
  const setCarPlaces = (pickup: string, dropoff: string) => {
    const clean = (s: string) => (looksLikeDateOnlyPlace(s) ? '' : String(s || '').trim());
    const nextPickup = clean(pickup);
    const nextDropoff = clean(dropoff);
    if (nextPickup) rememberRecentPlace('car-places', nextPickup);
    if (nextDropoff) rememberRecentPlace('car-places', nextDropoff);
    const summary = [nextPickup, nextDropoff].filter(Boolean).join(' → ');
    setV((old) => ({
      ...old,
      pickup_location: nextPickup,
      dropoff_location: nextDropoff,
      reservation_summary: summary,
    }));
  };
  async function applyPaste(rawText?: string) {
    let sourceText = rawText ?? paste;
    if (looksLikeEml(sourceText)) {
      const body = extractTextFromEml(sourceText).trim();
      if (body) sourceText = body;
    }
    if (rawText != null && rawText !== paste) setPaste(sourceText);
    else if (sourceText !== paste && looksLikeEml(paste)) setPaste(sourceText);
    const reservationBlock = intakeReservationBlockReason(sourceText);
    if (reservationBlock) {
      setPasteIssues([reservationBlock]);
      setPasteHelperStatus('Verify this is a real booking confirmation before filling fields.');
      setError(reservationBlock);
      return;
    }
    const preview = parseQuickPaste(sourceText),
      p = preview.fields,
      // Quiet successes / unknown labels — mapping panel covers them. Keep only blocking notes.
      issues: string[] = [...preview.issues];
    const target = p.product
      ? products.find((x) => normalizePasteValue(x) === normalizePasteValue(p.product))
      : v.product;
    if (p.product && !target) issues.push('Choose a valid Product');
    let next: R = transitionBookingProduct(v, target ?? '', rows('bookingSourceMethods'));
    const amount = (key: string) => {
      if (p[key] === undefined) return undefined;
      try {
        usd(p[key]);
        return p[key];
      } catch {
        issues.push(`${key}: enter an exact dollar amount`);
        return '';
      }
    };
    for (const key of [
      'route',
      'flight_numbers',
      'ticket_numbers',
      'cabin',
      'room_type',
      'travel_start',
      'travel_end',
      'primary_reference',
      'pickup_location',
      'dropoff_location',
      'sale',
      'notes',
      'reservation_summary',
      'description',
      'booking_source_confirmation',
      'tax_amount',
      'tax_bearer',
    ])
      if (p[key] !== undefined)
        next[key] = ['sale', 'tax_amount'].includes(key) ? amount(key) : p[key];
    if (p.sale !== undefined) {
      // Plan QA: pasted customer price must stay Manual — cost / Same-as-Cost must not clobber it.
      next.sale_touched = true;
      next.sale_seeded_from_cost = false;
      next.pricing_method = 'Manual Customer Price';
      next.price_override = true;
    }
    if (next.product === 'Hotel' && p.route && !next.location) next.location = p.route;
    if (p.customer)
      next.intake_customer_label =
        /^(unknown|n\/a|not applicable)$/i.test(p.customer) ? '' : p.customer;
    if (p.customer_phone) next.intake_customer_phone = String(p.customer_phone).trim();
    if (p.customer_email) next.intake_customer_email = String(p.customer_email).trim();
    if (p.customer_notes) next.intake_customer_notes = String(p.customer_notes).trim();
    if (p.traveler)
      next.intake_traveler_label =
        /^(unknown|n\/a|not applicable)$/i.test(p.traveler) ? '' : p.traveler;
    if (p.trip_type) {
      const trip = normalizePasteValue(p.trip_type);
      if (!/^(unknown|n\/a|not applicable|)$/i.test(trip)) {
      next.trip_type =
        trip === 'round trip'
          ? 'Round Trip'
          : trip === 'one way'
            ? 'One Way'
            : ['multi-city', 'multi city'].includes(trip)
              ? 'Multi-City'
              : '';
      if (!next.trip_type)
          issues.push('Trip Type unclear, pick One Way, Round Trip, or Multi-City');
      }
    }
    // Route last so ORIGIN-DEST-ORIGIN can set Round Trip even if Trip Type was Unknown/One Way.
    if (next.product === 'Flight' && p.route) {
      const endpoints = flightEndpoints({ route: p.route });
      next.origin = endpoints.origin;
      next.destination = endpoints.destination;
      if (endpoints.origin && endpoints.destination)
        next.route = `${endpoints.origin}-${endpoints.destination}`;
      if (
        'roundTripHint' in endpoints &&
        endpoints.roundTripHint &&
        (!next.trip_type || next.trip_type === 'One Way')
      ) {
        next.trip_type = 'Round Trip';
      }
    }
    if (p.reservation_summary) next.summary_override = true;
    if (p.sale !== undefined && !can('edit_customer_charges')) {
      delete next.sale;
      issues.push('Customer price was not applied: billing requires authorization');
    }
    if (!can('manage_funding') && next.tax_bearer === 'Padova') {
      delete next.tax_amount;
      delete next.tax_bearer;
      issues.push('Padova-paid taxes were not applied: funding permission required');
    }
    const ensureParty = async (label: string, role: DirectoryRole, createIfMissing = true) => {
      try {
        const local = rows('parties').filter((row: R) => eligibleParty(row, role));
        const localHit = exactEligibleMatch(local, label, role);
        if (localHit) {
          setExtra((old) => ({ ...old, parties: [...(old.parties ?? []), localHit] }));
          return localHit.id as string;
        }
        const response = await fetch(
          `/api/directory?role=${encodeURIComponent(role)}&q=${encodeURIComponent(label)}`,
        );
        if (!response.ok) throw new Error(`Directory lookup failed for ${role}`);
      const data = await response.json();
        const results = (data.results ?? []).filter((row: R) => eligibleParty(row, role));
        const found = exactEligibleMatch(results, label, role);
        if (found) {
          setExtra((old) => ({ ...old, parties: [...(old.parties ?? []), found] }));
          return found.id as string;
        }
        const exacts = results.filter(
          (row: R) =>
            row.name.normalize('NFKC').trim().toLowerCase() ===
            label.normalize('NFKC').trim().toLowerCase(),
        );
        if (exacts.length > 1) {
          issues.push(
            `Multiple ${role} records named “${label}”, choose the correct one before Save.`,
          );
          return '';
        }
        if (!createIfMissing) {
          issues.push(`Select ${role}: “${label}” has no unique exact eligible match`);
          return '';
        }
        if (!onInlineCommand) {
          issues.push(`Unable to create ${role} “${label}”, inline create unavailable`);
          return '';
        }
        const keyId = `${role}:${label.normalize('NFKC').trim().toLowerCase()}`;
        if (!intakePartyKeys.current.has(keyId))
          intakePartyKeys.current.set(keyId, crypto.randomUUID());
        const payload: R = {
          name: label.trim(),
          kind: ['airline', 'property', 'rental', 'commission_payer', 'seller'].includes(role)
            ? 'company'
            : 'person',
          roles: [role],
        };
        if (role === 'customer') {
          if (next.intake_customer_phone) payload.phone = String(next.intake_customer_phone);
          if (next.intake_customer_email) payload.email = String(next.intake_customer_email);
          if (next.intake_customer_notes)
            payload.details = {
              relationship_notes: String(next.intake_customer_notes).slice(0, 2000),
            };
        }
        const result = await onInlineCommand(
          'party',
          payload,
          intakePartyKeys.current.get(keyId)!,
        );
        if (!result?.id) throw new Error(`Create ${role} returned no id`);
        const row = { ...payload, ...result };
        setExtra((old) => ({ ...old, parties: [...(old.parties ?? []), row] }));
        return result.id as string;
      } catch (err) {
        issues.push(
          err instanceof Error
            ? err.message
            : `Unable to resolve ${role} “${label}” from intake`,
        );
        return '';
      }
    };
    // Publish progress as soon as customer (and other parties) resolve so the
    // Customer field paints immediately instead of waiting on later lookups.
    const publishProgress = () => {
      setV({
        ...next,
        traveler_ids: [...(next.traveler_ids ?? [])],
      });
    };

    const partyLookups: Array<Promise<void>> = [];
    if (p.customer && !/^(unknown|n\/a|not applicable)$/i.test(p.customer)) {
      partyLookups.push(
        (async () => {
          next.customer_id = await ensureParty(p.customer, 'customer');
          next.intake_customer_label = next.customer_id ? '' : p.customer;
          publishProgress();
        })(),
      );
    }
    if (p.traveler && !/^(unknown|n\/a|not applicable)$/i.test(p.traveler)) {
      partyLookups.push(
        (async () => {
          const names = travelerNames(p.traveler);
          const ids: string[] = [];
          for (const name of names) {
            const id = await ensureParty(name, 'traveler');
            if (id) ids.push(id);
          }
          if (ids.length) {
            next.traveler_ids = [...new Set(ids)];
            setTraveler('');
            next.intake_traveler_label = '';
          } else {
            setTraveler(p.traveler);
            next.intake_traveler_label = p.traveler;
          }
          publishProgress();
        })(),
      );
    }
    if (p.airline && next.product === 'Flight') {
      partyLookups.push(
        (async () => {
          next.provider_id = await ensureParty(p.airline, 'airline');
          publishProgress();
        })(),
      );
    } else if (p.property && next.product === 'Hotel') {
      partyLookups.push(
        (async () => {
          next.provider_id = await ensureParty(p.property, 'property');
          setHotelDirectoryQuery(String(p.property));
          publishProgress();
        })(),
      );
    } else if (p.airline || p.property) {
      issues.push('Provider label is incompatible with Product; select the appropriate provider');
    }
    await Promise.all(partyLookups);

    const method = p.method
      ? resolveBookingSourceMethodFromPaste(
          rows('bookingSourceMethods'),
          p.method,
          next.product,
        )
      : rows('bookingSourceMethods').find((m) => m.id === next.source_method_id);
    if (p.method) {
      next.source_method_id = method?.id ?? '';
      if (!method) issues.push(`Select booking method: ${p.method}`);
      next.source_profile_id = '';
      // Cap1 Travel paste → How-booked Capital One when unique channel match.
      if (method && /capital\s*one/i.test(String(method.name || ''))) {
        next.how_booked = 'Capital One';
        setHowBooked('Capital One');
      }
    }
    // Plan QA: Total Cost / demoted Cost → first cost line when sale stayed Customer Price.
    if (p.paste_cost !== undefined && can('manage_funding')) {
      const costDollars = amount('paste_cost');
      if (costDollars !== undefined && costDollars !== '') {
        const comps = Array.isArray(next.components) ? [...next.components] : [];
        if (!comps.length) {
          comps.push({
            type: 'Padova payment',
            method: 'Card',
            cost: costDollars,
            payment_status: 'Unpaid',
          });
        } else {
          const first = { ...comps[0] };
          if (first.cost === '' || first.cost == null) first.cost = costDollars;
          comps[0] = first;
        }
        next.components = comps;
      }
    } else if (p.paste_cost !== undefined && !can('manage_funding')) {
      issues.push('Pasted trip cost was not applied: funding permission required');
    }
    if (p.referring_organization) {
      if (!can('manage_commissions')) {
        issues.push(
          'Referring organization was not applied: commission permission required',
        );
      } else {
        const orgs = (state.referralOrganizations ?? []) as R[];
        const wanted = normalizePasteValue(String(p.referring_organization));
        const hits = orgs.filter(
          (o) => normalizePasteValue(String(o.name ?? '')) === wanted,
        );
        if (hits.length === 1) {
          next.referring_organization_id = hits[0].id;
        } else if (hits.length > 1) {
          next.referring_organization_id = '';
          issues.push(
            `Multiple referring organizations named “${p.referring_organization}”, choose the correct one before Save.`,
          );
        } else {
          next.referring_organization_id = '';
          issues.push(
            `Select referring organization: “${p.referring_organization}” has no exact match among accepted partnership deals (no new org created).`,
          );
        }
      }
    }
    if (p.source_profile) {
      const profile = exactEligibleMatch(
        rows('bookingSourceProfiles').filter(
          (r) => r.status === 'Active' && r.source_method_id === next.source_method_id,
        ),
        p.source_profile,
      );
      next.source_profile_id = profile?.id ?? '';
      if (!profile) issues.push(`Select source account/profile: ${p.source_profile}`);
    }
    const program = p.program
      ? exactEligibleMatch(
          rows('programs').filter((r) => ['Airline', 'Hotel', 'Bank'].includes(r.category)),
          p.program,
        )
      : undefined;
    if (p.program && !program) issues.push(`Select program: ${p.program}`);
    if (!method?.award) next.award_program_id = '';
    else if (p.program) next.award_program_id = program?.id ?? '';
    if (p.customer_paid !== undefined) {
      const status = parsePaymentStatus(p.customer_paid);
      next.payment_status = can('edit_payments') ? (status ?? '') : 'Unpaid';
      next.customer_status_unresolved = can('edit_payments') && !status;
      next.received_manual =
        status === 'Partial' || (status === 'Paid' && p.received !== undefined);
      next.received = ['Paid', 'Partial'].includes(status ?? '') ? (amount('received') ?? '') : '';
      if (!can('edit_payments'))
        issues.push('Customer payment claim was not applied: payment permission required');
    }
    if (
      ['seller', 'seller_cost', 'seller_paid', 'bought'].some((key) => p[key] !== undefined) &&
      can('manage_funding')
    ) {
      const bought = p.bought !== undefined ? parseBoughtValue(p.bought) : undefined;
      const status = p.seller_paid !== undefined ? parsePaymentStatus(p.seller_paid) : 'Unpaid';
      const c: R = {
        type: 'Outside seller',
        supplied: p.bought !== undefined ? (bought?.supplied ?? '') : 'Complete Booking / Ticket',
        supplied_unresolved: p.bought !== undefined && !bought,
        unit: bought?.unit ?? 'money',
        quantity: bought?.quantity,
        ...(p.points_quantity ? { quantity: p.points_quantity.replaceAll(',', '') } : {}),
        quoted_rate: p.quoted_rate,
        rate_unit: p.rate_unit || 'cents per point',
        account_email: p.account_email || undefined,
        notes: p.account_email
          ? `Account email used: ${p.account_email}`
          : undefined,
        program_id: bought?.supplied === 'Points / Miles' ? program?.id : undefined,
        seller_id: p.seller ? await ensureParty(p.seller, 'seller') : '',
        cost: amount('seller_cost') ?? '',
        payment_status: status ?? '',
        seller_status_unresolved: !status,
        paid: ['Paid', 'Partial'].includes(status ?? '') ? amount('seller_amount_paid') : undefined,
      };
      if (p.account) {
        const account = exactEligibleMatch(
          rows('paymentAccounts').filter((a) => accountSupports(a, 'Card')),
          p.account,
        );
        c.method = 'Card';
        c.account_id = account?.id ?? '';
        next.tax_method = 'Card';
        next.tax_account_id = c.account_id;
        if (!account) issues.push(`Select eligible Padova card: ${p.account}`);
      }
      setComponents([c]);
    } else if (
      ['seller', 'seller_cost', 'seller_paid', 'bought'].some((key) => p[key] !== undefined)
    )
      issues.push('Funding claims were not applied: funding permission required');
    if (
      next.product === 'Flight' &&
      next.trip_type === 'One Way' &&
      p.travel_end &&
      !issues.some((i) => i.startsWith('Contradiction:'))
    )
      issues.push(
        'One Way with a return date, return was not applied; check Trip Type.',
      );
    next = transitionBookingProduct(next, next.product, rows('bookingSourceMethods'));
    setV(next);
    setError('');
    setPasteIssues(issues);
  }
  async function loadBookingPasteFile(file: File) {
    setError('');
    setPasteIssues([]);
    setPasteHelperStatus('');
    pasteReadAbortRef.current?.abort();
    const controller = new AbortController();
    pasteReadAbortRef.current = controller;
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('File must be 10 MB or smaller');
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      const isImage =
        file.type.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(file.name);
      setPasteFileName(file.name);
      userClosedQuickPaste.current = false;
      setQuickPasteOpenSafe(true);
      setReadingPasteFile(true);
      setBusy(true);
      if (isPdf || isImage) {
        setPasteHelperStatus(
          isPdf
            ? `Reading PDF “${file.name}”… Esc or Cancel to stop.`
            : `Reading screenshot “${file.name}”… Esc or Cancel to stop.`,
        );
        const data = new FormData();
        data.set('source', 'staff_upload');
        data.set('preview_only', '1');
        data.set('file', file, file.name);
        const response = await fetch('/api/booking-intake', {
          method: 'POST',
          body: data,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok)
          throw new Error(result.error || `Unable to read that ${isPdf ? 'PDF' : 'image'}`);
        if (result.unread || !String(result.text || '').trim()) {
          setPasteHelperStatus('');
          setError(
            result.unread_message ||
              `“${file.name}” has no readable text, paste the reservation text instead.`,
          );
          return;
        }
        const text = String(result.text).slice(0, 20000);
        setPaste(text);
        await applyPaste(text);
        if (controller.signal.aborted) return;
        const found = Number(result.mapping?.found ?? 0);
        const via =
          result.extract_method === 'ocr'
            ? 'screenshot OCR'
            : result.extract_method === 'pdf-ocr'
              ? 'PDF OCR'
              : isPdf
                ? 'PDF text'
                : 'file text';
        setPasteHelperStatus(
          found > 0
            ? `Filled ${found} field${found === 1 ? '' : 's'} from ${via}, review, then Save Booking. Missing stays Unknown.`
            : `Loaded text from ${via}, map fields on the right, then Re-apply if needed. Nothing posts money yet.`,
        );
        return;
      }
      setPasteHelperStatus(`Loading “${file.name}”… Esc or Cancel to stop.`);
      const text = await file.text();
      if (controller.signal.aborted) return;
      if (text.includes('\u0000'))
        throw new Error('File looks binary, use plain text, .eml, PDF, or a screenshot image');
      const loaded = pasteTextFromUpload(text, file.name);
      const nextText = loaded.text.slice(0, 20000);
      setPaste(nextText);
      await applyPaste(nextText);
      if (controller.signal.aborted) return;
      const preview = buildIntakeMappingPreview(nextText);
      const found = preview.found || 0;
      setPasteHelperStatus(
        found > 0
          ? `Filled ${found} field${found === 1 ? '' : 's'} from file, review, then Save Booking.`
          : `Loaded “${file.name}”, paste Field: Value lines if mapping is empty.`,
      );
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        setPasteHelperStatus('');
        return;
      }
      setPasteHelperStatus('');
      setError(err instanceof Error ? err.message : 'Unable to read that file');
    } finally {
      if (pasteReadAbortRef.current === controller) pasteReadAbortRef.current = null;
      setReadingPasteFile(false);
      setBusy(false);
    }
  }
  useEffect(() => {
    if (intakeAutoApplied.current) return;
    const text = String(
      props.config.defaults.recovery_paste ||
        props.config.defaults.intake_raw_text ||
        paste ||
        '',
    );
    const shouldApply =
      props.config.defaults.intake_apply_on_open ||
      props.config.defaults.intake_raw_text ||
      props.config.defaults.recovery_paste;
    if (!shouldApply || !text.trim()) return;
    intakeAutoApplied.current = true;
    void (async () => {
      setBusy(true);
      try {
        await applyPaste(text);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Intake auto-fill failed');
      } finally {
        setBusy(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot intake open apply
  }, []);
  async function save(e?: FormEvent) {
    e?.preventDefault();
    const openAfterSave = openAfterSaveRef.current;
    setError('');
    setAttemptedSave(true);
    setBusy(true);
    try {
      const gaps = bookingSaveGaps(v);
      if (gaps.length) {
        setHighlightedSaveGap(gaps[0].id);
        window.setTimeout(() => {
          document.getElementById('booking-save-gaps')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
          focusSaveGap(gaps[0].id);
        }, 40);
        return;
      }
      if (
        [...new Set([...ticketingDirty.current, ...ticketingCache.current.keys()])].some((id) =>
          v.traveler_ids.includes(id),
        )
      )
        throw new Error('Save traveler profile edits before saving the booking.');
      // Mock Simple: commit pending paste on Save even if blur did not fire.
      if (mockCard && String(traveler || '').trim()) {
        const trimmed = String(traveler).trim();
        const names = travelerNames(trimmed);
        const ambiguousPhrase =
          travelerPasteNeedsReview(trimmed) &&
          (names.length > 1 || /\band\b/i.test(trimmed));
        if (ambiguousPhrase) {
          throw new Error('Finish reviewing pasted travelers before saving.');
        }
      } else if (batchReview.length) {
        throw new Error('Finish reviewing pasted travelers before saving.');
      }
      // Mock Simple: commit paste into new_travelers on Save — still run PDF #6 name gates.
      if (travelerAddPrompt) {
        throw new Error('Confirm the traveler name (Add anyway / Use existing) before saving.');
      }
      let pendingNewTravelers = [...(v.new_travelers ?? [])];
      /** Existing directory people to link this Save (state may lag setState). */
      const linkTravelerIdsOnSave: string[] = [];
      const pasteNames = travelerNames(traveler);
      const liveNames = pasteNames.length
        ? pasteNames
        : traveler.trim()
          ? [traveler.trim()]
          : [];
      if (liveNames.length) {
        const existing = new Set(
          [
            ...pendingNewTravelers.map((n: string) => n.toLowerCase()),
            ...(v.traveler_ids ?? []).map((id: string) =>
              String(rows('parties').find((p) => p.id === id)?.name || '').toLowerCase(),
            ),
          ].filter(Boolean),
        );
        for (const name of liveNames) {
          if (existing.has(name.toLowerCase())) continue;
          // PDF #6: never auto-save odd / numeric junk as a person via Save.
          if (!looksLikePersonName(name)) {
            setTravelerAddPrompt({ kind: 'odd_name', name, forceNew: false });
            setTraveler(name);
            throw new Error(
              `"${name}" doesn't look like a name. Confirm Add anyway or Fix it before saving.`,
            );
          }
          const exact = exactSamePersonTravelerMatches(name, [
            ...travelerResults,
            ...rows('parties'),
          ]).filter((p) => partyReusableAsTraveler(p) && !v.traveler_ids.includes(String(p.id)));
          if (exact.length > 1) {
            setError('Choose which existing person to use as traveler.');
            setTraveler(name);
            throw new Error('Choose which existing traveler to use before saving.');
          }
          if (exact.length === 1) {
            const person = exact[0] as R;
            linkTravelerIdsOnSave.push(String(person.id));
            // Ensure traveler role when needed (same as Use existing).
            if (!partyAlreadyTraveler(person) && onInlineCommand) {
              try {
                await onInlineCommand(
                  'edit_party',
                  {
                    party_id: person.id,
                    name: person.name,
                    email: person.email ?? '',
                    phone: person.phone ?? '',
                    roles: rolesWithTraveler(person.roles),
                    details: person.details ?? {},
                    reason: 'Add traveler role — same person (Save)',
                  },
                  crypto.randomUUID(),
                );
              } catch {
                /* booking save still ensurePartyHasTravelerRole */
              }
            }
            existing.add(name.toLowerCase());
            continue;
          }
          pendingNewTravelers.push(name);
          existing.add(name.toLowerCase());
        }
        setTraveler('');
        setBatchReview([]);
      }
      const dateIssue = travelDateOrderIssue(v);
      if (dateIssue) throw new Error(dateIssue);
      if (isRevise) {
        const bookingId = String(v.booking_id || props.config.defaults.booking_id || '');
        if (!bookingId) throw new Error('Open a booking before editing.');
        const method = rows('bookingSourceMethods').find((m) => m.id === v.source_method_id);
        let travelerIds = [
          ...new Set([...(v.traveler_ids ?? []).map(String), ...linkTravelerIdsOnSave]),
        ];
        for (const name of pendingNewTravelers) {
          if (!onInlineCommand) throw new Error('Cannot create travelers while editing');
          const created = await onInlineCommand(
            'party',
            { name, kind: 'person', roles: ['traveler'] },
            crypto.randomUUID(),
          );
          travelerIds = [...travelerIds, created.id];
        }
        const priorPaid =
          v.prior_paid_cents == null || v.prior_paid_cents === ''
            ? 0
            : Number(v.prior_paid_cents);
        const nextPaid = reviseDisplayedPaidCents(v);
        if (nextPaid != null && nextPaid < priorPaid)
          throw new Error(
            'Paid cannot be lowered here. Use Correct on the Payments tab so payment history stays intact.',
          );
        const composerPaid = usd(v.received);
        if (
          composerPaid != null &&
          composerPaid > 0 &&
          nextPaid != null &&
          nextPaid > priorPaid &&
          !String(v.receipt_method || '').trim()
        )
          throw new Error('Choose How paid for the additional amount, or leave Paid unchanged.');
        const priorCost =
          v.prior_cost_cents == null || v.prior_cost_cents === ''
            ? null
            : Number(v.prior_cost_cents);
        const nextCost = usd(components[0]?.cost);
        if (priorCost != null && nextCost != null && nextCost !== priorCost)
          throw new Error(
            'Existing Cost changes use Costs → Cost actions (dated revise). Clear only when cost was Unknown to record it here.',
          );
        const followups = buildBookingReviseMoneyFollowups({
          values: { ...v, traveler_ids: travelerIds },
          components,
          bookingId,
          customerId: String(v.customer_id || ''),
          today: state.today,
        });
        // Parent posts these after the revise, then re-seeds this same page.
        // Posting them here used to finish after the reload, so the new receipt
        // only showed up after leaving and opening the booking again.
        await onSubmit({
          ...buildBookingReviseSubmit({
            values: {
              ...v,
              traveler_ids: travelerIds,
              new_travelers: [],
              components,
              recorded_cost_input: components[0]?.cost,
            },
            bookingId,
            channelName: method?.name,
            today: state.today,
          }),
          money_followups: followups,
          entry_depth: entryDepth,
        });
        if (pendingNewTravelers.length) setV((old) => ({ ...old, new_travelers: [] }));
        recoveryFinished.current = true;
        clearBookingRecovery(state.actor.id);
        return;
      }
      if (v.payment_status === 'Partial' && !usd(v.received))
        throw new Error('Enter the actual partial customer payment.');
      // Mock Simple/Expand: Paid now + How paid are the payment status — no hidden Plan gate.
      if (can('edit_payments') && v.customer_status_unresolved && !mockCard)
        throw new Error('Resolve Customer Payment Status before saving.');
      if (
        (usd(v.received) ?? 0) > 0 &&
        can('edit_payments') &&
        !String(v.receipt_method || '').trim()
      )
        throw new Error('Choose How paid for Paid now, or clear Paid now.');
      // Paid now > sale: still one receipt; allocate capped at owed; leftover = customer credit.
      // Past travel dates are allowed (historical bookings + sheet import).
      const refs = [
        ...parseList(v.primary_reference ?? '').map((value) => ({
          type:
            v.product === 'Flight'
              ? 'airline_pnr'
              : v.product === 'Hotel'
                ? 'hotel_confirmation'
                : v.product === 'Car'
                  ? 'car_confirmation'
                  : 'other_reference',
          value,
        })),
        ...(v.product === 'Flight' ? parseList(v.ticket_numbers ?? '') : []).map((value) => ({
          type: 'ticket_number',
          value,
        })),
        ...(v.product === 'Flight' ? (v.provider_references ?? []) : [])
          .filter((r: R) => r.value?.trim())
          .map((r: R) => ({
            type: 'airline_pnr',
            value: r.value.trim(),
            provider_id: r.provider_id || undefined,
          })),
        ...parseList(v.booking_source_confirmation ?? '').map((value) => ({
          type: 'booking_source_confirmation',
          value,
        })),
        ...parseList(v.sabre_reference ?? '').map((value) => ({
          type: 'other_reference' as const,
          value,
        })),
        ...parseList(v.voucher_hotel_confirmation ?? '').map((value) => ({
          type:
            v.product === 'Hotel'
              ? ('hotel_confirmation' as const)
              : ('other_reference' as const),
          value,
        })),
      ];
      const componentInput = (can('manage_funding') ? components : [])
        .filter(
          (c) =>
            !c.entry_placeholder ||
            c.cost_is_estimate ||
            String(c.other_currency_code || '').trim() ||
            [c.cost, c.seller_id, c.asset_id, c.quantity, c.paid].some(
              (x) => x !== '' && x != null,
            ),
        )
        .map((original) => {
          const c = { ...original };
          if (
            c.type === 'Padova payment' &&
            usd(c.cost) != null &&
            Number(usd(c.cost)) > 0 &&
            !String(c.method || '').trim() &&
            !String(c.account_id || '').trim()
          ) {
            c.method = 'Cash';
          }
          if (
            bpSource &&
            c.type === 'Outside seller' &&
            c.use_bp_economics &&
            !Number(c.bp_gross_points)
          )
            throw new Error(
              'Enter the gross points, or turn off the suggested rebate calculation to enter the agreed net points.',
            );
          if (c.cost_is_estimate && usd(c.paid))
            throw new Error(
              'Cannot record payment against a cost estimate — enter the real USD amount first',
            );
          const bp =
            bpSource && c.type === 'Outside seller' && c.bp_gross_points && c.use_bp_economics;
          if (bp) {
            c.quantity = bpNet(c.bp_gross_points, c.bp_rebate_percent);
            if (c.quantity === undefined)
              throw new Error('Enter whole gross points and a valid rebate percentage.');
          }
          if (c.transfer && !c.asset_name?.trim())
            throw new Error('Enter a name for the value acquired into Padova inventory.');
          if (c.supplied === 'Points / Miles' && !c.rate_unit) c.rate_unit = 'cents per point';
          if (c.supplied === 'Points / Miles' && inheritedProgram && !c.different_program)
            c.program_id = inheritedProgram;
          if (c.seller_status_unresolved)
            throw new Error('Resolve Seller Payment Status before saving');
          if (c.supplied_unresolved)
            throw new Error('Choose what the seller supplied before saving');
          if (c.type === 'Customer card')
            for (const key of [
              'account_id',
              'method',
              'asset_id',
              'seller_id',
              'program_id',
              'instrument_id',
              'quantity',
              'quoted_rate',
              'rate_unit',
              'paid',
              'transfer',
            ])
              delete c[key];
          if (c.supplied !== 'Points / Miles') {
            delete c.quoted_rate;
            delete c.rate_unit;
          }
          if (c.quoted_rate && c.rate_unit && c.rate_unit !== 'Fixed supplier price')
            c.cost = (exactPointCost(Number(c.quantity), c.quoted_rate, c.rate_unit) / 100).toFixed(
              2,
            );
          if (c.payment_status === 'Partial' && !usd(c.paid))
            throw new Error('Enter the actual partial seller payment');
          const quantity = c.quantity
            ? c.unit === 'money'
              ? usd(c.quantity)
              : Number(c.quantity)
            : undefined;
          const cost = usd(c.cost);
          const settlement = sellerPaymentState(cost, usd(c.paid), c.payment_status);
          if (settlement.status === 'Needs Review')
            throw new Error('Seller amount paid exceeds its obligation');
          const paid = settlement.payment_known ? settlement.paid : undefined;
          return {
            type: c.type,
            supplied:
              c.supplied === 'Other / Custom'
                ? c.custom_supplied || 'Other / Custom'
                : (c.supplied ?? 'Complete Booking / Ticket'),
            seller_id: c.seller_id || null,
            owner_id:
              c.type === 'Customer card' ? directCardOwner(c, v.customer_id) : c.owner_id || null,
            asset_id: c.asset_id || null,
            program_id:
              c.program_id ||
              (c.supplied === 'Points / Miles' && !c.different_program ? inheritedProgram : null) ||
              null,
            instrument_id: c.instrument_id || null,
            original_quantity: c.face_value
              ? c.unit === 'money'
                ? usd(c.face_value)
                : Number(c.face_value)
              : undefined,
            expires_on: c.expiry || undefined,
            description: c.description || undefined,
            quantity,
            unit: c.unit ?? 'money',
            cost,
            cost_is_estimate: c.cost_is_estimate ? true : undefined,
            other_currency: normalizeOtherCurrencyNote({
              code: c.other_currency_code,
              amount: c.other_currency_amount,
              rate: c.other_currency_rate,
            }),
            paid: c.type === 'Customer card' ? undefined : paid,
            method: (() => {
              const resolved = resolvePaymentMethod(c.method, c.method_custom);
              if (
                (c.method === PAYMENT_METHOD_OTHER || c.method === 'Other') &&
                !resolved
              )
                throw new Error('Enter the new payment method name');
              return resolved || undefined;
            })(),
            account_id: c.account_id || null,
            date: c.date || v.booked_on,
            reference: c.reference ?? '',
            notes: (() => {
              const base = String(c.notes ?? '').trim();
              const email = String(c.account_email ?? '').trim();
              if (!email) return base;
              const tag = `Account email used: ${email}`;
              return base.includes(tag) ? base : [base, tag].filter(Boolean).join(' · ');
            })(),
            card_nickname: c.card_nickname || undefined,
            last_four: c.last_four || undefined,
            quoted_rate: c.quoted_rate || undefined,
            rate_unit: c.rate_unit || undefined,
            holder_id: c.holder_id || null,
            rebate_expected:
              outsideSellerAllowsRebateExpected(c.type) && c.rebate_expected
                ? Number(c.rebate_expected)
                : undefined,
            bp_gross_points: bp ? Number(c.bp_gross_points) : undefined,
            bp_rebate_bps: bp ? decimalUnits(String(c.bp_rebate_percent ?? 35)) : undefined,
            bp_net_override_reason: c.bp_net_override_reason || undefined,
            ...(c.transfer
              ? {
                  new_asset: {
                    name: c.asset_name,
                    kind:
                      c.supplied === 'Points / Miles'
                        ? 'Points'
                        : c.supplied === 'Certificate / Award'
                          ? 'Certificate'
                          : 'Voucher',
                    issuer: rows('programs').find((p) => p.id === c.program_id)?.name || c.issuer,
                    quantity: c.face_value
                      ? c.unit === 'money'
                        ? usd(c.face_value)
                        : Number(c.face_value)
                      : quantity,
                    cost,
                    expires_on: c.expiry || undefined,
                    reference: c.reference ?? '',
                  },
                }
              : {}),
          };
        });
      const provider = rows('parties').find((p) => p.id === v.provider_id);
      const method = rows('bookingSourceMethods').find((m) => m.id === v.source_method_id);
      const multi = v.product === 'Flight' && v.trip_type === 'Multi-City';
      const segments: R[] = multi ? (v.segments ?? []) : [];
      // Feedback #11 — persist coalesced Other value into description before derive/save.
      const otherWhat = v.product === 'Other' ? otherWhatIsItText(v) : '';
      const saveValues =
        v.product === 'Other' && otherWhat
          ? { ...v, description: otherWhat, reservation_summary: otherWhat }
          : v;
      const { start, end, summary } = derivedTravel(saveValues, provider?.name);
      const travel = {
        product: v.product,
        summary,
        provider_id: v.provider_id || null,
        channel: method?.name || 'Unknown',
        travel_start: start,
        travel_end:
          v.product === 'Flight' && v.trip_type === 'One Way'
            ? v.travel_start
            : end || start,
        details: {
          // A return date is known only when staff entered one. One way has no return.
          end_date_known: multi || (v.trip_type !== 'One Way' && !!v.travel_end),
          confirmations: refs
            .filter((r) => r.type !== 'ticket_number' && r.type !== 'booking_source_confirmation')
            .map((r) => r.value),
          // Persist typed confirmation so revise/list seed matches what staff entered.
          primary_reference: String(v.primary_reference || '').trim() || undefined,
          provider_references: refs.filter((r: R) => r.provider_id),
          booking_source_confirmation: parseList(v.booking_source_confirmation ?? ''),
          // PRIMARY optional sheet facts (Simple) — never invent money from these.
          sabre: String(v.sabre_reference || '').trim() || undefined,
          voucher_hotel_confirmation:
            String(v.voucher_hotel_confirmation || '').trim() || undefined,
          account: String(v.sheet_account || '').trim() || undefined,
          // Cap1 / PM evidence (How booked = Capital One) — never a second sale or auto payment.
          ...(howBooked === 'Capital One' || cap1Channel
            ? {
                pm_evidence: buildCap1PmEvidenceFields(v),
              }
            : {}),
          ...onlinePriceDetailsPatch(v),
          ...paidSheetEvidencePatch(v),
          ...paidCashEvidencePatch(v),
          ...tcVoucherEvidencePatch(v),
          ...(String(v.referrer_note || '').trim()
            ? { referrer_note: String(v.referrer_note).trim() }
            : {}),
          reservation_summary:
            v.product === 'Other'
              ? otherWhat || summary
              : v.summary_override
                ? v.reservation_summary
                : summary,
          summary_generated: true,
          reservation_summary_generated: v.product === 'Other' ? !otherWhat : !v.summary_override,
          ...bookingProductDetails(saveValues, provider?.name),
        },
      };
      if (v.held_pnr && !v.ticketing_deadline)
        throw new Error('Held PNR requires a ticketing deadline date');
      const entryDoc = normalizeEntryDocumentDraft({
        label: v.document_label,
        kind: v.document_kind,
        url: v.document_url,
        note: v.document_note,
        added_on: v.document_added_on || v.booked_on,
      });
      const pmEvidenceFields =
        howBooked === 'Capital One' || cap1Channel ? buildCap1PmEvidenceFields(v) : {};
      let operational: R = {
        trip_type: v.product === 'Flight' ? v.trip_type : undefined,
        segments: multi ? segments : undefined,
        how_booked: howBooked || undefined,
        ...(Object.keys(draftProfitDriversForSave(v)).length
          ? { draft_profit_drivers: draftProfitDriversForSave(v) }
          : {}),
        ...(Object.keys(pmEvidenceFields).length
          ? { pm_evidence: pmEvidenceFields }
          : {}),
        ...(howBooked === 'Hotel at program rate (FHR)'
          ? {
              program_rate_name: String(v.program_rate_name || '').trim() || undefined,
              program_perks: String(v.program_perks || '').trim() || undefined,
              program_benefit_gained:
                String(v.program_benefit_gained || '').trim() || undefined,
            }
          : {}),
        ...(howBooked === 'Hotel with commission' && isHotelPaidBy(v.hotel_paid_by)
          ? { hotel_paid_by: v.hotel_paid_by as HotelPaidBy }
          : {}),
        ...(profitFamily === 'cash_gds' && isGdsCommissionable(v.gds_commissionable)
          ? { gds_commissionable: v.gds_commissionable as GdsCommissionable }
          : {}),
        ticketing_deadline: v.held_pnr ? v.ticketing_deadline || null : undefined,
        source_profile_id: v.source_profile_id || null,
        pricing: can('edit_customer_charges')
          ? {
              method: v.pricing_method || 'Manual Customer Price',
              comparable_price:
                percentPricing || v.record_comparable ? usd(v.comparable_price) : undefined,
              discount_bps:
                percentPricing && v.discount_percent !== ''
                  ? decimalUnits(v.discount_percent)
                  : undefined,
              margin_cents: fixedMarginPricing ? usd(v.fixed_margin) : undefined,
              manual_override: percentPricing && !!v.price_override,
            }
          : undefined,
        other_description: v.product === 'Other' ? otherWhat || undefined : undefined,
        taxes:
          usd(v.tax_amount) !== undefined && (can('manage_funding') || v.tax_bearer !== 'Padova')
            ? {
                amount: usd(v.tax_amount),
                bearer: v.tax_bearer || 'Unknown',
                economic_bearer: v.tax_economic_bearer || 'Unknown',
                customer_recovery:
                  v.tax_economic_bearer === 'Customer' ? usd(v.tax_customer_recovery) : undefined,
                method:
                  v.tax_bearer === 'Padova' && !v.tax_included
                    ? (() => {
                        const resolved = resolvePaymentMethod(
                          v.tax_method,
                          v.tax_method_custom,
                        );
                        if (
                          (v.tax_method === PAYMENT_METHOD_OTHER ||
                            v.tax_method === 'Other') &&
                          !resolved
                        )
                          throw new Error('Enter the new tax payment method name');
                        return resolved || undefined;
                      })()
                    : undefined,
                account_id:
                  v.tax_bearer === 'Padova' && !v.tax_included ? v.tax_account_id || null : null,
                included_in_component: v.tax_bearer === 'Padova' && !!v.tax_included,
              }
            : undefined,
        version: 1,
        draft_id: v.draft_id,
        intake_source: (() => {
          const src = String(
            v.intake_provenance?.source ||
              props.config.defaults.intake_provenance?.source ||
              '',
          ).trim();
          if (
            src === 'whatsapp' ||
            src === 'email' ||
            src === 'staff_paste' ||
            src === 'staff_upload' ||
            src === 'instinct'
          )
            return src;
          return v.draft_id ? undefined : ('manual' as const);
        })(),
        source_method_id: v.source_method_id || null,
        award_program_id: method?.award ? v.award_program_id || null : null,
        new_travelers: pendingNewTravelers,
        references: refs,
        notes: v.notes ?? '',
        price_breakdown_note: String(v.price_breakdown_note || '').trim() || undefined,
        sale_known: baseSale !== undefined,
        additional_charge: extraCharge,
        additional_charge_note:
          extraCharge && String(v.additional_charge_note || '').trim()
            ? String(v.additional_charge_note).trim().slice(0, 500)
            : undefined,
        components: componentInput,
        // Soft-merge C: IATA / secondary receivables only via Add commission.
        // Referring org on booking still applies the accepted partnership payable once.
        // Hotel with commission: expected Money Back line (amount Unknown until posted).
        // Cash / GDS: commissionable Yes → 50/50 expected; No → none; Unknown → Unknown.
        commission:
          howBooked === 'Hotel with commission'
            ? hotelCommissionEntryTerms({
                collectingAgency: Boolean(v.iata_collecting_agency),
                grossCents: usd(v.commission_gross),
                splitChanged: Boolean(v.commission_split_open),
                keepBps:
                  v.commission_split_open && String(v.commission_keep_percent || '').trim()
                    ? Math.round(Number(v.commission_keep_percent) * 100)
                    : null,
                fixedRetainedCents:
                  v.commission_split_open && String(v.commission_keep_fixed || '').trim()
                    ? usd(v.commission_keep_fixed)
                    : null,
                expectedOn: v.commission_expected_on || null,
                actualCents: usd(v.commission_actual),
                actualOn: v.commission_actual_on || null,
              })
            : profitFamily === 'cash_gds'
              ? gdsCommissionExpectedSeed(
                  isGdsCommissionable(v.gds_commissionable)
                    ? (v.gds_commissionable as GdsCommissionable)
                    : undefined,
                )
              : undefined,
        secondary_commission: undefined,
        standing_deals: (() => {
          const parties = [...(state.parties ?? []), ...(extra.parties ?? [])];
          const customer = parties.find((p: R) => p.id === v.customer_id);
          const deals = partyStandingDeals(customer);
          const taxCents = usd(v.tax_amount);
          const seeded = deals.length
            ? buildStandingDealExpectations({
                deals,
                product: v.product,
                saleCents: baseSale ?? null,
                taxCents: taxCents ?? null,
              })
            : [];
          const entryExtra = normalizeEntryExtraIncomeDraft({
            label: v.extra_income_label,
            percent: v.extra_income_percent,
            basis: v.extra_income_basis,
            note: v.extra_income_note,
            saleCents: baseSale ?? null,
            taxCents: taxCents ?? null,
            dealId: 'entry-more',
          });
          return mergeStandingDealExpectations(seeded, entryExtra);
        })(),
        referring_organization_id: can('manage_commissions')
          ? v.referring_organization_id || null
          : undefined,
      };
      if (entryDoc) {
        operational = appendBookingDocument(operational, {
          id: crypto.randomUUID(),
          ...entryDoc,
        });
      }
      await onSubmit({
        customer_id: v.customer_id,
        product: v.product,
        channel: method?.name || 'Unknown',
        summary,
        booked_on: v.booked_on,
        travel_start: start,
        travel_end: travel.travel_end,
        traveler_ids: [
          ...new Set([...(v.traveler_ids ?? []).map(String), ...linkTravelerIdsOnSave]),
        ],
        confirmations: [...new Set(refs.map((r) => r.value))],
        sale: baseSale ?? 0,
        reservation_status: v.held_pnr ? 'Held' : 'Booked',
        travel_components_input: [travel],
        itinerary: {
          cost_status: 'Pending',
          sale_known: baseSale !== undefined,
          ...(v.held_pnr && v.ticketing_deadline
            ? { ticketing_deadline: v.ticketing_deadline }
            : {}),
        },
        operational,
        open_after_save: openAfterSave,
        ...(() => {
          const allocate = baseSale !== undefined && can('edit_customer_charges');
          const payerId =
            String(v.receipt_party_id || '').trim() || v.customer_id || undefined;
          const buildReceipt = (input: {
            amount: number;
            methodRaw: string;
            methodCustom?: string;
            reference: string;
            feeText?: string;
            costText?: string;
            feeCents?: number;
            costCents?: number;
          }) => {
            const resolved = resolvePaymentMethod(input.methodRaw, input.methodCustom);
            if (
              (input.methodRaw === PAYMENT_METHOD_OTHER || input.methodRaw === 'Other') &&
              !resolved
            )
              throw new Error('Enter the new customer payment method name');
            const methodName = resolved || input.methodRaw;
            // Card fee posts as a separate booking charge (not mixed into sale).
            let customer_card_fee = input.feeCents ?? 0;
            let padova_card_cost = input.costCents ?? 0;
            if (isCardPaymentMethod(methodName)) {
              if (input.feeText != null && String(input.feeText).trim())
                customer_card_fee = decimalUnits(String(input.feeText));
              if (input.costText != null && String(input.costText).trim())
                padova_card_cost = decimalUnits(String(input.costText));
              if (customer_card_fee < 0 || padova_card_cost < 0)
                throw new Error('Card fee amounts cannot be negative.');
            } else {
              customer_card_fee = 0;
              padova_card_cost = 0;
            }
            if (customer_card_fee > 0 && !allocate)
              throw new Error(
                'Card fee requires allocating Paid now to this booking — set a known sale, or clear the fee.',
              );
            return {
              amount: input.amount,
              date: v.receipt_date || v.booked_on,
              method: methodName,
              account_id: v.receipt_account_id || undefined,
              reference: input.reference ?? '',
              ...(payerId ? { party_id: payerId } : {}),
              allocate_to_booking: allocate,
              ...(customer_card_fee > 0 || padova_card_cost > 0
                ? { customer_card_fee, padova_card_cost }
                : {}),
            };
          };
          const receipts = entryPaymentLines.map((line) =>
            buildReceipt({
              amount: line.amount_cents,
              methodRaw: line.method,
              reference: line.reference,
              feeCents: line.customer_card_fee_cents,
              costCents: line.padova_card_cost_cents,
            }),
          );
          const draftCents = usd(v.received);
          if (draftCents != null && draftCents > 0) {
            receipts.push(
              buildReceipt({
                amount: draftCents,
                methodRaw: String(v.receipt_method || ''),
                methodCustom: v.receipt_method_custom,
                reference: String(v.receipt_reference ?? ''),
                feeText: v.receipt_customer_card_fee,
                costText: v.receipt_padova_card_cost,
              }),
            );
          }
          if (receipts.length > 1) return { customer_payments: receipts };
          if (receipts.length === 1) return { customer_payment: receipts[0] };
          return {};
        })(),
      });
      recoveryFinished.current = true;
      clearBookingRecovery(state.actor.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save');
    } finally {
      setBusy(false);
    }
  }
  function focusSaveGap(id: BookingSaveGapId) {
    setHighlightedSaveGap(id);
    const focusId = bookingSaveGapFocusId(id);
    window.setTimeout(() => {
      const el =
        document.getElementById(focusId) ||
        (id === 'from_to' ? document.getElementById('entry-origin') : null);
      if (!el && pageExpand && (id === 'from_to' || id === 'segments')) {
        setEntryDepth(BOOKING_ENTRY_DEPTH.simple);
        window.setTimeout(() => {
          const next =
            document.getElementById(focusId) || document.getElementById('entry-origin');
          next?.focus();
          /* scroll-margin-bottom clears sticky Save footer (Prompt 17). */
          next?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 40);
        return;
      }
      el?.focus();
      (el?.closest('.form-field, .booking-field-wrap, .booking-save-field') || el)?.scrollIntoView(
        { behavior: 'smooth', block: 'nearest' },
      );
    }, 30);
  }
  function commitDraftPayment() {
    if (paymentAddLock.current) return;
    paymentAddLock.current = true;
    window.setTimeout(() => {
      paymentAddLock.current = false;
    }, 0);
    const method =
      v.receipt_method === PAYMENT_METHOD_OTHER || v.receipt_method === 'Other'
        ? String(v.receipt_method_custom || '').trim()
        : String(v.receipt_method || 'Zelle').trim();
    const draft = {
      amountText: String(v.received ?? ''),
      method,
      reference: String(v.receipt_reference ?? ''),
      customerCardFeeText: isCardPaymentMethod(v.receipt_method)
        ? String(v.receipt_customer_card_fee ?? '')
        : '',
      padovaCardCostText: isCardPaymentMethod(v.receipt_method)
        ? String(v.receipt_padova_card_cost ?? '')
        : '',
    };
    const preview = addEntryPaymentLine(
      Array.isArray(v.entry_payment_lines) ? v.entry_payment_lines : [],
      { id: 'preview', ...draft },
    );
    if (!preview.ok) {
      setPaymentDraftError(preview.error);
      window.setTimeout(() => document.getElementById('booking-next-payment-amount')?.focus(), 0);
      return;
    }
    setPaymentDraftError('');
    setV((old) => {
      const lines = Array.isArray(old.entry_payment_lines) ? old.entry_payment_lines : [];
      const result = addEntryPaymentLine(lines, { id: crypto.randomUUID(), ...draft });
      if (!result.ok) return old;
      return {
        ...old,
        entry_payment_lines: result.lines,
        received: '',
        receipt_reference: '',
        receipt_method: 'Zelle',
        receipt_method_custom: '',
        receipt_customer_card_fee: '',
        receipt_padova_card_cost: '',
        received_manual: false,
        payment_status: 'Unpaid',
        customer_status_unresolved: false,
      };
    });
    window.setTimeout(() => document.getElementById('booking-next-payment-amount')?.focus(), 30);
  }
  function removeDraftPayment(id: string) {
    setV((old) => ({
      ...old,
      entry_payment_lines: removeEntryPaymentLine(
        Array.isArray(old.entry_payment_lines) ? old.entry_payment_lines : [],
        id,
      ),
    }));
  }
  if (travelerDetailsId && onInlineCommand)
    return (
      <BookingTravelerDetails
        personId={travelerDetailsId}
        state={state}
        onClose={() => setTravelerDetailsId('')}
        onCommand={onInlineCommand}
        onPersonSaved={(person) =>
          setExtra((old) => ({
            ...old,
            parties: [...(old.parties ?? []).filter((p: R) => p.id !== person.id), person],
          }))
        }
      />
    );
  if (inline && onInlineCommand)
    return (
      <CommandForm
        config={{
          kind: inline.kind,
          defaults: inline.defaults,
          inline_role: inline.defaults.roles?.[0],
          inline_notice: true,
        }}
        state={state}
        onClose={() => setInline(null)}
        onCreateParty={props.onCreateParty}
        onInlineCommand={onInlineCommand}
        onSubmit={async (data) => {
          const r = await onInlineCommand(
            inline.kind,
            data,
            inline.key ?? (inline.key = crypto.randomUUID()),
          );
          setExtra((old) => ({
            ...old,
            [inline.source]: [...(old[inline.source] ?? []), { ...data, ...r }],
          }));
          inline.set(r.id);
          if (inline.source === 'assets')
            setComponents((previous) =>
              previous.map((c) =>
                c.asset_id === r.id ? { ...c, unit: assetUnit({ ...data, ...r }) } : c,
              ),
            );
          setInline(null);
        }}
      />
    );
  const entryForm = (
      <form
        className={
          pageMode
            ? pageExpand
              ? 'booking-entry booking-entry-page booking-entry-mock-simple booking-entry-mock-expand'
              : 'booking-entry booking-entry-page booking-entry-mock-simple'
            : 'modal booking-entry'
        }
        onSubmit={(e) => {
          // Primary Save → shareable booking URL (what you enter is what you see).
          openAfterSaveRef.current = true;
          void save(e);
        }}
        role={moduleMode || !pageMode ? 'dialog' : undefined}
        aria-modal={moduleMode || !pageMode ? true : undefined}
        aria-labelledby="booking-entry-title"
      >
        <div className="modal-head booking-entry-head">
          <div className="booking-entry-head-copy">
            {!pageMode ? (
              <div className="booking-entry-eyebrow">Padova Travel · Booking entry</div>
            ) : null}
            <div
              className={
                pageExpand
                  ? 'booking-entry-title-row booking-expanded-entry-head'
                  : 'booking-entry-title-row'
              }
            >
              {pageExpand ? (
                <>
                  <button
                    type="button"
                    className="back"
                    disabled={busy}
                    onClick={() => {
                      // Stay on this booking. Back from Expand returns to Simple.
                      setEntryDepth(BOOKING_ENTRY_DEPTH.simple);
                      setV((old) =>
                        bookingEntryValuesForDepth(old, BOOKING_ENTRY_DEPTH.simple),
                      );
                    }}
                  >
                    Back
                  </button>
                  {/* Mock Expanded head: Back · customer · type·route · Simple/Expanded (one row). */}
                  <h2 id="booking-entry-title" className="booking-expanded-customer">
                    {String(
                      [...(state.parties ?? []), ...(extra.parties ?? [])].find(
                        (p: R) => p.id === v.customer_id,
                      )?.name || '',
                    ).trim() ||
                      (isRevise ? 'Edit booking' : 'New booking')}
                  </h2>
                  <span className="booking-expanded-meta">
                    {(() => {
                      const product = String(v.product || 'Booking');
                      const route = flightDisplayRoute(v);
                      return route ? `${product} · ${route}` : product;
                    })()}
                  </span>
                </>
              ) : (
                <h2 id="booking-entry-title">
                  {isRevise
                    ? 'Edit booking'
                    : props.config.defaults.draft_id
                      ? 'Continue Draft'
                      : 'New booking'}
                </h2>
              )}
              {pageMode ? (
                <div
                  className="booking-entry-depth"
                  role="group"
                  aria-label="Booking entry depth"
                >
                  <button
                    type="button"
                    className={
                      simpleMode ? 'booking-mock-type-seg on' : 'booking-mock-type-seg'
                    }
                    aria-pressed={simpleMode}
                    disabled={busy}
                    onClick={() => {
                      setEntryDepth(BOOKING_ENTRY_DEPTH.simple);
                      setV((old) =>
                        bookingEntryValuesForDepth(old, BOOKING_ENTRY_DEPTH.simple),
                      );
                    }}
                  >
                    Simple
                  </button>
                  <button
                    type="button"
                    className={
                      !simpleMode ? 'booking-mock-type-seg on' : 'booking-mock-type-seg'
                    }
                    aria-pressed={!simpleMode}
                    disabled={busy}
                    onClick={() => {
                      // Display-only switch — never save. Values stay in form state.
                      setPaymentDraftError('');
                      setEntryDepth(BOOKING_ENTRY_DEPTH.expand);
                      setV((old) =>
                        bookingEntryValuesForDepth(old, BOOKING_ENTRY_DEPTH.expand),
                      );
                    }}
                  >
                    {simpleMode ? 'Expand' : 'Expanded'}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
          {/* Edit page keeps no ×. New booking module and legacy modal do. */}
          {moduleMode || !pageMode ? (
          <button
            type="button"
            className="booking-entry-close"
            onClick={() => void closeBooking()}
            disabled={busy && !readingPasteFile}
            aria-label={
              readingPasteFile
                ? 'Stop reading file'
                : isRevise
                  ? 'Back to booking'
                  : 'Close dialog'
            }
          >
            <span aria-hidden="true">×</span>
          </button>
          ) : null}
        </div>
        <div className="modal-body">
          {error && !inlineMappedError ? (
            <div
              ref={errorBannerRef}
              className="booking-entry-alert"
              role="alert"
              tabIndex={-1}
            >
              <strong>Needs a fix</strong>
              <span>{error}</span>
            </div>
          ) : null}
          {props.config.defaults.intake_provenance?.source && (
            <div className="intake-provenance-banner" role="status">
              <strong>Intake draft. Review before Save Booking</strong>
              <span>
                {formatIntakeProvenanceLine(props.config.defaults.intake_provenance)}
              </span>
              <span>Nothing posts money until you approve and Save Booking.</span>
            </div>
          )}
          {livePastePreview.reservationBlock ? (
            <div className="form-alert form-alert-warn intake-reservation-gate" role="alert">
              <strong>Not a verified booking confirmation</strong>
              <span>{livePastePreview.reservationBlock}</span>
            </div>
          ) : null}
          {showSaveGapBanner ? (
            <div id="booking-save-gaps" className="booking-save-gaps" role="alert">
              <strong>
                Can't save yet – {saveGaps.length} thing{saveGaps.length === 1 ? '' : 's'} missing:
              </strong>
              <ul>
                {saveGaps.map((gap) => (
                  <li key={gap.id}>
                    {gap.label}{' '}
                    <button type="button" onClick={() => focusSaveGap(gap.id)}>
                      Go to field
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {pageExpand && showSaveGapBanner ? (
            <div className="booking-save-fields" aria-label="Fields needed to save">
              <div
                className={
                  highlightedSaveGap === 'customer'
                    ? 'booking-save-field is-save-target'
                    : 'booking-save-field'
                }
              >
                {entity('customer_id', 'Customer', 'parties', 'party', {
                  roles: ['customer'],
                  required: true,
                  fieldError: customerMissing
                    ? isRevise
                      ? 'Select a customer before saving.'
                      : 'Select a customer, or Save Draft if still incomplete.'
                    : '',
                })}
              </div>
              {v.product !== 'Flight' ? (
                <div
                  className={
                    highlightedSaveGap === 'travel_start'
                      ? 'booking-save-field is-save-target'
                      : 'booking-save-field'
                  }
                >
                  <label>
                    {saveDateLabels.start} <span className="req-star">*</span>
                    <input
                      id="save-field-travel_start"
                      aria-label={saveDateLabels.start}
                      type="date"
                      value={v.travel_start ?? ''}
                      onChange={(e) => change('travel_start', e.target.value)}
                    />
                  </label>
                </div>
              ) : null}
              {v.product !== 'Flight' && saveDateLabels.end ? (
                <div
                  className={
                    highlightedSaveGap === 'travel_end'
                      ? 'booking-save-field is-save-target'
                      : 'booking-save-field'
                  }
                >
                  <label>
                    {saveDateLabels.end} <span className="req-star">*</span>
                    <input
                      id="save-field-travel_end"
                      aria-label={saveDateLabels.end}
                      type="date"
                      min={v.travel_start || undefined}
                      title={
                        v.travel_start
                          ? `${saveDateLabels.end} cannot be before ${saveDateLabels.start}`
                          : undefined
                      }
                      value={v.travel_end ?? ''}
                      onChange={(e) => change('travel_end', e.target.value)}
                    />
                  </label>
                  {v.product === 'Flight' && v.trip_type === 'Round Trip' ? (
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => change('trip_type', 'One Way')}
                    >
                      One way
                    </button>
                  ) : null}
                </div>
              ) : null}
              {/* Feedback #11 — What is it? stays in the people row; no second copy here. */}
            </div>
          ) : null}
          {pageExpand ? (
            <BookingEntryExpandPreview
              values={v}
              change={change}
              busy={busy}
              dollars={dollars}
              saleCents={baseSale == null ? null : baseSale}
              draftProfit={draftProfit}
              costCents={
                bookedCostCents === undefined
                  ? null
                  : bookedCostCents
              }
              costInput={String(components[0]?.cost ?? '')}
              onCostInput={(cost) => {
                setComponents((old) => {
                  if (!old.length) {
                    return [
                      {
                        ...defaultBookingCostComponentSeed({
                          howBooked,
                          booked_on: v.booked_on,
                        }),
                        cost,
                        entry_placeholder: false,
                      },
                    ];
                  }
                  return old.map((row, idx) =>
                    idx === 0 ? { ...row, cost, entry_placeholder: false } : row,
                  );
                });
              }}
              paidCents={
                committedPaidCents === 0 && String(v.received ?? '').trim() === ''
                  ? null
                  : received
              }
              customerName={
                String(
                  [...(state.parties ?? []), ...(extra.parties ?? [])].find(
                    (p: R) => p.id === v.customer_id,
                  )?.name || '',
                ).trim() ||
                (isRevise ? 'Edit booking' : 'New booking')
              }
              channelName={
                String(
                  rows('bookingSourceMethods').find((m: R) => m.id === v.source_method_id)
                    ?.name ||
                    v.booked_through ||
                    '',
                ).trim()
              }
              travelSupplierName={
                String(
                  [...(state.parties ?? []), ...(extra.parties ?? [])].find(
                    (p: R) => p.id === v.provider_id,
                  )?.name || '',
                ).trim()
              }
              travelSupplierOptions={[...(state.parties ?? []), ...(extra.parties ?? [])]
                .filter((p: R) => eligibleParty(p, providerRole(v.product)))
                .map((p: R) => ({ value: p.id, label: String(p.name || p.id) }))}
              purchasedFromId={String(components[0]?.seller_id || '')}
              onPurchasedFromChange={(sellerId) => {
                setComponents((old) => {
                  if (!old.length) {
                    return [
                      {
                        ...defaultBookingCostComponentSeed({
                          howBooked,
                          booked_on: v.booked_on,
                        }),
                        type: 'Outside seller',
                        seller_id: sellerId,
                        entry_placeholder: false,
                      },
                    ];
                  }
                  return old.map((row, idx) =>
                    idx === 0
                      ? {
                          ...row,
                          type: ['Outside seller', 'Other'].includes(row.type)
                            ? row.type
                            : 'Outside seller',
                          seller_id: sellerId,
                          entry_placeholder: false,
                        }
                      : row,
                  );
                });
              }}
              purchasedFromOptions={[...(state.parties ?? []), ...(extra.parties ?? [])]
                .filter((p: R) => eligibleParty(p, 'seller'))
                .map((p: R) => ({ value: p.id, label: String(p.name || p.id) }))}
              paymentMethodOptions={
                Array.isArray(state.paymentAccounts)
                  ? state.paymentAccounts.map((m: R) => String(m.name || '')).filter(Boolean)
                  : []
              }
              howBooked={howBooked}
              isRevise={isRevise}
              onSelectHowBooked={applyHowBookedPreset}
              onHotelPaidBy={applyHotelPaidBy}
              sourceProfiles={rows('bookingSourceProfiles')}
              travelerOptions={[...(state.parties ?? []), ...(extra.parties ?? [])]
                .filter((p: R) => p?.id && String(p.name || '').trim())
                .map((p: R) => ({ value: String(p.id), label: String(p.name || p.id) }))}
              travelerIds={Array.isArray(v.traveler_ids) ? v.traveler_ids.map(String) : []}
              onTravelerIdsChange={(ids) => change('traveler_ids', ids)}
              onFlightChange={(next) => setV(next)}
              travelStartError={travelStartInlineError}
              travelEndError={travelEndInlineError}
              onCommitPayment={commitDraftPayment}
              onRemovePayment={removeDraftPayment}
              paymentDraftError={paymentDraftError}
              onClearPaymentDraftError={() => setPaymentDraftError('')}
              paidBySlot={
                can('edit_payments') ? (
                  <div
                    className="booking-mock-payer booking-payments-paid-by"
                    title="Defaults to the customer — change only if someone else paid"
                  >
                    {entity(
                      'receipt_party_id',
                      'Paid by',
                      'parties',
                      'party',
                      { roles: ['customer'] },
                      (id) => change('receipt_party_id', id || v.customer_id),
                      v.receipt_party_id || v.customer_id,
                      (p) => {
                        const roles = Array.isArray(p.roles) ? p.roles : [];
                        return (
                          p.id === v.customer_id ||
                          eligibleParty(p, 'customer') ||
                          roles.includes('payer')
                        );
                      },
                    )}
                  </div>
                ) : null
              }
            />
          ) : (
          <>
          {!mockSimple ? (
          <details
            ref={quickPasteRef}
            className="booking-quick-paste"
            open={quickPasteOpen}
            onToggle={(e) => {
              if (ignoreQuickPasteToggle.current) return;
              const open = (e.currentTarget as HTMLDetailsElement).open;
              setQuickPasteOpen(open);
              if (paste.trim()) userClosedQuickPaste.current = !open;
              else userClosedQuickPaste.current = false;
            }}
          >
            <summary className="booking-quick-paste-summary">
              <span className="booking-quick-paste-summary-copy">
                <strong>Quick start</strong>
                <small>
                  Paste text, or drop a PDF / screenshot / .eml, we fill matching fields. You
                  review before Save Booking. Missing stays Unknown.
                </small>
              </span>
              <span
                className="paste-tools"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
            <button
              type="button"
                  className="btn small ghost"
              onClick={() => void copy(quickPasteAIInstructions, 'AI instructions')}
            >
              Copy AI Instructions
            </button>
            <button
              type="button"
                  className="btn small ghost"
              onClick={() => void copy(quickPasteExample, 'Example')}
            >
              Copy Example
            </button>
                {copyStatus ? <span role="status">{copyStatus}</span> : null}
              </span>
            </summary>
            <div className="booking-quick-paste-panel">
              <section className="intake-preview intake-preview-client booking-intake-preview">
                <div className="intake-preview-grid">
                  <div className="intake-preview-left">
                    <div
                      className={`intake-paste-box${pasteDrag ? ' is-dragging' : ''}`}
                      onDragEnter={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!busy) setPasteDrag(true);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!busy) setPasteDrag(true);
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setPasteDrag(false);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setPasteDrag(false);
                        if (busy) return;
                        const file = e.dataTransfer.files?.[0] ?? null;
                        if (file) void loadBookingPasteFile(file);
                      }}
                    >
                      <div className="intake-panel-head-row">
                        <h3>What you pasted</h3>
          </div>
                      {!paste.trim() && !busy ? (
                        <p className="booking-fill-drop-hint" aria-hidden>
                          Drop PDF, screenshot, .eml, or paste Field: Value text
                        </p>
                      ) : null}
            <textarea
                        className="intake-preview-raw intake-preview-editable"
                        rows={10}
              value={paste}
                        disabled={busy}
                        aria-label="What you pasted"
                        placeholder="Paste Field: Value lines, or drop a PDF / screenshot above…"
                        onChange={(e) => {
                          const text = e.target.value;
                          setPaste(text);
                          setPasteHelperStatus('');
                          queueApplyPaste(text);
                        }}
                      />
                      <div className="intake-paste-actions">
                        <label className="intake-file-link" htmlFor="booking-quick-paste-file">
                          <Upload size={14} aria-hidden />
                          PDF · screenshot · .eml · browse
                          <input
                            id="booking-quick-paste-file"
                            type="file"
                            className="intake-file-input"
                            disabled={busy}
                            accept=".txt,.csv,.md,.eml,.json,.pdf,.png,.jpg,.jpeg,.webp,.gif,text/plain,text/csv,message/rfc822,application/pdf,image/png,image/jpeg,image/webp,image/gif"
                            onChange={(e) => {
                              const file = e.target.files?.[0] ?? null;
                              e.target.value = '';
                              if (file) void loadBookingPasteFile(file);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          className="intake-sample-btn"
                          disabled={busy}
                          onClick={() => {
                            setPasteFileName('');
                            userClosedQuickPaste.current = false;
                            setQuickPasteOpenSafe(true);
                            setPaste(INTAKE_SAMPLE_PASTE);
                            void applyPaste(INTAKE_SAMPLE_PASTE);
                          }}
                        >
                          Use sample
            </button>
                        {pasteFileName ? (
                          <span className="intake-file-chip">
                            {pasteFileName}
                            <button
                              type="button"
                              className="btn small ghost"
                              disabled={busy}
                              onClick={() => setPasteFileName('')}
                            >
                              Remove
                            </button>
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="intake-preview-right">
                    <div className="intake-preview-right-head">
                      <h3>What we’ll fill in</h3>
                      {paste.trim() && !livePastePreview.unread ? (
                        <span className="intake-preview-count">
                          {livePastePreview.found} found
                          {livePastePreview.missing
                            ? ` · ${livePastePreview.missing} missing`
                            : ''}
                        </span>
                      ) : null}
                    </div>
                    <div className="intake-preview-scroll">
                      {livePastePreview.unread ? (
                        <p className="intake-preview-unread" role="alert">
                          {livePastePreview.unreadMessage || UNREAD_FILE_MESSAGE}
                        </p>
                      ) : !paste.trim() ? (
                        <div className="intake-preview-empty-state">
                          <p>Mapping shows here after you paste or drop a file.</p>
                        </div>
                      ) : (
                        <ul className="intake-preview-rows">
                          {livePastePreview.rows.map((row) => {
                            const required = INTAKE_REQUIRED_ROWS.has(row.id);
                            const needsAttention =
                              (row.status === 'missing' || row.status === 'confirm') &&
                              required;
                            return (
                              <li
                                key={row.id}
                                className={`${row.status}${needsAttention ? ' is-required-missing' : ''}`}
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
                                  </div>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </section>
              {pasteHelperStatus ? (
                <p className="booking-fill-helper-status" role="status" aria-live="polite">
                  {pasteHelperStatus}
                </p>
              ) : null}
              <div className="btn-row quick-paste-actions">
                <button
                  type="button"
                  className="btn primary"
                  disabled={busy || !paste.trim()}
                  onClick={() => {
                    setPasteHelperStatus('Re-applying mapped fields to the form…');
                    void applyPaste().then(() => {
                      const found = livePastePreview.found || 0;
                      setPasteHelperStatus(
                        found > 0
                          ? `Re-applied ${found} field${found === 1 ? '' : 's'}, review before Save.`
                          : 'Re-applied, check mapping; missing stays Unknown.',
                      );
                    });
                  }}
                >
                  Re-apply to form
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={busy || !paste.trim()}
                  onClick={() => {
                    void (async () => {
                      setBusy(true);
                      setError('');
                      setPasteIssues([]);
                      try {
                        const eml = looksLikeEml(paste);
                        const envelope = eml ? parseEmlEnvelope(paste) : {};
                        const text = eml ? extractTextFromEml(paste) || paste : paste;
                        const response = await fetch('/api/booking-intake', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            source: eml && envelope.mailbox ? 'email' : 'staff_paste',
                            text,
                            command_id: crypto.randomUUID(),
                            from_address: envelope.from_address,
                            subject: envelope.subject,
                            mailbox: envelope.mailbox,
                            filename: eml ? 'quick-paste.eml' : undefined,
                          }),
                        });
                        const result = await response.json();
                        if (!response.ok) throw new Error(result.error || 'Intake draft failed');
                        setPasteIssues([
                          `Draft saved${result.title ? ` (${result.title})` : ''}, open from Drafts to finish.`,
                        ]);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Intake draft failed');
                      } finally {
                        setBusy(false);
                      }
                    })();
                  }}
                >
                  Save as intake draft
                </button>
                    </div>
              {pasteIssues.length > 0 ? (
                <ul className="quick-paste-issues" aria-live="polite">
                  {pasteIssues.map((issue, i) => (
                    <li key={i}>{issue}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          </details>
          ) : null}
          {!pageMode ? (
          <nav className="booking-section-nav" aria-label="Booking sections">
            {primaryNav.map(({ id, label }) => (
              <a key={id} href={`#booking-${id}`}>
                {label}
              </a>
            ))}
          </nav>
          ) : null}
          {mockCard ? (
            <div className="booking-mock-type-row" role="group" aria-label="Booking type">
              <b>Type</b>
              {products.map((product) => (
                <button
                  key={product}
                  type="button"
                  className={
                    v.product === product ? 'booking-mock-type-seg on' : 'booking-mock-type-seg'
                  }
                  aria-pressed={v.product === product}
                  disabled={busy}
                  onClick={() => changeProduct(product)}
                >
                  {product}
                </button>
              ))}
            </div>
          ) : null}
          <div className="form-grid">
            <section className="booking-section full form-grid" id="booking-customer">
              {!pageMode ? (
              <h3 className="form-section-title">
                <span>1</span> Customer & Travelers<small>Who is billed and who is traveling</small>
              </h3>
              ) : null}
              {mockCard ? (
                <div className="booking-mock-people-row">
                  <div
                    ref={customerFieldRef}
                    className={
                      customerMissing
                        ? `booking-field-wrap booking-mock-customer has-error${
                            highlightedSaveGap === 'customer' ? ' is-save-target' : ''
                          }`
                        : `booking-field-wrap booking-mock-customer${
                            highlightedSaveGap === 'customer' ? ' is-save-target' : ''
                          }`
                    }
                  >
                    {entity('customer_id', 'Customer', 'parties', 'party', {
                      roles: ['customer'],
                      // Owner mock screenshot: red * on Customer (inline validate on Save).
                      required: true,
                    })}
                    {(() => {
                      const contact = partyContactAutofill({
                        phone: v.intake_customer_phone,
                        email: v.intake_customer_email,
                      });
                      return contact.line && v.customer_id ? (
                        <span className="booking-customer-contact" aria-label="Customer contact">
                          {contact.line}
                        </span>
                      ) : null;
                    })()}
                    {customerMissing ? (
                      <small className="field-hint-error" role="alert">
                        {isRevise
                          ? 'Select a customer before saving.'
                          : 'Select a customer, or Save Draft if still incomplete.'}
                      </small>
                    ) : null}
                  </div>
                  <div className="booking-mock-travelers form-field traveler-field">
                    <label>{peopleFieldLabel}</label>
                    {/* Feedback #1: chips wrap inside a fixed-width control — Route boxes do not move. */}
                    <div
                      ref={travelerControlRef}
                      className="booking-mock-traveler-control"
                      onMouseDown={(e) => {
                        if ((e.target as HTMLElement).closest('button, input')) return;
                        travelerInput.current?.focus();
                      }}
                    >
                      {/* Chips + input share one wrap row so the control height grows (no display:contents). */}
                      <div className="traveler-chips booking-mock-traveler-tags" aria-live="polite">
                        {v.traveler_ids.map((id: string, index: number) => {
                          const name =
                            rows('parties').find((p) => p.id === id)?.name ?? 'Traveler';
                          const isLast =
                            index === v.traveler_ids.length - 1 && v.new_travelers.length === 0;
                          return (
                            <span
                              className={
                                travelerChipArmed && isLast
                                  ? 'traveler-chip is-armed'
                                  : 'traveler-chip'
                              }
                              key={id}
                            >
                              <span>{name}</span>
                              <button
                                type="button"
                                className="btn small"
                                aria-label={`Remove ${peopleFieldHint} ${name} from this booking`}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  armTravelerChip(false);
                                  change(
                                    'traveler_ids',
                                    v.traveler_ids.filter((x: string) => x !== id),
                                  );
                                }}
                              >
                                ×
                              </button>
                            </span>
                          );
                        })}
                        {v.new_travelers.map((name: string, i: number) => {
                          const isLast = i === v.new_travelers.length - 1;
                          return (
                            <span
                              className={
                                travelerChipArmed && isLast
                                  ? 'traveler-chip booking-mock-tag is-armed'
                                  : 'traveler-chip booking-mock-tag'
                              }
                              key={`new-${i}`}
                            >
                              <span>{name}</span>
                              <span className="traveler-chip-new-badge" aria-label={`New ${peopleFieldHint}`}>
                                NEW
                              </span>
                              <button
                                type="button"
                                className="btn small"
                                aria-label={`Remove ${peopleFieldHint} ${name} from this booking`}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  armTravelerChip(false);
                                  change(
                                    'new_travelers',
                                    v.new_travelers.filter((_: string, j: number) => i !== j),
                                  );
                                }}
                              >
                                ×
                              </button>
                            </span>
                          );
                        })}
                        {/* Do not mirror live input as pending chips — that doubles the typed name. */}
                        <input
                          ref={travelerInput}
                          className="booking-mock-traveler-paste booking-mock-traveler-input"
                          aria-label={peopleFieldLabel}
                          aria-autocomplete="list"
                          aria-expanded={showTravelerMenu}
                          aria-controls="mock-traveler-matches"
                          role="combobox"
                          autoComplete="off"
                          placeholder={
                            guestPeopleField
                              ? 'Add guest…'
                              : v.traveler_ids.length || v.new_travelers.length
                                ? 'Add another…'
                                : 'Type first and last name'
                          }
                          value={traveler}
                          onChange={(e) => {
                            const value = e.target.value;
                            setTraveler(value);
                            armTravelerChip(false);
                            setBatchReview([]);
                            setTravelerAddPrompt(null);
                            setError('');
                          }}
                          onKeyDown={(e) => {
                            const emptyInput = traveler.length === 0;
                            if (
                              emptyInput &&
                              (e.key === 'Backspace' || e.key === 'Delete') &&
                              (v.traveler_ids.length || v.new_travelers.length)
                            ) {
                              e.preventDefault();
                              if (!travelerChipArmedRef.current) {
                                armTravelerChip(true);
                                return;
                              }
                              removeLastTravelerChip();
                              armTravelerChip(false);
                              return;
                            }
                            if (travelerChipArmedRef.current && e.key !== 'Backspace' && e.key !== 'Delete') {
                              armTravelerChip(false);
                            }
                            if (showTravelerMenu && travelerMenuRows.length) {
                              if (e.key === 'ArrowDown') {
                                e.preventDefault();
                                const pos = travelerSelectableIndexes.indexOf(travelerMenuHighlight);
                                const next =
                                  travelerSelectableIndexes[
                                    Math.min(travelerSelectableIndexes.length - 1, Math.max(0, pos) + 1)
                                  ] ?? travelerSelectableIndexes[0];
                                if (typeof next === 'number') setTravelerMenuHighlight(next);
                                return;
                              }
                              if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                const pos = travelerSelectableIndexes.indexOf(travelerMenuHighlight);
                                const next =
                                  travelerSelectableIndexes[Math.max(0, (pos < 0 ? 0 : pos) - 1)] ??
                                  travelerSelectableIndexes[0];
                                if (typeof next === 'number') setTravelerMenuHighlight(next);
                                return;
                              }
                              if (e.key === 'Enter' || e.key === 'Tab' || e.key === ',') {
                                if (e.key === 'Tab' && !traveler.trim()) return;
                                e.preventDefault();
                                const idx = travelerSelectableIndexes.includes(travelerMenuHighlight)
                                  ? travelerMenuHighlight
                                  : travelerSelectableIndexes[0];
                                if (typeof idx === 'number') selectTravelerMenuRow(idx);
                                return;
                              }
                            }
                            if (e.key === 'Enter' || e.key === ',' || (e.key === 'Tab' && traveler.trim())) {
                              e.preventDefault();
                              // Feedback #1: Enter / Tab / comma commit even when the list is closed.
                              commitMockTravelerPaste(traveler);
                              return;
                            }
                            if (e.key === 'Escape' && showTravelerMenu) {
                              e.preventDefault();
                              setTraveler('');
                              armTravelerChip(false);
                            }
                          }}
                          onBlur={() => {
                            window.setTimeout(() => {
                              const active = document.activeElement;
                              if (active?.closest?.('#mock-traveler-matches')) return;
                              armTravelerChip(false);
                              // Feedback #1/#6: blur links exact unique match only; odd names confirm first.
                              const trimmed = traveler.trim();
                              if (!trimmed) return;
                              const exact = exactSamePersonTravelerMatches(trimmed, [
                                ...travelerResults,
                                ...rows('parties'),
                              ]).filter(
                                (p) =>
                                  partyReusableAsTraveler(p) && !v.traveler_ids.includes(p.id),
                              );
                              if (exact.length === 1) requestPendingTraveler(trimmed);
                            }, 180);
                          }}
                        />
                      </div>
                    </div>
                    {showTravelerMenu ? (
                      <div
                        id="mock-traveler-matches"
                        className="traveler-match-menu booking-mock-traveler-matches"
                        role="listbox"
                        aria-label={guestPeopleField ? 'Matching guests' : 'Matching travelers'}
                        style={travelerMenuStyle}
                      >
                        {travelerMenuRows.map((row, index) => {
                          if (row.kind === 'person') {
                            const person = row.person;
                            return (
                              <button
                                key={person.id}
                                type="button"
                                role="option"
                                aria-selected={travelerMenuHighlight === index}
                                aria-disabled={row.alreadyAdded || undefined}
                                disabled={row.alreadyAdded}
                                className={[
                                  'traveler-match-option',
                                  row.alreadyAdded ? 'is-already-added' : '',
                                  travelerMenuHighlight === index ? 'is-active' : '',
                                ]
                                  .filter(Boolean)
                                  .join(' ')}
                                onMouseDown={(e) => e.preventDefault()}
                                onMouseEnter={() => {
                                  if (!row.alreadyAdded) setTravelerMenuHighlight(index);
                                }}
                                onClick={() => {
                                  if (row.alreadyAdded) return;
                                  requestPendingTraveler(String(person.name || ''));
                                }}
                              >
                                <span>{person.name}</span>
                                {row.alreadyAdded ? (
                                  <span className="traveler-match-already">Already added</span>
                                ) : person.email ? (
                                  <small>{person.email}</small>
                                ) : null}
                              </button>
                            );
                          }
                          return (
                            <button
                              key="create-traveler"
                              type="button"
                              role="option"
                              aria-selected={travelerMenuHighlight === index}
                              className={[
                                'traveler-match-option',
                                'traveler-match-create',
                                travelerMenuHighlight === index ? 'is-active' : '',
                              ]
                                .filter(Boolean)
                                .join(' ')}
                              onMouseDown={(e) => e.preventDefault()}
                              onMouseEnter={() => setTravelerMenuHighlight(index)}
                              onClick={() => commitMockTravelerPaste(row.label, { forceNew: true })}
                            >
                              + Add “{row.label}” as a new {peopleFieldHint}
                            </button>
                          );
                        })}
                        {travelerSearching ? (
                          <div className="traveler-match-hint" role="status">
                            Searching…
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                    {travelerAddPrompt?.kind === 'odd_name' ? (
                      <div
                        className="booking-traveler-name-prompt is-odd"
                        role="alertdialog"
                        aria-label="Odd traveler name"
                      >
                        <span>{oddTravelerNameMessage(travelerAddPrompt.name)}</span>
                        <div className="booking-traveler-name-prompt-actions">
                          <button
                            type="button"
                            className="btn small"
                            onClick={() =>
                              requestPendingTraveler(travelerAddPrompt.name, {
                                forceNew: travelerAddPrompt.forceNew,
                                skipOddConfirm: true,
                              })
                            }
                          >
                            Add anyway
                          </button>
                          <button
                            type="button"
                            className="btn small primary"
                            onClick={() => {
                              setTravelerAddPrompt(null);
                              setTraveler(travelerAddPrompt.name);
                              travelerInput.current?.focus();
                            }}
                          >
                            Fix it
                          </button>
                        </div>
                      </div>
                    ) : null}
                    {travelerAddPrompt?.kind === 'duplicate' ? (
                      <div
                        className="booking-traveler-name-prompt is-duplicate"
                        role="alertdialog"
                        aria-label="Existing traveler name"
                      >
                        <span>
                          Already in Customers: {travelerAddPrompt.person.name}
                          {(() => {
                            const pid = String(travelerAddPrompt.person.id || '');
                            const n = (state.bookings ?? []).filter(
                              (b: R) =>
                                String(b.customer_id) === pid ||
                                (Array.isArray(b.traveler_ids) &&
                                  b.traveler_ids.map(String).includes(pid)),
                            ).length;
                            return n ? ` · ${n} booking${n === 1 ? '' : 's'}` : '';
                          })()}
                        </span>
                        <div className="booking-traveler-name-prompt-actions">
                          <button
                            type="button"
                            className="btn small"
                            onClick={() => {
                              const person = travelerAddPrompt.person;
                              setTravelerAddPrompt(null);
                              void linkTravelerPerson(person);
                            }}
                          >
                            Use existing
                          </button>
                          <button
                            type="button"
                            className="btn small"
                            onClick={() =>
                              requestPendingTraveler(travelerAddPrompt.name, {
                                forceNew: true,
                                skipOddConfirm: true,
                                skipDuplicateOffer: true,
                              })
                            }
                          >
                            Add new anyway
                          </button>
                        </div>
                      </div>
                    ) : null}
                    {!mockSimple &&
                      (() => {
                        const customer = rows('parties').find((p) => p.id === v.customer_id);
                        if (
                          !customer?.id ||
                          !partyReusableAsTraveler(customer) ||
                          v.traveler_ids.includes(customer.id)
                        )
                          return null;
                        return (
                          <button
                            type="button"
                            className="btn small"
                            disabled={busy}
                            onClick={() => void linkTravelerPerson(customer)}
                          >
                            Same as customer
                          </button>
                        );
                      })()}
                  </div>
                  <div
                    className={
                      fromToPairMissing || otherDescriptionMissing
                        ? `booking-mock-route form-field is-invalid${
                            v.product === 'Flight' && v.trip_type === 'Multi-City' ? ' is-multi' : ''
                          }`
                        : `booking-mock-route form-field${
                            v.product === 'Flight' && v.trip_type === 'Multi-City' ? ' is-multi' : ''
                          }`
                    }
                  >
                    {/* PDF #1 / Prompt 18: label row shared height — Flight chips sit with Route label so From/To top-aligns with Customer / Travelers. */}
                    {v.product === 'Flight' ? (
                      <div className="booking-mock-route-head">
                        <label>Route</label>
                        <FlightTripTypeChips
                          values={v}
                          busy={busy}
                          onValues={(next) => setV(next)}
                        />
                      </div>
                    ) : (
                      <label>
                        {v.product === 'Hotel'
                          ? 'Property or city'
                          : v.product === 'Car'
                            ? 'Pick-up / drop-off'
                            : 'What is it?'}
                      </label>
                    )}
                    {v.product === 'Flight' ? (
                      <FlightTripFields
                        values={v}
                        busy={busy}
                        showTripType={false}
                        onValues={(next) => setV(next)}
                      />
                    ) : v.product === 'Hotel' ? (
                      <SearchableSelect
                        id="mock-entry-hotel-place"
                        label="Property or city"
                        freeText
                        options={pastHotelPlaceOptions}
                        value={String(v.location || v.reservation_summary || '')}
                        placeholder="Search or type property / city…"
                        emptyLabel="No past hotels yet — type a new one."
                        allowClear
                        onChange={(value) => {
                          if (value) rememberRecentPlace('hotel-places', value);
                          setV((old) => ({
                            ...old,
                            location: value,
                            ...(old.summary_override ? {} : { reservation_summary: value }),
                          }));
                        }}
                        onAdd={(query) => {
                          const q = String(query || '').trim();
                          if (!q) return;
                          rememberRecentPlace('hotel-places', q);
                          setV((old) => ({
                            ...old,
                            location: q,
                            ...(old.summary_override ? {} : { reservation_summary: q }),
                          }));
                        }}
                        addLabel={(q) => (q ? `Use “${q}”` : 'Type a property or city')}
                      />
                    ) : v.product === 'Car' ? (
                      <div
                        className="booking-mock-route-pick booking-mock-car-places"
                        role="group"
                        aria-label="Car pick-up and drop-off"
                      >
                        <SearchableSelect
                          id="mock-entry-car-pickup"
                          label="Pick-up"
                          freeText
                          hideCount
                          options={pastCarLocationOptions}
                          value={carPlacePair(v).pickup}
                          placeholder="Pick-up"
                          emptyLabel="Type pick-up place"
                          allowClear
                          onChange={(value) => setCarPlaces(value, carPlacePair(v).dropoff)}
                          onAdd={(query) => {
                            const q = String(query || '').trim();
                            setCarPlaces(q, carPlacePair(v).dropoff);
                          }}
                          addLabel={(q) => (q ? `Use “${q}”` : 'Type pick-up')}
                        />
                        <button
                          type="button"
                          className="btn route-swap booking-mock-route-swap"
                          aria-label="Swap pick-up and drop-off"
                          onClick={() => {
                            const pair = carPlacePair(v);
                            setCarPlaces(pair.dropoff, pair.pickup);
                          }}
                        >
                          ⇄
                        </button>
                        <SearchableSelect
                          id="mock-entry-car-dropoff"
                          label="Drop-off"
                          freeText
                          hideCount
                          options={pastCarLocationOptions}
                          value={carPlacePair(v).dropoff}
                          placeholder="Drop-off"
                          emptyLabel="Type drop-off place"
                          allowClear
                          onChange={(value) => setCarPlaces(carPlacePair(v).pickup, value)}
                          onAdd={(query) => {
                            const q = String(query || '').trim();
                            setCarPlaces(carPlacePair(v).pickup, q);
                          }}
                          addLabel={(q) => (q ? `Use “${q}”` : 'Type drop-off')}
                        />
                      </div>
                    ) : (
                      <input
                        id="save-field-description"
                        aria-label="What is it?"
                        aria-invalid={otherDescriptionMissing || undefined}
                        value={otherWhatIsItText(v)}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Canonical Other field + keep legacy Where/what slot in sync.
                          setV((old) => ({
                            ...old,
                            description: value,
                            reservation_summary: value,
                          }));
                        }}
                        placeholder="Cruise, tour, insurance…"
                      />
                    )}
                    {otherDescriptionMissing ? (
                      <small className="field-hint-error" role="alert">
                        {isRevise
                          ? 'Enter what this booking is for before saving.'
                          : 'Enter what this booking is for, or use Save Draft.'}
                      </small>
                    ) : fromToPairMissing ? (
                      <small className="field-hint-error" role="alert">
                        {fromToPairMessage}
                      </small>
                    ) : null}
                  </div>
                </div>
              ) : (
                <p className="muted full" role="status">
                  Booking entry is page-only (mock card). Open New booking or Edit from the
                  booking page — the old Add-traveler hybrid path is removed.
                </p>
              )}
              {!!batchReview.length && !mockCard && (
                <div className="traveler-batch full" aria-label="Review pasted travelers">
                  <p>
                    Exact matches are selected. Choose any ambiguous names, then add these
                    travelers.
                  </p>
                  {batchReview.map((r, i) => (
                    <Field key={r.key} label={r.name}>
                      {r.selected &&
                      (r.results.length === 0 ||
                        r.results.filter((p: R) => p.name.toLowerCase() === r.name.toLowerCase())
                          .length === 1) ? (
                        <span className="traveler-review-chip">
                          {r.selected === 'new'
                            ? 'New traveler · will create'
                            : 'Existing traveler · will reuse'}
                        </span>
                      ) : (
                        <select
                          aria-label={`Match traveler ${r.name}`}
                          value={r.selected}
                          onChange={(e) =>
                            setBatchReview((old) =>
                              old.map((x, j) => (j === i ? { ...x, selected: e.target.value } : x)),
                            )
                          }
                        >
                          <option value="">
                            {r.results.length > 1
                              ? `Choose among ${r.results.length} matches (required)`
                              : 'Choose existing traveler or create new'}
                          </option>
                          {r.results.map((p: R) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                              {r.results.filter((m: R) => m.name === p.name).length > 1
                                ? ` · ${p.id.slice(-6)}`
                                : ''}{' '}
                              · existing
                            </option>
                          ))}
                          <option value="new">Create {r.name} as a new traveler</option>
                        </select>
                      )}
                    </Field>
                  ))}
                  {!!batchReview.length && (
                    <button
                      type="button"
                      className="btn small"
                      disabled={busy || batchReview.some((r) => !r.selected)}
                      onClick={() => void confirmTravelers()}
                    >
                      Add {batchReview.length} traveler
                      {batchReview.length === 1 ? '' : 's'}
                    </button>
                  )}
                </div>
              )}
              {onInlineCommand && !!v.traveler_ids.length && !mockCard && (
                <details className="optional-block">
                  <OptionalSummary title="Travel docs" />
                <BookingTicketing
                  cache={ticketingCache.current}
                  people={v.traveler_ids
                    .map((id: string) => rows('parties').find((p: R) => p.id === id))
                    .filter(Boolean)}
                  date={
                    v.product === 'Flight' && v.trip_type === 'Multi-City'
                      ? (v.segments?.[0]?.date ?? '')
                      : (v.travel_start ?? '')
                  }
                  state={state}
                  command={onInlineCommand}
                  onFull={setTravelerDetailsId}
                  onDirty={(id, dirty) => {
                    if (dirty) ticketingDirty.current.add(id);
                    else ticketingDirty.current.delete(id);
                  }}
                />
                </details>
              )}
            </section>
            <section className="booking-section full form-grid" id="booking-travel">
              {!pageMode ? (
              <h3 className="form-section-title">
                <span>2</span> Travel<small>What was booked and when</small>
              </h3>
              ) : null}
              {!mockCard && v.product === 'Flight' ? (
                <div className="travel-basics full">
                  {select('product', 'Product', products, changeProduct, v.product ?? '', true)}
                  {entity(
                    'provider_id',
                    'Travel provider (airline)',
                    'parties',
                    'party',
                    { kind: 'company', roles: [providerRole(v.product)] },
                  )}
                  {select('trip_type', 'Trip Type', ['One Way', 'Round Trip', 'Multi-City'])}
                </div>
              ) : null}
              {!mockCard && v.product !== 'Flight' ? (
                <>
                  {select('product', 'Product', products, changeProduct, v.product ?? '', true)}
                  {v.product !== 'Other'
                    ? entity(
                        'provider_id',
                        v.product === 'Hotel'
                          ? 'Travel provider (property)'
                          : 'Travel provider (rental)',
                        'parties',
                        'party',
                        { kind: 'company', roles: [providerRole(v.product)] },
                      )
                    : null}
                </>
              ) : null}
              {!mockCard &&
              v.product !== 'Other' &&
              !(v.product === 'Flight' && v.trip_type === 'Multi-City') ? (
                <Field label="Route or stay" full>
                  <input
                    aria-label="Route or stay"
                    value={
                      v.product === 'Flight'
                        ? v.route || ''
                        : v.product === 'Hotel'
                          ? v.location || v.reservation_summary || ''
                          : v.reservation_summary || v.route || ''
                    }
                    onChange={(e) => {
                      const value = e.target.value;
                      if (v.product === 'Flight') change('route', value);
                      else if (v.product === 'Hotel') {
                        change('location', value);
                        if (!v.summary_override) change('reservation_summary', value);
                      } else change('reservation_summary', value);
                    }}
                    placeholder={
                      v.product === 'Flight'
                        ? 'e.g. TLV to JNB RT'
                        : v.product === 'Hotel'
                          ? 'Property or city'
                          : 'Pick-up / drop-off'
                    }
                  />
                </Field>
              ) : null}
              {mockCard ? (
                <>
                  <div className="booking-mock-money-row">
                    {can('edit_payments') && entryPaymentLines.length ? (
                      <ul className="booking-entry-payment-lines" aria-label="Payment lines">
                        {entryPaymentLines.map((line) => (
                          <li key={line.id}>
                            <span>{line.paid_on || 'Today'}</span>
                            <span>{dollars(line.amount_cents)}</span>
                            <span>{line.method}</span>
                            <span>{line.reference || '—'}</span>
                            {line.payment_id ? (
                              <span />
                            ) : (
                              <button
                                type="button"
                                className="booking-pay-remove"
                                aria-label={`Remove payment ${dollars(line.amount_cents)} ${line.method}`}
                                onClick={() => removeDraftPayment(line.id)}
                              >
                                ×
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {can('edit_customer_charges') ? (
                      <Field label="Sale price $">
                        <input
                          aria-label="Sale price (USD)"
                          type="number"
                          step="0.01"
                          min="0"
                          value={v.sale ?? ''}
                          onChange={(e) =>
                            setV((old) => ({
                              ...old,
                              sale: e.target.value,
                              sale_touched: true,
                              pricing_method: 'Manual Customer Price',
                              price_override: true,
                            }))
                          }
                        />
                      </Field>
                    ) : null}
                    {can('manage_funding') ? (
                      <Field label="Cost $">
                        <input
                          aria-label="Cost (USD)"
                          type="number"
                          step="0.01"
                          min="0"
                          value={components[0]?.cost ?? ''}
                          onChange={(e) => {
                            const cost = e.target.value;
                            setComponents((old) => {
                              if (!old.length) {
                                return [
                                  {
                                    type: 'Padova payment',
                                    unit: 'money',
                                    date: v.booked_on,
                                    payment_status: 'Unpaid',
                                    cost,
                                    // Simple Cost is cash cost (tests). A blank method was
                                    // rejected as “saved card/account”, which this row does not ask.
                                    ...(String(cost || '').trim() ? { method: 'Cash' } : {}),
                                    entry_placeholder: !String(cost || '').trim(),
                                  },
                                ];
                              }
                              return old.map((row, idx) =>
                                idx === 0
                                  ? {
                                      ...row,
                                      cost,
                                      ...((row.type === 'Padova payment' || !row.type) &&
                                      !String(row.method || '').trim() &&
                                      !String(row.account_id || '').trim() &&
                                      String(cost || '').trim()
                                        ? { method: 'Cash' }
                                        : {}),
                                      entry_placeholder:
                                        !String(cost || '').trim() &&
                                        !row.seller_id &&
                                        !row.asset_id,
                                    }
                                  : row,
                              );
                            });
                          }}
                        />
                      </Field>
                    ) : null}
                    {can('edit_payments') ? (
                      <Field
                        label={isRevise ? 'Paid $' : 'Paid now $'}
                        error={paymentDraftError || undefined}
                        hint={
                          !paymentDraftError && paidExceedsSale
                            ? paidExceedsMessage
                            : undefined
                        }
                      >
                        <input
                          id="booking-next-payment-amount"
                          aria-label={isRevise ? 'Paid (USD)' : 'Paid now (USD)'}
                          type="number"
                          step="0.01"
                          min="0"
                          value={v.received ?? ''}
                          onChange={(e) => {
                            setPaymentDraftError('');
                            change('received', e.target.value);
                          }}
                          onKeyDown={(e) => {
                            if (e.key !== 'Enter') return;
                            e.preventDefault();
                            commitDraftPayment();
                          }}
                        />
                      </Field>
                    ) : null}
                    {can('edit_payments') ? (
                      <>
                        {/* Mock HTML: native How paid select — faster than SearchableSelect. */}
                        <Field
                          label="How paid"
                          error={
                            howPaidMissing
                              ? 'Choose How paid for Paid now, or clear Paid now.'
                              : ''
                          }
                        >
                          <select
                            aria-label="How paid"
                            value={v.receipt_method || 'Zelle'}
                            onChange={(e) => change('receipt_method', e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key !== 'Enter') return;
                              e.preventDefault();
                              commitDraftPayment();
                            }}
                          >
                            {mergePaymentMethodOptions([
                              ...(state.payments ?? []).map((p: R) => p.method),
                            ]).map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </Field>
                        {v.receipt_method === PAYMENT_METHOD_OTHER ||
                        v.receipt_method === 'Other' ? (
                          <Field label="New method" required>
                            <input
                              aria-label="New How paid method"
                              value={v.receipt_method_custom ?? ''}
                              onChange={(e) => change('receipt_method_custom', e.target.value)}
                              placeholder="e.g. Venmo"
                            />
                          </Field>
                        ) : null}
                        <Field label="Reference">
                          <input
                            aria-label="Reference"
                            value={v.receipt_reference ?? ''}
                            onChange={(e) => change('receipt_reference', e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key !== 'Enter') return;
                              e.preventDefault();
                              commitDraftPayment();
                            }}
                          />
                        </Field>
                        {/* Prompt 23 / SAMPLE #3: + Add payment sits on the composer row — never an orphan under Paid by. */}
                        <button
                          type="button"
                          className="btn primary booking-pay-add booking-mock-pay-add"
                          title="Enter or + Add payment adds a line; × removes"
                          onClick={() => commitDraftPayment()}
                        >
                          + Add payment
                          <kbd className="booking-pay-enter-kbd">Enter</kbd>
                        </button>
                        {/* G4: Paid by always on New booking payment capture (wide enough for phone). */}
                        <div
                          className="booking-mock-payer"
                          title="Defaults to the customer — change only if someone else paid"
                        >
                          {entity(
                            'receipt_party_id',
                            'Paid by',
                            'parties',
                            'party',
                            { roles: ['customer'] },
                            (id) => change('receipt_party_id', id || v.customer_id),
                            v.receipt_party_id || v.customer_id,
                            (p) => {
                              const roles = Array.isArray(p.roles) ? p.roles : [];
                              return (
                                p.id === v.customer_id ||
                                eligibleParty(p, 'customer') ||
                                roles.includes('payer')
                              );
                            },
                          )}
                        </div>
                        {isCardPaymentMethod(v.receipt_method) && Number(v.received) > 0 ? (
                          <div className="booking-mock-card-fees">
                            {text('receipt_customer_card_fee', 'Customer card fee $', 'number')}
                            {text('receipt_padova_card_cost', 'Padova card cost $', 'number')}
                          </div>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                  <div
                    className={
                      dateLabels.end
                        ? 'booking-mock-dates-row has-return booking-mock-dates-row-roles'
                        : 'booking-mock-dates-row booking-mock-dates-row-roles'
                    }
                  >
                    <div className="booking-mock-through">
                      <Field label="Booked through">
                        <SearchableSelect
                          id="entry-source_method_id"
                          label="Booked through"
                          hideCount
                          value={bookedThroughControlValue({
                            source_method_id: v.source_method_id,
                            how_booked: howBooked,
                          })}
                          options={bookedThroughBuilt.options}
                          moreHint={
                            bookedThroughBuilt.websiteCount > 8
                              ? `+ ${bookedThroughBuilt.websiteCount - 8} more – type to search`
                              : undefined
                          }
                          onChange={applyBookedThrough}
                          onAdd={
                            onInlineCommand
                              ? (name) =>
                                  setInline({
                                    kind: 'booking_source_method',
                                    source: 'bookingSourceMethods',
                                    defaults: {
                                      name,
                                      products: [v.product],
                                    },
                                    set: (id: string) => applyBookedThrough(id),
                                  })
                              : undefined
                          }
                          addLabel={(name) =>
                            name
                              ? `Add “${name}” as a new booking method`
                              : 'Add new booking method'
                          }
                        />
                      </Field>
                    </div>
                    {v.product !== 'Other' ? (
                      <div className="booking-mock-supplier">
                        {entity(
                          'provider_id',
                          v.product === 'Flight'
                            ? 'Travel supplier'
                            : v.product === 'Hotel'
                              ? 'Travel supplier (property)'
                              : 'Travel supplier (rental)',
                          'parties',
                          'party',
                          { kind: 'company', roles: [providerRole(v.product)] },
                        )}
                      </div>
                    ) : null}
                    <div className="booking-mock-date">
                      {text('booked_on', 'Date booked', 'date')}
                    </div>
                    {v.product === 'Flight' && v.trip_type === 'Multi-City' ? null : (
                    <div className="booking-mock-date">
                      {text(
                        'travel_start',
                        dateLabels.start,
                        'date',
                        true,
                        false,
                        travelStartInlineError,
                      )}
                    </div>
                    )}
                    {dateLabels.end ? (
                      <div className="booking-mock-date">
                        {text(
                          'travel_end',
                          dateLabels.end,
                          'date',
                          true,
                          false,
                          travelEndInlineError,
                          v.travel_start || undefined,
                        )}
                      </div>
                    ) : null}
                  </div>
                  <div
                    className={
                      v.product === 'Other'
                        ? 'booking-mock-confirm-row booking-mock-confirm-other'
                        : 'booking-mock-confirm-row'
                    }
                  >
                    {/* G8: Other keeps one confirmation concept — skip “where booked” duplicate. */}
                    {v.product === 'Other' ? null : cap1Channel ? (
                      <Field label="Cap1 confirmation">
                        <input
                          aria-label="Cap1 confirmation"
                          value={v.booking_source_confirmation ?? ''}
                          onChange={(e) =>
                            change('booking_source_confirmation', e.target.value)
                          }
                          placeholder="e.g. H-ABC123"
                        />
                      </Field>
                    ) : (
                      text(
                        'booking_source_confirmation',
                        sheetSourceConfirmationLabel({
                          howBooked,
                          methodName: method?.name,
                        }),
                      )
                    )}
                    <Field label={bookingTypeConfirmationLabel(v.product || 'Flight')}>
                      <input
                        aria-label={bookingTypeConfirmationLabel(v.product || 'Flight')}
                        value={v.primary_reference ?? ''}
                        onChange={(e) => change('primary_reference', e.target.value)}
                        placeholder={
                          v.product === 'Flight' ? 'e.g. ABC123' : 'Confirmation'
                        }
                      />
                    </Field>
                    <div className="booking-mock-notes form-field">
                      <label>Notes</label>
                      <input
                        aria-label="Notes"
                        value={v.notes ?? ''}
                        onChange={(e) => change('notes', e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="booking-mock-sheet-extras booking-mock-online-only">
                    <Field label="Online price (reference only)">
                      <input
                        aria-label="Online price (reference only)"
                        type="number"
                        step="0.01"
                        min="0"
                        value={v.comparable_price ?? v.online_price_text ?? ''}
                        onChange={(e) => {
                          const next = applyOnlinePriceReference(v, e.target.value);
                          setV((old) => ({ ...old, ...next }));
                        }}
                      />
                    </Field>
                  </div>
                  {/* Amex Booked-through syncs How booked → Cash / GDS, but profit family stays Amex — never show Sruly chips there. */}
                  {profitFamily === 'cash_gds' && !isRevise ? (
                    <div
                      className="booking-profit-sruly"
                      aria-label="Sruly / GDS commissionable"
                    >
                      <p className="booking-profit-sruly-heading">Flights through Sruly</p>
                      <p className="field-hint" style={{ margin: 0 }}>
                        Fare commissionable?
                      </p>
                      <div
                        className="fee-note-chips"
                        role="group"
                        aria-label="Sruly fare commissionable"
                      >
                        {GDS_COMMISSIONABLE_OPTIONS.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            className={`btn small${v.gds_commissionable === opt ? ' primary' : ''}`}
                            aria-pressed={v.gds_commissionable === opt}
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
                        <div
                          className="fee-note-chips"
                          role="group"
                          aria-label="Who created the PNR"
                        >
                          {(
                            [
                              { id: 'sruly', label: 'Sruly (50%)' },
                              { id: 'us', label: 'We did (60%)' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={`btn small${v.pnr_created_by === opt.id ? ' primary' : ''}`}
                              aria-pressed={v.pnr_created_by === opt.id}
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
                      ) : null}
                      {v.gds_commissionable === 'No' ? (
                        <div
                          className="fee-note-chips"
                          role="group"
                          aria-label="Sruly voucher used"
                        >
                          <span className="field-hint">$50 PNR applies. Voucher used? (+$30)</span>
                          {(['Yes', 'No'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              className={`btn small${v.sruly_voucher_used === opt ? ' primary' : ''}`}
                              aria-pressed={v.sruly_voucher_used === opt}
                              onClick={() => change('sruly_voucher_used', opt)}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  {profitDriverFields.length ? (
                    <div
                      className="booking-profit-drivers"
                      aria-label="Profit drivers for how booked"
                    >
                      {profitDriverFields.map((field) => {
                        const formKey =
                          field.key === 'credits_rewards_earned'
                            ? 'profit_credits_rewards_earned'
                            : field.key === 'price_match_credit'
                              ? 'profit_price_match_credit'
                              : field.key === 'amex_points_credits_earned'
                                ? 'profit_amex_points_credits_earned'
                                : field.key === 'points_used'
                                  ? 'profit_points_used'
                                  : field.key === 'cost_per_point_cents'
                                    ? 'profit_cost_per_point'
                                    : field.key === 'taxes_cash'
                                      ? 'profit_taxes_cash'
                                      : field.key === 'hotel_commission_amount'
                                        ? 'profit_hotel_commission_amount'
                                        : field.key === 'hotel_commission_percent'
                                          ? 'profit_hotel_commission_percent'
                                          : field.key === 'airline_gds_commission'
                                            ? 'profit_airline_gds_commission'
                                            : field.key === 'gross_commission'
                                              ? 'profit_gross_commission'
                                              : field.key === 'our_commission_share_bps'
                                                ? 'profit_our_commission_share'
                                                : field.key === 'cap1_face_credit'
                                                  ? 'profit_cap1_face_credit'
                                                  : field.key === 'voucher_cost_on_cap1'
                                                    ? 'profit_voucher_cost_on_cap1'
                                                    : field.key === 'marriott_extra_10'
                                                      ? 'profit_marriott_extra_10'
                                                      : field.key === 'program_credits'
                                                        ? 'profit_program_credits'
                                                        : field.key === 'referrer_payout'
                                                          ? 'profit_referrer_payout'
                                                          : field.key === 'fees_charged'
                                                            ? 'additional_charge'
                                                            : field.key === 'extras'
                                                              ? 'profit_extras'
                                                              : `profit_${field.key}`;
                        const syncHotelCommission =
                          formKey === 'profit_hotel_commission_amount'
                            ? (raw: string) => {
                                change('profit_hotel_commission_amount', raw);
                              }
                            : formKey === 'profit_gross_commission'
                              ? (raw: string) => {
                                  change('profit_gross_commission', raw);
                                  change('commission_gross', raw);
                                }
                              : null;
                        const shareDefault =
                          formKey === 'profit_our_commission_share' &&
                          !String(v.profit_our_commission_share || '').trim()
                            ? defaultOurCommissionSharePercent(
                                parsePnrCreatedBy(v.pnr_created_by),
                              )
                            : '';
                        return (
                          <Field
                            key={field.key}
                            label={`${field.label}${field.required ? '' : ''}`}
                          >
                            <input
                              aria-label={field.label}
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder={field.hint || (field.required ? 'Required' : 'Optional')}
                              value={String(v[formKey] ?? shareDefault ?? '')}
                              onChange={(e) => {
                                if (syncHotelCommission) syncHotelCommission(e.target.value);
                                else change(formKey, e.target.value);
                                if (formKey === 'profit_points_used' || formKey === 'profit_cost_per_point') {
                                  const pts =
                                    formKey === 'profit_points_used'
                                      ? e.target.value
                                      : String(v.profit_points_used || '');
                                  const cpp =
                                    formKey === 'profit_cost_per_point'
                                      ? e.target.value
                                      : String(v.profit_cost_per_point || '');
                                  setComponents((old) => {
                                    const row = old[0] || {
                                      type: 'Owned value',
                                      unit: 'points',
                                      date: v.booked_on,
                                      payment_status: 'Paid',
                                    };
                                    return [
                                      {
                                        ...row,
                                        type: row.type || 'Owned value',
                                        unit: 'points',
                                        quantity: pts,
                                        quoted_rate: cpp,
                                        rate_unit: 'cents per point',
                                        entry_placeholder: !String(pts || '').trim(),
                                      },
                                      ...old.slice(1),
                                    ];
                                  });
                                }
                              }}
                            />
                          </Field>
                        );
                      })}
                    </div>
                  ) : null}
                  {/* Expand lives only in the header Simple/Expand segs (depth sync). */}
                </>
              ) : null}
              {v.product === 'Flight' && v.trip_type !== 'Multi-City' && !mockCard && (
                <div
                  className={
                    fromToPairMissing ? 'flight-route full is-invalid' : 'flight-route full'
                  }
                >
                  <AirportInput
                    id="entry-origin"
                    label="From"
                    value={flightEndpoints(v).origin}
                    onChange={(value) => setV((old) => flightEndpointChange(old, 'origin', value))}
                  />
                  <button
                    type="button"
                    className="btn route-swap"
                    aria-label="Swap From and To"
                    onClick={() =>
                      setV((old) => {
                        const { origin, destination } = flightEndpoints(old);
                        return {
                          ...old,
                          origin: destination,
                          destination: origin,
                          route: destination || origin ? [destination, origin].join('-') : '',
                        };
                      })
                    }
                  >
                    ⇄
                  </button>
                  <AirportInput
                    id="entry-destination"
                    label="To"
                    value={flightEndpoints(v).destination}
                    onChange={(value) =>
                      setV((old) => flightEndpointChange(old, 'destination', value))
                    }
                  />
                  {fromToPairMissing ? (
                    <small className="field-hint-error full" role="alert">
                      {fromToPairMessage}
                    </small>
                  ) : null}
                </div>
              )}
              {!mockCard &&
                v.product === 'Flight' &&
                v.trip_type !== 'Multi-City' &&
                flightEndpoints(v).origin &&
                flightEndpoints(v).origin.trim().toUpperCase() ===
                  flightEndpoints(v).destination.trim().toUpperCase() && (
                  <p className="note full" role="alert">
                    From and To are the same airport. For a round trip use Trip Type Round Trip and
                    set To to the destination city (example TLV–BCN), not TLV–TLV.
                  </p>
                )}
              {!mockCard && v.product === 'Flight' && v.trip_type === 'Multi-City' && (
                <div className="full segment-editor">
                  {(v.segments ?? [{}, {}]).map((s: R, i: number) => {
                    const previousDate = (v.segments ?? [])
                      .slice(0, i)
                      .map((row: R) => String(row.date || '').trim())
                      .filter(Boolean)
                      .at(-1);
                    const patch = (key: string, value: string) =>
                              change(
                                'segments',
                                key === 'date'
                                  ? alignSegmentDates(v.segments ?? [{}, {}], i, value)
                                  : (v.segments ?? [{}, {}]).map((r: R, j: number) =>
                                      i === j ? { ...r, [key]: value } : r,
                                    ),
                      );
                    return (
                      <div className="segment-card" key={i}>
                        <div className="segment-card-head">
                          <strong>Segment {i + 1}</strong>
                      <button
                        type="button"
                            className="btn small segment-remove"
                        disabled={(v.segments?.length ?? 2) <= 1}
                            aria-label={`Remove segment ${i + 1}`}
                        onClick={() =>
                          change(
                            'segments',
                            (v.segments ?? [{}, {}]).filter((_: R, j: number) => i !== j),
                          )
                        }
                      >
                            ×
                      </button>
                    </div>
                        <div className="segment-row">
                          <AirportInput
                            id={`segment-${i}-origin`}
                            label="From"
                            value={s.origin ?? ''}
                            onChange={(value) => patch('origin', value)}
                          />
                          <AirportInput
                            id={`segment-${i}-destination`}
                            label="To"
                            value={s.destination ?? ''}
                            onChange={(value) => patch('destination', value)}
                          />
                          <div className="form-field">
                            <label htmlFor={`segment-${i}-date`}>Date</label>
                            <input
                              id={`segment-${i}-date`}
                              type="date"
                              aria-label={`Segment ${i + 1} date`}
                              min={previousDate || undefined}
                              title={
                                previousDate
                                  ? `Segment ${i + 1} cannot be before the previous segment`
                                  : undefined
                              }
                              value={s.date ?? ''}
                              onChange={(e) => patch('date', e.target.value)}
                            />
                          </div>
                          <div className="form-field">
                            <label htmlFor={`segment-${i}-flight`}>Flight #</label>
                            <input
                              id={`segment-${i}-flight`}
                              type="text"
                              aria-label={`Segment ${i + 1} flight number`}
                              placeholder="Optional"
                              value={s.flight_number ?? ''}
                              onChange={(e) => patch('flight_number', e.target.value)}
                            />
                          </div>
                        </div>
                        {s.origin &&
                          s.origin.trim().toUpperCase() ===
                            s.destination?.trim().toUpperCase() && (
                            <small className="segment-warn" role="alert">
                              From and To are the same airport.
                            </small>
                          )}
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => change('segments', [...(v.segments ?? [{}, {}]), {}])}
                  >
                    + Add segment
                  </button>
                </div>
              )}
              {v.product === 'Hotel' && !mockCard && (
                <>
                  <details
                    className="hotel-directory-lookup full"
                    open={hotelTipsOpen}
                    onToggle={(e) =>
                      setHotelTipsOpen((e.currentTarget as HTMLDetailsElement).open)
                    }
                  >
                    <summary>
                      <span className="hotel-directory-lookup-title">
                        <strong>Corp / IATA tips</strong>
                        <small>Optional · uses Property and City above · never posts money</small>
                      </span>
                    </summary>
                    <div className="hotel-directory-lookup-body">
                      <div className="hotel-directory-lookup-row">
                        <label className="hotel-directory-lookup-field">
                          <span>Search override</span>
                          <input
                            type="text"
                            value={hotelDirectoryQuery}
                            onChange={(e) => setHotelDirectoryQuery(e.target.value)}
                            placeholder="Corp code, IATA, or other name (if different from Property)"
                            disabled={busy}
                            aria-label="Hotel directory search override"
                          />
                        </label>
                        <button
                          type="button"
                          className="btn primary small hotel-directory-lookup-go"
                          disabled={
                            busy ||
                            !(
                              String(v.location || '').trim() ||
                              hotelDirectoryQuery.trim() ||
                              String(selectedProvider?.name || '').trim() ||
                              String(v.intake_provider_label || '').trim()
                            )
                          }
                          onClick={() => {
                            void (async () => {
                              setHotelDirectoryNote('');
                              setHotelDirectoryHits([]);
                              setHotelTipsOpen(true);
                              try {
                                const location = String(v.location || '').trim();
                                const q =
                                  hotelDirectoryQuery.trim() ||
                                  String(selectedProvider?.name || '').trim() ||
                                  String(v.intake_provider_label || '').trim();
                                const params = new URLSearchParams();
                                if (location) params.set('location', location);
                                if (q) params.set('q', q);
                                if (location && q) params.set('match', 'any');
                                if (!location && !q) {
                                  setHotelDirectoryNote(
                                    'Pick Travel provider (property) or enter City first, then look up tips.',
                                  );
                                  return;
                                }
                                const response = await fetch(`/api/hotel-directory?${params}`);
                                const data = await response.json();
                                if (!response.ok)
                                  throw new Error(data.error || 'Hotel directory lookup failed');
                                if (!data.enabled) {
                                  setHotelDirectoryNote(
                                    data.note ||
                                      'Hotel directory is not installed in this database yet.',
                                  );
                                  return;
                                }
                                setHotelDirectoryHits(data.hotels ?? []);
                                if (!(data.hotels ?? []).length) {
                                  if (!data.total_active) {
                                    setHotelDirectoryNote(
                                      'Catalog empty, add hotels under Partnerships → Hotels.',
                                    );
                                  } else {
                                    setHotelDirectoryNote(
                                      location && q
                                        ? 'No match for that city or name. Try hotel name alone, or add under Partnerships → Hotels.'
                                        : location
                                          ? 'No hotels for that city in the directory.'
                                          : 'No match for that corp / IATA / name.',
                                    );
                                  }
                                }
                              } catch (err) {
                                setHotelDirectoryNote(
                                  err instanceof Error
                                    ? err.message
                                    : 'Hotel directory lookup failed',
                                );
                              }
                            })();
                          }}
                        >
                          Look up tips
                        </button>
                      </div>
                      {hotelDirectoryNote ? (
                        <p className="hotel-directory-lookup-status" role="status">
                          {hotelDirectoryNote}
                        </p>
                      ) : null}
                      {hotelDirectoryHits.length > 0 ? (
                        <div className="hotel-directory-hits">
                          {hotelDirectoryHits.slice(0, 8).map((h) => (
                            <button
                              type="button"
                              className="hotel-directory-hit"
                              key={h.id}
                              onClick={() => {
                                void (async () => {
                                  const tip = `Hotel directory: ${h.hotel_name}, best book: ${
                                    h.best_book_method || 'n/a'
                                  }${h.corporate_code ? `; corp ${h.corporate_code}` : ''}${
                                    h.iata_code ? `; IATA ${h.iata_code}` : ''
                                  }${
                                    h.hotel_commission
                                      ? `; hotel commission ${h.hotel_commission}`
                                      : ''
                                  }${h.discounts ? `; discounts ${h.discounts}` : ''}`;
                                  setV((old) => ({
                                    ...old,
                                    location: h.location || old.location,
                                    summary_override: true,
                                    reservation_summary:
                                      h.hotel_name || old.reservation_summary || '',
                                    intake_provider_label:
                                      h.hotel_name || old.intake_provider_label,
                                    ...(h.party_id ? { provider_id: h.party_id } : {}),
                                  }));
                                  if (h.party_id) {
                                    setExtra((old) => ({
                                      ...old,
                                      parties: [
                                        ...(old.parties ?? []).filter(
                                          (p: R) => p.id !== h.party_id,
                                        ),
                                        {
                                          id: h.party_id,
                                          name: h.party_name || h.hotel_name,
                                          roles: ['property'],
                                        },
                                      ],
                                    }));
                                  } else if (h.hotel_name) {
                                    try {
                                      const response = await fetch(
                                        `/api/directory?role=property&q=${encodeURIComponent(h.hotel_name)}`,
                                      );
                                      const data = await response.json().catch(() => ({}));
                                      const results = (data.results ?? []).filter((row: R) =>
                                        eligibleParty(row, 'property'),
                                      );
                                      const found = exactEligibleMatch(
                                        results,
                                        String(h.hotel_name),
                                        'property',
                                      );
                                      if (found) {
                                        setExtra((old) => ({
                                          ...old,
                                          parties: [
                                            ...(old.parties ?? []).filter(
                                              (p: R) => p.id !== found.id,
                                            ),
                                            found,
                                          ],
                                        }));
                                        change('provider_id', found.id);
                                      }
                                    } catch {
                                      /* tip still applied; staff can pick property */
                                    }
                                  }
                                  setPasteIssues((old) => [
                                    ...old.filter((x) => !x.startsWith('Hotel directory:')),
                                    tip,
                                  ]);
                                  setHotelDirectoryHits([]);
                                  setHotelDirectoryNote(
                                    `Tip applied for ${h.hotel_name}. Review property before Save.`,
                                  );
                                })();
                              }}
                            >
                              <strong>{h.hotel_name}</strong>
                              <span>
                                {[
                                  h.location,
                                  h.corporate_code ? `corp ${h.corporate_code}` : '',
                                  h.iata_code ? `IATA ${h.iata_code}` : '',
                                  h.best_book_method ? `book ${h.best_book_method}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </details>
                </>
              )}
              {v.product === 'Car' && !mockCard && (
                <>
                  {text('pickup_location', 'Pick-up location')}
                  {text('dropoff_location', 'Drop-off location')}
                </>
              )}
              {/* Feedback #11: What is it? lives only in the mock people row — no second Other field. */}
              {!mockCard && !(v.product === 'Flight' && v.trip_type === 'Multi-City') && (
                <div
                  className={
                    travelStartMissing
                      ? 'booking-field-wrap is-invalid'
                      : 'booking-field-wrap'
                  }
                >
                  {text(
                  'travel_start',
                  dateLabels.start,
                  'date',
                    true,
                  )}
                  {travelStartMissing ? (
                    <small className="field-hint-error" role="alert">
                      Enter the travel date, or use Save Draft.
                    </small>
                  ) : null}
                </div>
              )}
              {!mockCard && (v.product !== 'Flight' || v.trip_type === 'Round Trip') && (
                <div
                  className={
                    travelEndMissing ? 'booking-field-wrap is-invalid' : 'booking-field-wrap'
                  }
                >
                  {text(
                  'travel_end',
                  dateLabels.end || 'End',
                  'date',
                    true,
                  )}
                  {travelEndMissing ? (
                    <small className="field-hint-error" role="alert">
                      {bookingTravelEndMissingMessage(v)}
                    </small>
                  ) : null}
                </div>
              )}
              {!mockCard && dateOrderIssue && (
                <p className="form-error full date-order-error" role="alert">
                  {dateOrderIssue}
                </p>
                )}
              {!mockCard && v.product === 'Flight' && v.trip_type === 'One Way' && (
                <Field label="Return">
                  <input
                    disabled
                    placeholder="Not needed for one way"
                    aria-label="Return not needed for one way"
                  />
                </Field>
              )}
              {mockCard ? null : (
                <>
                  {v.product === 'Flight' ? (
                    <PnrInput
                      label={bookingTypeConfirmationLabel('Flight')}
                      value={v.primary_reference ?? ''}
                      onChange={(value) => change('primary_reference', value)}
                    />
                  ) : (
                    text('primary_reference', bookingTypeConfirmationLabel(v.product))
                  )}
                  {text('booked_on', 'Date booked', 'date')}
                </>
              )}
              {!mockCard && !simpleMode ? (
              <details className="full" open={bookingTravelMoreShouldOpen(v)}>
                <OptionalSummary
                  title="More Travel Details"
                  hint={
                    v.product === 'Flight'
                      ? 'Cabin, flight numbers, tickets, other airlines’ PNRs — rare'
                      : v.product === 'Hotel'
                        ? 'Room type — rare'
                        : v.product === 'Car'
                          ? 'Pickup/drop-off times — rare'
                          : 'Rare travel extras'
                  }
                  filled={
                    [
                      v.cabin,
                      v.flight_numbers,
                      v.ticket_numbers,
                      v.additional_airlines,
                      v.room_type,
                      v.pickup_time,
                      v.dropoff_time,
                    ].filter(Boolean).length
                  }
                />
                <div className="form-grid">
                  {v.product === 'Flight' && (
                    <>
                      <Field label="Cabin (optional)">
                        <SearchableSelect
                          id="entry-cabin"
                          label="Cabin"
                          value={v.cabin ?? ''}
                          hideCount
                          placeholder="Select cabin…"
                          options={[
                            ...['Economy', 'Premium economy', 'Business', 'First'].map((s) => ({
                              value: s,
                              label: s,
                            })),
                            ...(v.cabin &&
                            !['Economy', 'Premium economy', 'Business', 'First'].includes(v.cabin)
                              ? [{ value: v.cabin, label: v.cabin }]
                              : []),
                          ]}
                          onChange={(value) => change('cabin', value)}
                          onAdd={(query) => {
                            const name = query.trim();
                            if (name) change('cabin', name);
                          }}
                          addLabel={(q) => (q ? `Add “${q}”` : 'Add cabin')}
                          emptyLabel="Type a cabin name to add"
                        />
                      </Field>
                      <details className="full">
                        <summary>PNRs for different airlines</summary>
                        {(v.provider_references ?? []).map((r: R, i: number) => (
                          <div className="form-grid" key={i}>
                            <Field label={`PNR ${i + 1}`}>
                              <input
                                aria-label={`Provider PNR ${i + 1}`}
                                value={r.value}
                                onChange={(e) =>
                                  change(
                                    'provider_references',
                                    v.provider_references.map((x: R, j: number) =>
                                      i === j ? { ...x, value: e.target.value } : x,
                                    ),
                                  )
                                }
                              />
                            </Field>
                            <Field label="Airline for this PNR (optional)">
                              <select
                                aria-label={`PNR airline ${i + 1}`}
                                value={r.provider_id ?? ''}
                                onChange={(e) =>
                                  change(
                                    'provider_references',
                                    v.provider_references.map((x: R, j: number) =>
                                      i === j ? { ...x, provider_id: e.target.value } : x,
                                    ),
                                  )
                                }
                              >
                                <option value="">Unspecified</option>
                                {rows('parties')
                                  .filter((p) => eligibleParty(p, 'airline'))
                                  .map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name}
                                    </option>
                                  ))}
                              </select>
                            </Field>
                          </div>
                        ))}
                        <button
                          type="button"
                          className="btn small"
                          onClick={() =>
                            change('provider_references', [
                              ...(v.provider_references ?? []),
                              { value: '', provider_id: '' },
                            ])
                          }
                        >
                          Add another airline PNR
                        </button>
                      </details>
                      {v.trip_type !== 'Multi-City' && text('flight_numbers', 'Flight numbers')}
                      {text('ticket_numbers', 'Ticket numbers')}
                      {text('additional_airlines', 'Additional airlines')}
                      {select('ticketing_status', 'Ticketing status', [
                        'Not Ticketed / Unknown',
                        'Ticketed',
                        'Voided',
                        'Refunded',
                      ])}
                    </>
                  )}
                  {v.product === 'Hotel' && text('room_type', 'Room type')}
                  {v.product === 'Car' && (
                    <>
                      {text('pickup_time', 'Pickup time (optional)', 'time')}
                      {text('dropoff_time', 'Drop-off time (optional)', 'time')}
                    </>
                  )}
                </div>
              </details>
              ) : null}
            </section>
            {/* Page Expand owns How booked on Costs tab — do not duplicate the essay panel. */}
            {bookingEntrySectionVisible(entryDepth, 'how') && !pageExpand ? (
            <section className="booking-section full form-grid" id="booking-how">
              {!pageMode ? (
              <h3 className="form-section-title">
                <span>3</span> How booked
                <small>
                  {isRevise
                    ? 'Saved on this booking — change on Costs'
                    : 'Pick this first — it decides which cost fields matter'}
                </small>
              </h3>
              ) : (
                <p className="full field-hint booking-how-page-hint">
                  {isRevise
                    ? 'How booked is saved on this booking — change on Costs.'
                    : 'How booked decides which cost fields matter.'}
                </p>
              )}
              {isRevise ? (
                <p className="full field-hint" id="booking-how-readonly">
                  {howBooked ? (
                    <>
                      Selected: <strong>{howBooked}</strong> — {howBookedHint(howBooked)}. Edit does
                      not rewrite How booked or cost lines (use Costs / Money Back).
                    </>
                  ) : (
                    <>How booked is Incomplete. Set it on the Costs tab after Save.</>
                  )}
                </p>
              ) : (
              <>
              <div
                className="how-booked-presets full"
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
                    onClick={() => applyHowBookedPreset(preset)}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <p className="full field-hint">
                {howBooked ? (
                  <>
                    Selected: <strong>{howBooked}</strong> — {howBookedHint(howBooked)}
                  </>
                ) : (
                  howBookedHint('')
                )}
              </p>
              </>
              )}
              {!isRevise && profitFamily === 'cash_gds' ? (
                <div className="full field-hint booking-profit-sruly">
                  <p className="booking-profit-sruly-heading">Flights through Sruly</p>
                  <p>Fare commissionable?</p>
                  <div
                    className="fee-note-chips"
                    role="group"
                    aria-label="Sruly fare commissionable"
                  >
                    {GDS_COMMISSIONABLE_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className={`btn small${v.gds_commissionable === opt ? ' primary' : ''}`}
                        aria-pressed={v.gds_commissionable === opt}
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
                  <p style={{ marginTop: 6 }}>{gdsCommissionableHint(v.gds_commissionable)}</p>
                  {v.gds_commissionable === 'Yes' ? (
                    <div style={{ marginTop: 8 }}>
                      <p>Who created the PNR?</p>
                      <div
                        className="fee-note-chips"
                        role="group"
                        aria-label="Who created the PNR"
                      >
                        {(
                          [
                            { id: 'sruly', label: 'Sruly (our share 50%)' },
                            { id: 'us', label: 'We did (our share 60%)' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            className={`btn small${v.pnr_created_by === opt.id ? ' primary' : ''}`}
                            aria-pressed={v.pnr_created_by === opt.id}
                            onClick={() => {
                              change('pnr_created_by', opt.id);
                              if (!String(v.profit_our_commission_share || '').trim()) {
                                change(
                                  'profit_our_commission_share',
                                  defaultOurCommissionSharePercent(opt.id),
                                );
                              } else {
                                // Refresh default only when share still matches the other default.
                                const cur = String(v.profit_our_commission_share || '').trim();
                                if (cur === '50' || cur === '60') {
                                  change(
                                    'profit_our_commission_share',
                                    defaultOurCommissionSharePercent(opt.id),
                                  );
                                }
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
                    <div style={{ marginTop: 8 }}>
                      <p>
                        $50 PNR fee applies automatically. Voucher used? (+$30)
                      </p>
                      <div
                        className="fee-note-chips"
                        role="group"
                        aria-label="Sruly voucher used"
                      >
                        {(['Yes', 'No'] as const).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            className={`btn small${v.sruly_voucher_used === opt ? ' primary' : ''}`}
                            aria-pressed={v.sruly_voucher_used === opt}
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
              {!isRevise && howVis.showHotelCommissionHints ? (
                <div className="full field-hint">
                  <p>
                    Hotel commission via Sruly: <strong>90% to us</strong>. Expected commission
                    counts in profit in the month booked; confirm when money arrives. Waiting list:
                    Expected commissions.
                  </p>
                  <label className="check-row" style={{ marginTop: 8 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(v.iata_collecting_agency)}
                      onChange={(e) => change('iata_collecting_agency', e.target.checked)}
                    />
                    IATA collecting agency on this booking
                  </label>
                  <div className="form-grid" style={{ marginTop: 8 }}>
                    <label>
                      Gross commission
                      <input
                        aria-label="Gross commission"
                        inputMode="decimal"
                        value={v.commission_gross || ''}
                        placeholder="Unknown"
                        onChange={(e) => change('commission_gross', e.target.value)}
                      />
                    </label>
                    <label>
                      Expected date
                      <input
                        aria-label="Commission expected date"
                        type="date"
                        value={v.commission_expected_on || ''}
                        onChange={(e) => change('commission_expected_on', e.target.value)}
                      />
                    </label>
                    <label>
                      Actual amount
                      <input
                        aria-label="Commission actual amount"
                        inputMode="decimal"
                        value={v.commission_actual || ''}
                        placeholder="Not received"
                        onChange={(e) => change('commission_actual', e.target.value)}
                      />
                    </label>
                    <label>
                      Actual date
                      <input
                        aria-label="Commission actual date"
                        type="date"
                        value={v.commission_actual_on || ''}
                        onChange={(e) => change('commission_actual_on', e.target.value)}
                      />
                    </label>
                  </div>
                  <p style={{ marginTop: 8 }}>
                    {(() => {
                      const terms = hotelCommissionEntryTerms({
                        collectingAgency: Boolean(v.iata_collecting_agency),
                        grossCents: usd(v.commission_gross),
                        splitChanged: Boolean(v.commission_split_open),
                        keepBps:
                          v.commission_split_open && String(v.commission_keep_percent || '').trim()
                            ? Math.round(Number(v.commission_keep_percent) * 100)
                            : null,
                        fixedRetainedCents:
                          v.commission_split_open && String(v.commission_keep_fixed || '').trim()
                            ? usd(v.commission_keep_fixed)
                            : null,
                      });
                      const keep = terms.agency_retained;
                      const gross = terms.amount;
                      return keep == null || gross == null
                        ? 'Agency keep and Padova net stay Unknown until this booking has a gross and a split.'
                        : `Agency keep $${(keep / 100).toFixed(2)} · Padova net $${((gross - keep) / 100).toFixed(2)}`;
                    })()}
                  </p>
                  <button
                    type="button"
                    className="btn small"
                    style={{ marginTop: 8 }}
                    onClick={() => change('commission_split_open', !v.commission_split_open)}
                  >
                    Change this booking&apos;s split
                  </button>
                  {v.commission_split_open ? (
                    <div className="form-grid" style={{ marginTop: 8 }}>
                      <label>
                        Agency keep percent
                        <input
                          aria-label="Agency keep percent"
                          inputMode="decimal"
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
                          value={v.commission_keep_fixed || ''}
                          placeholder="Fixed amount"
                          onChange={(e) => change('commission_keep_fixed', e.target.value)}
                        />
                      </label>
                    </div>
                  ) : null}
                  <p style={{ marginTop: 8 }}>How the hotel is paid</p>
                  <div
                    className="fee-note-chips"
                    role="group"
                    aria-label="How the hotel is paid"
                  >
                    {HOTEL_PAID_BY_OPTIONS.map((path) => (
                      <button
                        key={path}
                        type="button"
                        className={`btn small${v.hotel_paid_by === path ? ' primary' : ''}`}
                        aria-pressed={v.hotel_paid_by === path}
                        onClick={() => applyHotelPaidBy(path)}
                      >
                        {path}
                      </button>
                    ))}
                  </div>
                  <p style={{ marginTop: 6 }}>{hotelPaidByHint(v.hotel_paid_by)}</p>
                </div>
              ) : null}
              {!isRevise && howVis.showFhrHints ? (
                <p className="full field-hint">
                  FHR / program rate: profit is customer price minus Padova cost. No commission line by
                  default.
                </p>
              ) : null}
              {!isRevise && howVis.showCap1Hints && !pageExpand ? (
                <p className="full field-hint">
                  Cap1 account / profile below. Cost card: card amount (Cap1 Travel portal — Padova
                  saved card optional) plus old credit used when applicable. New price-match credits
                  are recorded after Save. PM sheet facts are on Expand · Costs.
                </p>
              ) : null}
              {howVis.showCap1Hints && !pageExpand ? (
                <Cap1PmFieldGroup
                  values={v}
                  change={change}
                  busy={busy}
                  profiles={rows('bookingSourceProfiles')}
                />
              ) : null}
              {/* Page mock card already has Booked through + confirmation — do not duplicate. */}
              {howVis.showBookedThrough && !mockCard ? (
                <div className="full form-grid" id="booking-source">
                  <h4 className="form-subsection-title">Booked through</h4>
                  <Field label="Booked Through">
                    <SearchableSelect
                      id="entry-expand-source_method_id"
                      label="Booked Through"
                      hideCount
                      value={bookedThroughControlValue({
                        source_method_id: v.source_method_id,
                        how_booked: howBooked,
                      })}
                      options={bookedThroughBuilt.options}
                      moreHint={
                        bookedThroughBuilt.websiteCount > 8
                          ? `+ ${bookedThroughBuilt.websiteCount - 8} more – type to search`
                          : undefined
                      }
                      onChange={applyBookedThrough}
                      onAdd={
                        onInlineCommand
                          ? (name) =>
                              setInline({
                                kind: 'booking_source_method',
                                source: 'bookingSourceMethods',
                                defaults: { name, products: [v.product] },
                                set: (id: string) => applyBookedThrough(id),
                              })
                          : undefined
                      }
                      addLabel={(name) =>
                        name
                          ? `Add “${name}” as a new booking method`
                          : 'Add new booking method'
                      }
                    />
                  </Field>
                  {rows('bookingSourceMethods').find((m) => m.id === v.source_method_id)?.award &&
                    entity(
                      'award_program_id',
                      'Loyalty Program',
                      'programs',
                      'program',
                      {
                        category: 'Airline',
                      },
                      undefined,
                      undefined,
                      (r) =>
                        ['Airline', 'Hotel', 'Bank'].includes(r.category) &&
                        !/business platinum/i.test(r.name),
                    )}
                  {text(
                    'booking_source_confirmation',
                    method?.name
                      ? bookedThroughConfirmationLabel(method.name)
                      : sourceConfirmationLabel(),
                  )}
                  {activeProfile && (
                    <p className="full">
                      {sourceContact ? (
                        <>
                          Contact / account owner: <strong>{sourceContact.name}</strong>
                          {sourceContact.phone && ` · ${sourceContact.phone}`}
                          {sourceContact.details?.whatsapp &&
                            ` · WhatsApp ${sourceContact.details.whatsapp}`}
                        </>
                      ) : (
                        activeProfile.name
                      )}
                      {activeProfile.notes && <small>{activeProfile.notes}</small>}
                    </p>
                  )}
                  {howVis.showSourceProfile &&
                    state.sourceProfilesEnabled &&
                    method &&
                    !/^(GDS|Direct Airline|Direct Hotel)$/i.test(method.name) &&
                    entity(
                      'source_profile_id',
                      howVis.showCap1Hints
                        ? 'Cap1 account / profile'
                        : howVis.showFhrHints
                          ? 'Booked-in account (someone else’s)'
                          : 'Account / Profile',
                      'bookingSourceProfiles',
                      'booking_source_profile',
                      {
                        source_method_id: method.id,
                        provider: method.name,
                        status: 'Active',
                        booking_contact_ids: [v.customer_id, ...v.traveler_ids],
                      },
                      undefined,
                      undefined,
                      (r) => r.source_method_id === method.id && r.status === 'Active',
                    )}
                </div>
              ) : null}
              {mockCard &&
              howVis.showSourceProfile &&
              state.sourceProfilesEnabled &&
              method &&
              !/^(GDS|Direct Airline|Direct Hotel)$/i.test(method.name)
                ? entity(
                    'source_profile_id',
                    howVis.showCap1Hints
                      ? 'Cap1 account / profile'
                      : howVis.showFhrHints
                        ? 'Booked-in account (someone else’s)'
                        : 'Account / Profile',
                    'bookingSourceProfiles',
                    'booking_source_profile',
                    {
                      source_method_id: method.id,
                      provider: method.name,
                      status: 'Active',
                      booking_contact_ids: [v.customer_id, ...v.traveler_ids],
                    },
                    undefined,
                    undefined,
                    (r) => r.source_method_id === method.id && r.status === 'Active',
                  )
                : null}
            </section>
            ) : null}
            {!pageMode ? (
            <section className="booking-section full form-grid" id="booking-money">
              {!pageMode ? (
              <h3 className="form-section-title">
                <span>{simpleMode ? '3' : '4'}</span> Price & cost
                <small>What the customer pays and what it costs Padova</small>
              </h3>
              ) : (
                <p className="full field-hint booking-how-page-hint">
                  Cost lines for Cap1 / Points / seller. Sale and Paid now stay on the card above.
                </p>
              )}
              {reviseMoneyReadonly && pageExpand ? (
                <div className="full" id="booking-money-readonly">
                  <dl className="customer-money-summary full" aria-label="Saved money">
                    <div>
                      <dt>Sale</dt>
                      <dd>{baseSale == null ? 'Incomplete' : dollars(baseSale)}</dd>
                    </div>
                    <div>
                      <dt>Cost</dt>
                      <dd>
                        {bookedCostCents == null ? 'Incomplete' : dollars(bookedCostCents)}
                      </dd>
                    </div>
                    <div>
                      <dt>Paid</dt>
                      <dd>{dollars(received)}</dd>
                    </div>
                    <div className="remaining">
                      <dt>Balance</dt>
                      <dd>
                        {baseSale == null
                          ? 'Incomplete'
                          : dollars(Math.max(0, (baseSale ?? 0) - received))}
                      </dd>
                    </div>
                  </dl>
                  <p className="full field-hint">
                    Change money on Payments or Costs — Save here updates travel and confirmation
                    details only.
                  </p>
                </div>
              ) : null}
              {!reviseMoneyReadonly ? (
              <>
              <div className="full form-grid" id="booking-cost">
              <h4 className="form-subsection-title">Cost & payment</h4>
              {!howBooked && !simpleMode ? (
                <p className="full field-hint" id="booking-cost-need-how">
                  Select <strong>How booked</strong> (tab) first. Cost cards stay hidden until that
                  choice drives Cap1 / Points / seller / hotel fields.
                </p>
              ) : null}
              {howBooked || simpleMode ? (
              <>
              {howVis.showOutsideSeller ? (
                <p className="full field-hint">{OUTSIDE_SELLER_COST_HINT}</p>
              ) : null}
              {howVis.showPointsFunding ? (
                <p className="full field-hint">
                  Prefer funding with Padova points / miles from a named batch (exact cost). Cash taxes
                  stay separate.
                </p>
              ) : null}
              {howVis.showVoucherFunding ? (
                <p className="full field-hint">
                  Prefer voucher / Capital One credit / airline credit as the funding kind — face value
                  is cost when spent.
                </p>
              ) : null}
              {howVis.showCap1Hints ? (
                <p className="full field-hint">
                  Payment 1 = Cap1 card amount. Payment 2 = old Cap1 credit used (pick inventory or
                  remove if none). Leave card amount blank only when the whole fare was old credit.
                </p>
              ) : null}
              {can('manage_funding') ? (
                <div className="full">
                  {components.map((c, i) => {
                    const calculatedRate =
                      c.supplied === 'Points / Miles' &&
                      c.quoted_rate &&
                      c.rate_unit !== 'Fixed supplier price';
                    let amount = usd(c.cost);
                    if (calculatedRate) {
                      try {
                        amount = exactPointCost(
                          Number(c.quantity),
                          c.quoted_rate,
                          c.rate_unit || 'cents per point',
                        );
                      } catch {
                        amount = undefined;
                      }
                    }
                    const settlement = sellerPaymentState(amount, usd(c.paid), c.payment_status);
                    const paid = settlement.paid;
                    const sellerStatus = c.seller_status_unresolved
                      ? ''
                      : settlement.status === 'Unknown'
                        ? (c.payment_status ?? 'Unpaid')
                        : settlement.status;
                    const unpaidSellerHint = ['Outside seller', 'Other'].includes(c.type)
                      ? sellerUnpaidEntryHint(sellerStatus || c.payment_status)
                      : null;
                    return (
                      <section className="booking-payment-card" key={i}>
                        <div className="booking-payment-card-head">
                          <strong>{`Payment ${i + 1}`}</strong>
                          <button
                            type="button"
                            className="btn small"
                            onClick={() =>
                              setComponents((old) => old.filter((_, j) => j !== i))
                            }
                          >
                            Remove
                          </button>
                        </div>
                        <div className="form-grid">
                          <div className="full">
                          {select(
                            `type-${i}`,
                            howVis.showCap1Hints && c.cap1_role === 'card'
                              ? 'Cap1 card amount'
                              : howVis.showCap1Hints && c.cap1_role === 'old_credit'
                                ? 'Old Cap1 credit used'
                                : 'Payment type',
                            howVis.paymentTypes.length
                              ? howVis.paymentTypes
                              : componentTypes,
                            (x) =>
                              setComponents((old) =>
                                old.map((r, j) =>
                                  j === i
                                    ? {
                                        type: x,
                                        date: v.booked_on,
                                        unit: 'money',
                                        payment_status: 'Unpaid',
                                        ...(x === 'Padova payment' && howVis.showCap1Hints
                                          ? { method: 'Card', cap1_role: 'card' }
                                          : x === 'Owned value' && howVis.showCap1Hints
                                            ? { cap1_role: 'old_credit' }
                                            : { cap1_role: undefined }),
                                      }
                                    : r,
                                ),
                              ),
                            c.type,
                          )}
                          </div>
                          {['Outside seller', 'Other'].includes(c.type) && (
                            <>
                              {entity(
                                `seller-${i}`,
                                'Purchased From',
                                'parties',
                                'party',
                                { roles: ['seller'] },
                                (x) => patch(i, 'seller_id', x),
                                c.seller_id,
                              )}
                              <details
                                className="full optional-section"
                                hidden={
                                  bpSource && c.type === 'Outside seller' && !c.bp_custom_supply
                                }
                                open={
                                  c.supplied &&
                                  !['Complete Booking / Ticket', 'Hotel Booking / Stay'].includes(
                                    c.supplied,
                                  )
                                    ? true
                                    : undefined
                                }
                              >
                                <OptionalSummary
                                  title="Points, vouchers or other value"
                                  hint="Choose what the seller supplied"
                                />
                                <div className="form-grid">
                                {select(
                                  `supplied-${i}`,
                                  'What seller supplied',
                                  suppliedTypes,
                                  (x) => {
                                    patch(i, 'supplied', x);
                                    patch(
                                      i,
                                      'unit',
                                      x === 'Points / Miles'
                                        ? 'points'
                                        : x === 'Certificate / Award'
                                          ? 'count'
                                          : 'money',
                                    );
                                  },
                                  c.supplied ?? suppliedTypes[0],
                                )}
                                </div>
                              </details>
                            </>
                          )}
                          {c.type === 'Outside seller' && c.supplied === 'Points / Miles' && (
                              <div className="full form-grid">
                                <label className="full">
                                  <input
                                    type="checkbox"
                                    checked={!!c.use_bp_economics}
                                    onChange={(e) => {
                                      const checked = e.target.checked;
                                      setComponents((old) =>
                                        old.map((x, j) =>
                                          j === i
                                            ? {
                                                ...x,
                                                use_bp_economics: checked,
                                                supplied: 'Points / Miles',
                                                unit: 'points',
                                                bp_rebate_percent: x.bp_rebate_percent ?? 35,
                                                ...(checked
                                                  ? {
                                                      quantity:
                                                        bpNet(
                                                          x.bp_gross_points,
                                                          x.bp_rebate_percent ?? 35,
                                                        )?.toString() ?? '',
                                                    }
                                                  : {}),
                                              }
                                            : x,
                                        ),
                                      );
                                    }}
                                  />{' '}
                                  {OUTSIDE_SELLER_BP_LABEL}
                                </label>
                                {c.use_bp_economics && (
                                  <>
                                    <Field label="Gross points bought (info)">
                                      <input
                                        aria-label={`BP gross points ${i + 1}`}
                                        type="number"
                                        step="1"
                                        value={c.bp_gross_points ?? ''}
                                        onChange={(e) => {
                                          patch(i, 'bp_gross_points', e.target.value);
                                          const net = bpNet(
                                            e.target.value,
                                            c.bp_rebate_percent ?? 35,
                                          );
                                          if (net != null) patch(i, 'quantity', String(net));
                                        }}
                                      />
                                    </Field>
                                    <Field label={OUTSIDE_SELLER_REBATE_LABEL}>
                                      <input
                                        aria-label={`BP seller rebate percent ${i + 1}`}
                                        type="number"
                                        value={c.bp_rebate_percent ?? 35}
                                        onChange={(e) => {
                                          patch(i, 'bp_rebate_percent', e.target.value);
                                          const net = bpNet(c.bp_gross_points, e.target.value);
                                          if (net != null) patch(i, 'quantity', String(net));
                                        }}
                                      />
                                    </Field>
                                    <output className="full" aria-live="polite">
                                      Bought{' '}
                                      {Number(c.bp_gross_points || 0).toLocaleString() || '—'} −{' '}
                                      {c.bp_rebate_percent ?? 35}% ={' '}
                                      <strong>
                                      {bpNet(
                                        c.bp_gross_points,
                                          c.bp_rebate_percent ?? 35,
                                        )?.toLocaleString() ?? 'Unknown'}
                                      </strong>{' '}
                                      net points (quantity below). {OUTSIDE_SELLER_BP_SUMMARY}
                                    </output>
                                  </>
                                )}
                              </div>
                            )}
                          {c.supplied === 'Other / Custom' && (
                            <Field label="What seller supplied, custom">
                              <input
                                aria-label={`Custom supplied value ${i + 1}`}
                                value={c.custom_supplied ?? ''}
                                onChange={(e) => patch(i, 'custom_supplied', e.target.value)}
                              />
                            </Field>
                          )}
                          {['Outside seller', 'Other'].includes(c.type) &&
                            [
                              'Points / Miles',
                              'Voucher / Travel Credit',
                              'Certificate / Award',
                            ].includes(c.supplied) && (
                              <>
                                {inheritedProgram &&
                                c.supplied === 'Points / Miles' &&
                                !c.different_program ? (
                                  <Field label="Program / Issuer">
                                    <span>
                                      {
                                        rows('programs').find((p) => p.id === inheritedProgram)
                                          ?.name
                                      }
                                    </span>
                                    <button
                                      type="button"
                                      className="btn small"
                                      onClick={() => patch(i, 'different_program', true)}
                                    >
                                      Different program
                                    </button>
                                  </Field>
                                ) : (
                                  entity(
                                    `primary-program-${i}`,
                                    'Program / Issuer',
                                    'programs',
                                    'program',
                                    {
                                      category:
                                        c.supplied === 'Points / Miles' ? 'Airline' : 'Other',
                                    },
                                    (x) => patch(i, 'program_id', x),
                                    c.program_id,
                                    (r) =>
                                      c.supplied !== 'Points / Miles' ||
                                      ['Airline', 'Hotel', 'Bank'].includes(r.category),
                                  )
                                )}
                                <Field
                                  label={
                                    c.supplied === 'Points / Miles'
                                      ? 'Quantity (Miles / Points)'
                                      : c.supplied === 'Certificate / Award'
                                        ? 'Number of certificates'
                                        : 'Amount used (USD)'
                                  }
                                >
                                  <input
                                    aria-label={`Value quantity ${i + 1}`}
                                    type="number"
                                    step={c.unit === 'money' ? '0.01' : '1'}
                                    value={c.quantity ?? ''}
                                    readOnly={!!c.use_bp_economics}
                                    onChange={(e) => patch(i, 'quantity', e.target.value)}
                                  />
                                </Field>
                                {c.supplied === 'Points / Miles' && (
                                  <div className="full form-grid points-rate-block">
                                    <Field label="Cost per point (optional)">
                                      <input
                                        aria-label={`Point rate ${i + 1}`}
                                        value={c.quoted_rate ?? ''}
                                        onChange={(e) => patch(i, 'quoted_rate', e.target.value)}
                                        placeholder="1.30"
                                      />
                                    </Field>
                                    {select(
                                      `point-rate-unit-${i}`,
                                      'Per-point unit',
                                      [
                                        'USD per point',
                                        'USD per 1,000 points',
                                        'cents per point',
                                        'Fixed supplier price',
                                      ],
                                      (x) => patch(i, 'rate_unit', x),
                                      c.rate_unit || 'cents per point',
                                    )}
                                    <output className="full">
                                      Padova cost from points:{' '}
                                      {(() => {
                                        if (c.rate_unit === 'Fixed supplier price')
                                          return amount === undefined
                                            ? 'Enter fixed Padova Cost below'
                                            : `Fixed cost ${dollars(amount)}`;
                                        try {
                                          return dollars(
                                            exactPointCost(
                                              Number(c.quantity),
                                              c.quoted_rate,
                                              c.rate_unit || 'cents per point',
                                            ),
                                          );
                                        } catch {
                                          return 'Enter quantity + rate, or use Fixed supplier price';
                                        }
                                      })()}
                                    </output>
                                    <Field label="Points purchase note" full>
                                      <input
                                        aria-label={`Points purchase note ${i + 1}`}
                                        value={c.notes ?? ''}
                                        onChange={(e) => patch(i, 'notes', e.target.value)}
                                        placeholder="Bought 100k − 35% = 65k"
                                      />
                                    </Field>
                                    <Field label="Account email used (points login)">
                                      <input
                                        aria-label={`Points account email ${i + 1}`}
                                        type="email"
                                        value={c.account_email ?? ''}
                                        onChange={(e) => patch(i, 'account_email', e.target.value)}
                                        placeholder="Account email"
                                      />
                                    </Field>
                                    <Field label="Taxes / fees on this booking (USD)">
                                      <input
                                        aria-label="Taxes amount from points payment"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={v.tax_amount ?? ''}
                                        onChange={(e) => change('tax_amount', e.target.value)}
                                      />
                                    </Field>
                                    {select(
                                      'tax_bearer',
                                      'Who paid the taxes?',
                                      [
                                        'Unknown',
                                        ...(can('manage_funding') ? ['Padova'] : []),
                                        'Customer',
                                        'Seller',
                                        'Included in Seller Price',
                                      ],
                                      undefined,
                                      v.tax_bearer || 'Unknown',
                                    )}
                                    {v.tax_bearer === 'Padova' &&
                                      can('manage_funding') &&
                                      entity(
                                        'tax_account_id',
                                        'Credit card used for taxes',
                                        'paymentAccounts',
                                        'payment_account',
                                        { kind: 'Card' },
                                        undefined,
                                        v.tax_account_id,
                                        (a) => accountSupports(a, 'Card') || a.kind === 'Card',
                                      )}
                                  </div>
                                )}
                              </>
                            )}
                          {['Outside seller', 'Other'].includes(c.type) && (
                            <output className="full booking-cost-summary" aria-live="polite">
                              <span>
                              Total Purchase Cost:{' '}
                                <strong>
                                  {amount === undefined ? 'Unknown' : dollars(amount)}
                                </strong>
                              </span>
                              <span>
                                Recorded paid: <strong>{dollars(paid)}</strong>
                              </span>
                              <span>
                                Balance owed:{' '}
                                <strong>
                              {amount === undefined ? 'Unknown' : dollars(amount - paid)}
                                </strong>
                              </span>
                            </output>
                          )}
                          {c.type === 'Customer card' && (
                            <>
                              <details className="full">
                                <summary>
                                  Card owner:{' '}
                                  {rows('parties').find(
                                    (p) => p.id === (c.owner_id || v.customer_id),
                                  )?.name || 'Customer'}{' '}
                                  · change owner
                                </summary>
                                {entity(
                                  `owner-${i}`,
                                  'Customer / card owner',
                                  'parties',
                                  'party',
                                  { roles: ['customer'] },
                                  (x) => patch(i, 'owner_id', x),
                                  c.owner_id || v.customer_id,
                                )}
                              </details>
                              <details className="full">
                                <summary>Card details (optional)</summary>
                                <Field label="Card nickname (optional)">
                                  <input
                                    aria-label={`Card nickname ${i + 1}`}
                                    value={c.card_nickname ?? ''}
                                    onChange={(e) => patch(i, 'card_nickname', e.target.value)}
                                  />
                                </Field>
                                <Field label="Last four (optional)">
                                  <input
                                    aria-label={`Last four ${i + 1}`}
                                    maxLength={4}
                                    pattern="[0-9]{4}"
                                    value={c.last_four ?? ''}
                                    onChange={(e) => patch(i, 'last_four', e.target.value)}
                                  />
                                </Field>
                                <p className="full">
                                  Customer pays the travel provider/platform directly. This creates
                                  no Padova spend.
                                </p>
                              </details>
                            </>
                          )}
                          {c.type === 'Owned value' ? (
                            <>
                              <p className="full field-hint">
                                Pick a Credits balance (voucher / Cap1 / points). Face is booking
                                cost when spent; basis stays on the batch.{' '}
                                <a className="linkish" href={creditsPointsPath()}>
                                  Open Credits & points
                                </a>{' '}
                                to acquire new Travel Credit / TC stock first.
                              </p>
                              {entity(
                                `asset-${i}`,
                                'Padova inventory',
                                'assets',
                                'acquire_asset',
                                { ownership: 'Padova' },
                                (x) => {
                                  patch(i, 'asset_id', x);
                                  const a = rows('assets').find((r) => r.id === x);
                                  const link = (state.sourceProfileAssets ?? []).find(
                                    (r: R) => r.asset_id === x,
                                  );
                                  const profile = rows('bookingSourceProfiles').find(
                                    (p) => p.id === link?.profile_id,
                                  );
                                  if (profile) {
                                    change('source_method_id', profile.source_method_id);
                                    change('source_profile_id', profile.id);
                                  }
                                  patch(
                                    i,
                                    'unit',
                                    a?.unit ??
                                      (/point|mile/i.test(a?.kind)
                                        ? 'points'
                                        : /certificate/i.test(a?.kind)
                                          ? 'count'
                                          : 'money'),
                                  );
                                },
                                c.asset_id,
                                (a) =>
                                  a.ownership === 'Padova' &&
                                  Number(a.balance) > 0 &&
                                  !(
                                    v.source_profile_id &&
                                    (state.sourceProfileAssets ?? []).some(
                                      (link: R) =>
                                        link.asset_id === a.id &&
                                        link.profile_id !== v.source_profile_id,
                                    )
                                  ),
                              )}
                              {(() => {
                                const a = rows('assets').find((r) => r.id === c.asset_id);
                                const cue = ownedValueFaceBasisCue(a);
                                if (!cue) return null;
                                return (
                                  <p className="full field-hint" role="status">
                                    <strong>{cue.faceRemainingLabel}</strong>
                                    {cue.basisRemainingLabel
                                      ? ` · ${cue.basisRemainingLabel}`
                                      : ''}
                                    <br />
                                    {cue.note}
                                  </p>
                                );
                              })()}
                              <Field label="Quantity / face amount used">
                                <input
                                  aria-label={`Quantity used ${i + 1}`}
                                  type="number"
                                  min="0"
                                  step={c.unit === 'money' ? '0.01' : '1'}
                                  value={c.quantity ?? ''}
                                  onChange={(e) => patch(i, 'quantity', e.target.value)}
                                />
                              </Field>
                            </>
                          ) : (
                            <div
                              className={`full booking-cost-paid-row${
                                c.type === 'Customer card' ? ' booking-cost-paid-row--single' : ''
                              }`}
                            >
                            <Field
                              label={
                                c.type === 'Customer card'
                                  ? 'Customer direct card amount (USD)'
                                  : howVis.showCap1Hints && c.type === 'Padova payment'
                                    ? 'Cap1 card amount (USD)'
                                    : 'Cost to Padova (USD)'
                              }
                            >
                              {calculatedRate && amount !== undefined ? (
                                <output>
                                  {dollars(amount)} · calculated from quantity × agreed rate
                                </output>
                              ) : (
                                <input
                                  aria-label={`${c.type === 'Customer card' ? 'Customer paid provider' : 'Cost to Padova'} (USD), payment ${i + 1}`}
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={
                                    calculatedRate && amount !== undefined
                                      ? (amount / 100).toFixed(2)
                                      : (c.cost ?? '')
                                  }
                                  onChange={(e) => {
                                    patch(i, 'cost', e.target.value);
                                    if (c.quoted_rate)
                                      patch(i, 'rate_unit', 'Fixed supplier price');
                                  }}
                                />
                              )}
                            </Field>
                              {c.type === 'Padova payment' ? (
                                <>
                                  {select(
                                    `method-${i}`,
                                    'Payment Method',
                                    mergePaymentMethodOptions([
                                      ...(state.payments ?? []).map((p: R) => p.method),
                                    ]),
                                    (x) => patch(i, 'method', x),
                                    c.method,
                                  )}
                                  {c.method === PAYMENT_METHOD_OTHER || c.method === 'Other' ? (
                                    <Field label="New payment method" required>
                                      <input
                                        aria-label={`New payment method ${i + 1}`}
                                        value={c.method_custom ?? ''}
                                        onChange={(e) => patch(i, 'method_custom', e.target.value)}
                                        placeholder="e.g. Venmo"
                                      />
                                    </Field>
                                  ) : null}
                                  {c.method ? (
                                    <Field label="Payment confirmation #">
                                      <input
                                        aria-label={`Payment confirmation ${i + 1}`}
                                        value={c.reference ?? ''}
                                        onChange={(e) => patch(i, 'reference', e.target.value)}
                                        placeholder="Bank / card / transfer confirmation"
                                      />
                                    </Field>
                                  ) : null}
                                </>
                              ) : null}
                              {c.type !== 'Customer card' && c.type !== 'Padova payment' && (
                                <Field label="Amount Paid (USD)">
                                  <input
                                    aria-label={`Seller amount paid ${i + 1}`}
                                    type="number"
                                    step="0.01"
                                    value={
                                      c.paid != null && c.paid !== ''
                                        ? c.paid
                                        : c.payment_status === 'Paid' && amount !== undefined
                                          ? (amount / 100).toFixed(2)
                                          : ''
                                    }
                                    onChange={(e) => patch(i, 'paid', e.target.value)}
                                  />
                                  {amount !== undefined && amount > 0 && (
                                    <button
                                      type="button"
                                      className="btn small"
                                      onClick={() => patch(i, 'paid', (amount / 100).toFixed(2))}
                                    >
                                      Paid full amount
                                    </button>
                                  )}
                                </Field>
                              )}
                            </div>
                          )}
                          {c.type !== 'Customer card' &&
                            c.type !== 'Owned value' &&
                            c.type !== 'Padova payment' && (
                              <output className="full booking-cost-status" aria-live="polite">
                                {settlement.payment_known
                                  ? sellerStatus || 'Confirm actual amount paid'
                                  : 'Payment not recorded'}{' '}
                                · Recorded balance owed:{' '}
                                {amount === undefined ? 'Unknown' : dollars(amount - paid)}
                                {c.cost_is_estimate ? ' · Estimate (not posted)' : ''}
                                {unpaidSellerHint ? (
                                  <>
                                    <br />
                                    {unpaidSellerHint}
                                  </>
                                ) : null}
                              </output>
                            )}
                          {c.type !== 'Customer card' && c.type !== 'Owned value' && (
                            <>
                              {c.type === 'Padova payment' &&
                                c.method &&
                                c.method !== 'Cash' &&
                                (c.method === 'Card' ||
                                  rows('paymentAccounts').some((a) =>
                                    accountSupports(a, c.method),
                                  )) &&
                                (howVis.showCap1Hints && c.method === 'Card' ? (
                                  <details className="full optional-section">
                                    <summary>
                                      Padova saved card (optional — Cap1 Travel portal charge is
                                      fine without it)
                                    </summary>
                                    {entity(
                                      `account-${i}`,
                                      'Card / account used',
                                      'paymentAccounts',
                                      'payment_account',
                                      { kind: 'Card' },
                                      (x) => patch(i, 'account_id', x),
                                      c.account_id,
                                      (a) => accountSupports(a, c.method),
                                    )}
                                  </details>
                                ) : (
                                  entity(
                                    `account-${i}`,
                                    'Card / account used',
                                    'paymentAccounts',
                                    'payment_account',
                                    { kind: c.method === 'Card' ? 'Card' : 'Bank' },
                                    (x) => patch(i, 'account_id', x),
                                    c.account_id,
                                    (a) => accountSupports(a, c.method),
                                  )
                                ))}
                              {c.type !== 'Padova payment' &&
                                (c.payment_status !== 'Unpaid' || paid > 0) && (
                                <>
                                  {select(
                                    `method-${i}`,
                                    'Payment Method',
                                    mergePaymentMethodOptions([
                                      ...(state.payments ?? []).map((p: R) => p.method),
                                    ]),
                                    (x) => patch(i, 'method', x),
                                    c.method,
                                  )}
                                  {c.method === PAYMENT_METHOD_OTHER || c.method === 'Other' ? (
                                    <Field label="New payment method" required>
                                      <input
                                        aria-label={`New payment method ${i + 1}`}
                                        value={c.method_custom ?? ''}
                                        onChange={(e) => patch(i, 'method_custom', e.target.value)}
                                        placeholder="e.g. Venmo"
                                      />
                                    </Field>
                                  ) : null}
                                  {c.method &&
                                    c.method !== 'Cash' &&
                                    (c.method === 'Card' ||
                                      rows('paymentAccounts').some((a) =>
                                        accountSupports(a, c.method),
                                      )) &&
                                    entity(
                                      `account-${i}`,
                                      'Card / account used',
                                      'paymentAccounts',
                                      'payment_account',
                                      { kind: c.method === 'Card' ? 'Card' : 'Bank' },
                                      (x) => patch(i, 'account_id', x),
                                      c.account_id,
                                      (a) => accountSupports(a, c.method),
                                    )}
                                    {c.method ? (
                                      <Field label="Payment confirmation #">
                                        <input
                                          aria-label={`Payment confirmation ${i + 1}`}
                                          value={c.reference ?? ''}
                                          onChange={(e) => patch(i, 'reference', e.target.value)}
                                          placeholder="Seller / bank / card confirmation"
                                        />
                                      </Field>
                                    ) : null}
                                </>
                              )}
                            </>
                          )}
                          {c.type !== 'Customer card' && (
                            <details className="full optional-section">
                              <OptionalSummary
                                title="More Cost Details"
                                hint="Estimate, other currency, payment date, account holder"
                                filled={[
                                  c.notes,
                                  c.owner_id,
                                  c.holder_id,
                                  c.cost_is_estimate,
                                  c.other_currency_code,
                                ].filter(Boolean).length}
                              />
                              <div className="form-grid">
                                {c.type !== 'Owned value' && (
                                  <>
                                    <label className="full checkbox-row">
                                      <input
                                        type="checkbox"
                                        checked={!!c.cost_is_estimate}
                                        onChange={(e) =>
                                          patch(i, 'cost_is_estimate', e.target.checked)
                                        }
                                      />
                                      Cost is estimate (USD not final)
                                    </label>
                                    {c.cost_is_estimate ? (
                                      <small className="full">{costEstimateEntryHint()}</small>
                                    ) : null}
                                    <Field label="Other currency (info only)">
                                      <input
                                        aria-label={`Other currency code ${i + 1}`}
                                        placeholder="EUR"
                                        maxLength={12}
                                        value={c.other_currency_code ?? ''}
                                        onChange={(e) =>
                                          patch(i, 'other_currency_code', e.target.value)
                                        }
                                      />
                                    </Field>
                                    <Field label="Amount in that currency">
                                      <input
                                        aria-label={`Other currency amount ${i + 1}`}
                                        placeholder="e.g. 420.00"
                                        value={c.other_currency_amount ?? ''}
                                        onChange={(e) =>
                                          patch(i, 'other_currency_amount', e.target.value)
                                        }
                                      />
                                    </Field>
                                    <Field label="Rate note (optional)">
                                      <input
                                        aria-label={`Other currency rate ${i + 1}`}
                                        placeholder="Info only — never invents USD"
                                        value={c.other_currency_rate ?? ''}
                                        onChange={(e) =>
                                          patch(i, 'other_currency_rate', e.target.value)
                                        }
                                      />
                                    </Field>
                                  </>
                                )}
                                {bpSource && c.type === 'Outside seller' && (
                                  <button
                                    type="button"
                                    className="btn small"
                                    onClick={() => patch(i, 'bp_custom_supply', true)}
                                  >
                                    Change what seller supplied
                                  </button>
                                )}
                                {entity(
                                  `holder-${i}`,
                                  'Account holder',
                                  'parties',
                                  'party',
                                  {},
                                  (x) => patch(i, 'holder_id', x),
                                  c.holder_id,
                                )}
                                <Field label="Description">
                                  <textarea
                                    aria-label={`Component description ${i + 1}`}
                                    value={c.description ?? ''}
                                    onChange={(e) => patch(i, 'description', e.target.value)}
                                  />
                                </Field>
                                {!c.transfer && ['Outside seller', 'Other'].includes(c.type) && (
                                  <>
                                    <Field label="Original quantity / face value (optional)">
                                      <input
                                        aria-label={`Original face value ${i + 1}`}
                                        type="number"
                                        step={c.unit === 'money' ? '0.01' : '1'}
                                        value={c.face_value ?? ''}
                                        onChange={(e) => patch(i, 'face_value', e.target.value)}
                                      />
                                    </Field>
                                    <Field label="Expiry (optional)">
                                      <input
                                        aria-label={`Value expiry ${i + 1}`}
                                        type="date"
                                        value={c.expiry ?? ''}
                                        onInput={(e) => patch(i, 'expiry', e.currentTarget.value)}
                                        onChange={(e) => patch(i, 'expiry', e.target.value)}
                                      />
                                    </Field>
                                  </>
                                )}
                                {c.supplied === 'Certificate / Award' &&
                                  entity(
                                    `instrument-${i}`,
                                    'Certificate type',
                                    'instruments',
                                    'instrument',
                                    { program_id: c.program_id, unit: 'count', role: 'Core' },
                                    (x) => patch(i, 'instrument_id', x),
                                    c.instrument_id,
                                    (r) =>
                                      r.unit === 'count' &&
                                      (!c.program_id || r.program_id === c.program_id),
                                  )}
                                {![
                                  'Points / Miles',
                                  'Voucher / Travel Credit',
                                  'Certificate / Award',
                                ].includes(c.supplied) &&
                                  c.type !== 'Owned value' &&
                                  entity(
                                    `program-${i}`,
                                    'Program / Issuer',
                                    'programs',
                                    'program',
                                    { category: 'Other' },
                                    (x) => patch(i, 'program_id', x),
                                    c.program_id,
                                  )}
                                {c.type === 'Other' && c.supplied === 'Other / Custom' && (
                                  <Field label="Quantity / face amount">
                                    <input
                                      aria-label={`Quantity ${i + 1}`}
                                      type="number"
                                      step={c.unit === 'money' ? '0.01' : '1'}
                                      value={c.quantity ?? ''}
                                      onChange={(e) => patch(i, 'quantity', e.target.value)}
                                    />
                                  </Field>
                                )}
                                {c.type === 'Other' &&
                                  c.supplied === 'Other / Custom' &&
                                  select(
                                    `unit-${i}`,
                                    'Quantity unit',
                                    ['money', 'points', 'count'],
                                    (x) => patch(i, 'unit', x),
                                    c.unit,
                                  )}
                                {c.supplied !== 'Points / Miles' && !c.method ? (
                                  <Field label="Payment / value reference">
                                    <input
                                      aria-label={`reference ${i + 1}`}
                                      value={c.reference ?? ''}
                                      onChange={(e) => patch(i, 'reference', e.target.value)}
                                    />
                                  </Field>
                                ) : null}
                                {c.supplied !== 'Points / Miles' ? (
                                  <Field label="Component notes">
                                    <input
                                      aria-label={`notes ${i + 1}`}
                                      value={c.notes ?? ''}
                                      onChange={(e) => patch(i, 'notes', e.target.value)}
                                    />
                                  </Field>
                                ) : null}
                                <Field label="Payment / acquisition date">
                                  <input
                                    aria-label={`Component date ${i + 1}`}
                                    type="date"
                                    value={c.date ?? v.booked_on}
                                    onInput={(e) => patch(i, 'date', e.currentTarget.value)}
                                    onChange={(e) => patch(i, 'date', e.target.value)}
                                  />
                                </Field>
                                {['Outside seller', 'Other'].includes(c.type) && (
                                  <Field label="Transfer into Padova inventory first">
                                    <input
                                      aria-label={`Transfer to inventory ${i + 1}`}
                                      type="checkbox"
                                      checked={!!c.transfer}
                                      onChange={(e) => patch(i, 'transfer', e.target.checked)}
                                    />
                                    <small>
                                      Use only when Padova receives and retains this value.
                                      Acquisition and booking usage remain separate events.
                                    </small>
                                  </Field>
                                )}
                                {c.transfer && (
                                  <>
                                    {['asset_name', 'issuer', 'face_value', 'expiry']
                                      .filter(
                                        (key) =>
                                          key !== 'issuer' ||
                                          !(
                                            c.program_id ||
                                            (!c.different_program && inheritedProgram)
                                          ),
                                      )
                                      .map((key) => (
                                        <Field
                                          key={key}
                                          label={
                                            key === 'face_value'
                                              ? 'Original quantity / face value'
                                              : key === 'asset_name'
                                                ? 'New owned asset name *'
                                                : key === 'issuer'
                                                  ? 'Issuer (if no program selected)'
                                                  : 'Expiry'
                                          }
                                        >
                                          <input
                                            aria-label={`${key} ${i + 1}`}
                                            required={key === 'asset_name'}
                                            type={
                                              key === 'expiry'
                                                ? 'date'
                                                : key === 'face_value'
                                                  ? 'number'
                                                  : 'text'
                                            }
                                            value={c[key] ?? ''}
                                            onChange={(e) => patch(i, key, e.target.value)}
                                          />
                                        </Field>
                                      ))}
                                    <small className="full">
                                      Quantity above is the amount used on this booking; original
                                      face value may be larger.
                                    </small>
                                  </>
                                )}
                                {c.type === 'Owned value' && (
                                  <Field label="Expected Amex returned points (optional)">
                                    <input
                                      aria-label={`Expected rebate ${i + 1}`}
                                      type="number"
                                      step="1"
                                      value={c.rebate_expected ?? ''}
                                      onChange={(e) => patch(i, 'rebate_expected', e.target.value)}
                                    />
                                    <small>
                                      Pending until actual issuer posting; gross use stays in
                                      history.
                                    </small>
                                  </Field>
                                )}
                              </div>
                            </details>
                          )}
                        </div>
                      </section>
                    );
                  })}
                  <div className="full" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="btn small"
                    onClick={() =>
                      setComponents((old) => [
                        ...old,
                        {
                          type: 'Padova payment',
                          unit: 'money',
                          date: v.booked_on,
                          payment_status: 'Unpaid',
                        },
                      ])
                    }
                  >
                    {components.length ? '+ Add another payment' : '+ Add payment / value'}
                  </button>
                    <button
                      type="button"
                      className="btn small"
                      onClick={() =>
                        setComponents((old) => [
                          ...old,
                          {
                            type: 'Outside seller',
                            supplied: 'Points / Miles',
                            unit: 'points',
                            rate_unit: 'cents per point',
                            date: v.booked_on,
                            payment_status: 'Unpaid',
                            use_bp_economics: !!bpSource,
                            bp_rebate_percent: bpSource ? 35 : undefined,
                          },
                        ])
                      }
                    >
                      + Points / miles purchase
                    </button>
                  </div>
                </div>
              ) : (
                <p className="full">Cost details can be completed by an authorized colleague.</p>
              )}
              </>
              ) : null}
              </div>
              <div className="full form-grid" id="booking-price">
              <h4 className="form-subsection-title">Customer price</h4>
              {can('edit_customer_charges') ? (
                <>
                  <p className="full customer-price-hint">
                    {providerDirect
                      ? `Customer already paid the provider${bookedCostLabel ? ` (${bookedCostLabel})` : ''}. Default amount owed to Padova is $0, add only a fee below, or use booked cost if Padova is also collecting the trip price.`
                      : `Typical: type the customer price${bookedCostLabel ? ` (booked cost ${bookedCostLabel})` : ''}. Same as cost, fixed margin, and percent off stay optional.`}
                  </p>
                  {bookedCostCents !== undefined && (
                    <div className="full customer-price-actions">
                      <button
                        type="button"
                        className={
                          sameAsCostPricing
                            ? 'btn primary'
                            : providerDirect
                              ? 'btn small'
                              : 'btn primary'
                        }
                        aria-label={`Same as cost ${bookedCostLabel}`}
                        aria-pressed={sameAsCostPricing}
                        onClick={() =>
                          setV((old) => ({
                            ...old,
                            pricing_method: 'Same as Cost',
                            price_override: false,
                            sale: (bookedCostCents / 100).toFixed(2),
                            sale_touched: true,
                            sale_seeded_from_cost: true,
                          }))
                        }
                      >
                        Same as cost ({bookedCostLabel})
                      </button>
                      {providerDirect && (
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() =>
                            setV((old) => ({
                              ...old,
                              pricing_method: 'Manual Customer Price',
                              sale: '0',
                              sale_touched: true,
                            }))
                          }
                        >
                          No amount owed to Padova ($0)
                        </button>
                      )}
                    </div>
                  )}
                  {((!percentPricing && !sameAsCostPricing && !fixedMarginPricing) ||
                    v.price_override) &&
                    text(
                      'sale',
                      providerDirect
                        ? 'Amount owed to Padova before extra fee (USD)'
                        : 'Customer Sale Price (USD)',
                      'number',
                    )}
                  {(sameAsCostPricing || fixedMarginPricing) && !v.price_override ? (
                    <output className="full booking-price-summary" aria-live="polite">
                      <span>
                        Customer Price:{' '}
                        <strong>
                          {calculatedSale === undefined ? 'Incomplete' : dollars(calculatedSale)}
                        </strong>
                        {sameAsCostPricing ? ' · same as cost' : null}
                        {fixedMarginPricing ? ' · cost + margin' : null}
                      </span>
                    </output>
                  ) : null}
                  <details
                    className="full optional-block"
                    open={bookingFixedMarginShouldOpen(v)}
                  >
                    <OptionalSummary
                      title="Fixed margin over cost"
                      hint="Rare — customer price = booked cost + margin (Unknown cost stays Incomplete)"
                      filled={fixedMarginPricing || v.fixed_margin ? 1 : 0}
                    />
                    <div className="form-grid">
                      {text('fixed_margin', 'Margin over cost (USD)', 'number')}
                      <button
                        type="button"
                        className="btn small"
                        disabled={bookedCostCents === undefined}
                        onClick={() =>
                          setV((old) => ({
                            ...old,
                            pricing_method: 'Fixed Margin',
                            price_override: false,
                            sale_touched: true,
                            sale_seeded_from_cost: false,
                          }))
                        }
                      >
                        Use fixed margin
                      </button>
                      {bookedCostCents === undefined ? (
                        <small className="full field-hint">
                          Enter cost first — margin cannot invent a missing cost.
                        </small>
                      ) : null}
                    </div>
                  </details>
                  {providerDirect && (
                    <p className="full">
                      Customer card paid the provider directly
                      {bookedCostLabel ? ` (${bookedCostLabel})` : ''}. That amount is recorded
                      separately below, it is not owed to Padova. Keep amount owed at $0 and put
                      any booking/service fee in Extra charge, or click Use booked cost only if
                      Padova is also collecting the trip price.
                    </p>
                  )}
                  {providerDirect && bookedCostCents === undefined && (
                    <button
                      type="button"
                      className="btn small"
                      onClick={() =>
                        setV((old) => ({
                          ...old,
                          pricing_method: 'Manual Customer Price',
                          sale: '0',
                          sale_touched: true,
                        }))
                      }
                    >
                      No amount owed to Padova ($0)
                    </button>
                  )}
                  <details
                    className="full optional-block"
                    open={bookingPercentPricingShouldOpen(v)}
                  >
                    <OptionalSummary
                      title="Percent off comparable online"
                      hint="Rare — leave collapsed for a typed customer price"
                      filled={
                        [
                          percentPricing ? 'percent' : '',
                          v.comparable_price,
                          v.discount_percent,
                          v.record_comparable ? 'keep' : '',
                        ].filter(Boolean).length
                      }
                    />
                    {select(
                      'pricing_method',
                      'Pricing Method',
                      [
                        'Manual Customer Price',
                        'Same as Cost',
                        'Fixed Margin',
                        'Percentage Off Comparable Online Price',
                      ],
                      (x) => change('pricing_method', x),
                      v.pricing_method || 'Manual Customer Price',
                    )}
                    {percentPricing ? (
                      <>
                        {text('comparable_price', 'Comparable Online Price (USD)', 'number')}
                        {text('discount_percent', 'Discount %', 'number')}
                        <output className="full booking-price-summary" aria-live="polite">
                          <span>
                            Customer Price:{' '}
                            <strong>
                              {calculatedSale === undefined
                                ? dollars(0)
                                : dollars(calculatedSale)}
                            </strong>
                          </span>
                          <span>
                            Savings:{' '}
                            <strong>
                              {calculatedSale === undefined ||
                              usd(v.comparable_price) === undefined
                                ? dollars(0)
                                : dollars(usd(v.comparable_price)! - calculatedSale)}
                            </strong>
                          </span>
                        </output>
                        <div className="form-field full inline-checkbox-field">
                          <label className="check-card">
                            <input
                              type="checkbox"
                              checked={!!v.price_override}
                              onChange={(e) => change('price_override', e.target.checked)}
                            />
                            <span className="check-card-body">
                              <span className="check-card-title">Override calculated price</span>
                              <small>
                                Enter a manual Customer Sale Price instead of the percent-off
                                amount.
                              </small>
                            </span>
                          </label>
                        </div>
                      </>
                    ) : (
                      <>
                        {text('comparable_price', 'Comparable Online Price (USD)', 'number')}
                        <div className="form-field full inline-checkbox-field">
                          <label className="check-card">
                            <input
                              type="checkbox"
                              checked={!!v.record_comparable}
                              onChange={(e) => change('record_comparable', e.target.checked)}
                            />
                            <span className="check-card-body">
                              <span className="check-card-title">Keep this comparison</span>
                              <small>Store the online reference price with this booking.</small>
                            </span>
                          </label>
                        </div>
                      </>
                    )}
                  </details>
                  <p className="full field-hint">
                    Extra charge / card fee and optional taxes live in <strong>More</strong>{' '}
                    (Plan rare fields).
                  </p>
                  <dl className="customer-money-summary full" aria-label="Customer summary">
                    {(() => {
                      const feeNote =
                        String(v.additional_charge_note || '').trim() || 'Extra fee';
                      const saleOnly = baseSale ?? 0;
                      const feeOnly = extraCharge > 0 && saleOnly === 0;
                      if (feeOnly)
                        return (
                          <div>
                            <dt>Amount owed to Padova ({feeNote})</dt>
                            <dd>{dollars(extraCharge)}</dd>
                          </div>
                        );
                      return (
                        <>
                    <div>
                      <dt>Amount owed to Padova</dt>
                            <dd>{dollars(total)}</dd>
                    </div>
                          {extraCharge > 0 && (
                            <div>
                              <dt>Includes {feeNote}</dt>
                              <dd>{dollars(extraCharge)}</dd>
                            </div>
                          )}
                        </>
                      );
                    })()}
                    <div>
                      <dt>Received by Padova</dt>
                      <dd>{v.customer_status_unresolved ? 'Unknown' : dollars(received)}</dd>
                    </div>
                    <div className="remaining">
                      <dt>Remaining balance</dt>
                      <dd>
                        {v.customer_status_unresolved
                          ? 'Unknown'
                          : dollars(total - received)}
                      </dd>
                    </div>
                    {simpleMode ? (
                      <div>
                        <dt>Profit (calculated)</dt>
                        <dd
                          className={
                            draftProfit.status === 'incomplete'
                              ? 'is-incomplete'
                              : draftProfit.profit_cents != null && draftProfit.profit_cents < 0
                                ? 'is-loss'
                                : undefined
                          }
                        >
                          {draftProfit.status === 'incomplete'
                            ? draftProfit.incomplete_label
                            : dollars(draftProfit.profit_cents ?? 0)}
                        </dd>
                      </div>
                    ) : null}
                    {providerDirect && (
                      <div>
                        <dt>Customer paid provider directly</dt>
                        <dd>{dollars(customerDirectCents ?? 0)}</dd>
                      </div>
                    )}
                  </dl>
                </>
              ) : (
                <p className="full">
                  Billing can be completed by an authorized colleague. Any receipt remains available
                  customer credit.
                </p>
              )}
              {can('edit_payments') && !reviseMoneyReadonly && (
                <>
                  <Field label="Money received by Padova (USD)">
                    <input
                      aria-label="Amount received (USD)"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="No payment recorded"
                      value={
                        v.payment_status === 'Paid' && !v.received_manual
                          ? (total / 100).toFixed(2)
                          : (v.received ?? '')
                      }
                      onChange={(e) => change('received', e.target.value)}
                    />
                    {baseSale !== undefined && total > 0 && (
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => change('received', (total / 100).toFixed(2))}
                      >
                        Received full amount
                      </button>
                    )}
                  </Field>
                  {received > 0 && (
                    <>
                      {select(
                        'receipt_method',
                        'Customer payment method',
                        mergePaymentMethodOptions([
                          ...(state.payments ?? []).map((p: R) => p.method),
                        ]),
                      )}
                      {v.receipt_method === PAYMENT_METHOD_OTHER ||
                      v.receipt_method === 'Other' ? (
                        <Field label="New customer payment method" required>
                          <input
                            aria-label="New customer payment method"
                            value={v.receipt_method_custom ?? ''}
                            onChange={(e) => change('receipt_method_custom', e.target.value)}
                            placeholder="e.g. Venmo"
                          />
                        </Field>
                      ) : null}
                      {isCardPaymentMethod(v.receipt_method) ? (
                        <>
                          {text('receipt_customer_card_fee', 'Customer card fee $', 'number')}
                          {text('receipt_padova_card_cost', 'Padova card cost $', 'number')}
                          <p className="full field-hint">
                            Separate Card fee charge on this booking — not mixed into sale.
                          </p>
                        </>
                      ) : null}
                      {entity(
                        'receipt_account_id',
                        'Receipt account',
                        'paymentAccounts',
                        'payment_account',
                        {},
                        undefined,
                        undefined,
                        (a) => accountSupports(a, v.receipt_method),
                      )}
                      <details>
                        <summary>Receipt date / reference</summary>
                        {text('receipt_date', 'Receipt date', 'date')}
                        {text('receipt_reference', 'Receipt reference')}
                      </details>
                    </>
                  )}
                </>
              )}
              {can('manage_commissions') && (
                <p className="full note">
                  After Save, open <strong>Add commission</strong> on the booking to record who owes
                  Padova (IATA partner and any secondary payer). Affiliate payable comes from the
                  referring organization in More when set, do not post the same payout twice.
                </p>
              )}
              </div>
              </>
              ) : null}
            </section>
            ) : null}
            {bookingEntrySectionVisible(entryDepth, 'more') && !pageExpand ? (
            <section className="booking-section full form-grid" id="booking-more">
              {!pageMode ? (
              <h3 className="form-section-title">
                <span>5</span> More
                <small>
                  Extra charge, taxes, referrer, extra income, Held PNR, FHR, document link,
                  notes — keep collapsed unless needed
                </small>
              </h3>
              ) : (
                <p className="full field-hint booking-how-page-hint">
                  Rare only — fee, taxes, referrer, Held PNR, FHR, documents. Leave blank when none.
                </p>
              )}
              <details
                className="optional-block full"
                open={pageExpand ? true : moreOpen}
                onToggle={(e) => setMoreOpen((e.currentTarget as HTMLDetailsElement).open)}
              >
                <summary>
                  More — rare only (fee, taxes, referrer, extra income, Held PNR, FHR,
                  document, notes). Stays collapsed until needed.
                </summary>
              <details
                className="optional-block full"
                open={!!v.additional_charge || !!v.additional_charge_note}
              >
                <OptionalSummary
                  title="Extra charge / fee"
                  hint="Booking fee or card fee owed to Padova — rare; leave blank when none"
                  filled={
                    [v.additional_charge, v.additional_charge_note].filter(Boolean).length
                  }
                />
                {can('edit_customer_charges') ? (
                  <>
                    {text(
                      'additional_charge',
                      'Optional Additional Charge / Fee (USD)',
                      'number',
                    )}
                    <Field label="What is this fee?" full>
                      <>
                        <div className="fee-note-chips" role="group" aria-label="Common fee types">
                          {['Booking fee', 'Card fee', 'Service fee', 'Agency fee', 'Other'].map(
                            (label) => (
                              <button
                                key={label}
                                type="button"
                                className={`btn small${
                                  String(v.additional_charge_note || '') === label
                                    ? ' primary'
                                    : ''
                                }`}
                                onClick={() => {
                                  change('additional_charge_note', label);
                                  if (
                                    label === 'Card fee' &&
                                    !(Number(v.additional_charge) > 0) &&
                                    Number(v.sale) > 0
                                  ) {
                                    const bps = Number(
                                      state.feeSettings?.customer_card_fee_bps ??
                                        DEFAULT_CUSTOMER_CARD_FEE_BPS,
                                    );
                                    const suggested = customerCardFeeCents(
                                      decimalUnits(String(v.sale)),
                                      bps,
                                    );
                                    if (suggested > 0)
                                      change('additional_charge', centsToUsdInput(suggested));
                                  }
                                }}
                              >
                                {label}
                              </button>
                            ),
                          )}
                        </div>
                        <input
                          aria-label="Extra fee note"
                          placeholder="e.g. Booking fee, service fee, or leave blank"
                          value={v.additional_charge_note ?? ''}
                          onChange={(e) => change('additional_charge_note', e.target.value)}
                        />
                      </>
                    </Field>
                  </>
                ) : (
                  <small className="note">Charge permission required to set an extra fee.</small>
                )}
              </details>
              <details
                className="optional-block full"
                open={
                  !!(
                    (typeof v.tax_amount === 'string' && v.tax_amount.trim()) ||
                    (typeof v.tax_amount === 'number' && Number.isFinite(v.tax_amount)) ||
                    (v.tax_bearer && v.tax_bearer !== 'Unknown')
                  )
                }
              >
                <OptionalSummary
                  title="Taxes & Fees"
                  hint="Optional part of customer price (e.g. sale excluding taxes) — blank stays Unknown"
                  filled={
                    [v.tax_amount, v.tax_bearer && v.tax_bearer !== 'Unknown' ? v.tax_bearer : '']
                      .filter(Boolean).length
                  }
                />
                <div className="form-grid">
                  {text('tax_amount', 'Taxes / Fees (USD)', 'number')}
                  {select(
                    'tax_bearer',
                    'Who paid the taxes?',
                    [
                      'Unknown',
                      ...(can('manage_funding') ? ['Padova'] : []),
                      'Customer',
                      'Seller',
                      'Included in Seller Price',
                    ],
                    undefined,
                    v.tax_bearer || 'Unknown',
                  )}
                  {usd(v.tax_amount) !== undefined && (
                    <details className="full">
                      <summary>Tax cost / customer recovery</summary>
                      <div className="form-grid">
                        {select(
                          'tax_economic_bearer',
                          'Who bears the tax cost?',
                          ['Unknown', 'Padova', 'Customer', 'Seller'],
                          undefined,
                          v.tax_economic_bearer || 'Unknown',
                        )}
                        {v.tax_economic_bearer === 'Customer' &&
                          text(
                            'tax_customer_recovery',
                            'Tax recovered within customer price (USD)',
                            'number',
                          )}
                        <small className="full">
                          Include any recovery in the customer price. This records the tax split; it
                          does not add another charge.
                        </small>
                      </div>
                    </details>
                  )}
                  {can('manage_funding') && v.tax_bearer === 'Padova' && (
                    <>
                      <Field label="Already included in a Padova payment above">
                        <input
                          type="checkbox"
                          checked={!!v.tax_included}
                          onChange={(e) => change('tax_included', e.target.checked)}
                        />
                      </Field>
                      {!v.tax_included && (
                        <>
                          {select(
                            'tax_method',
                            'Tax payment method',
                            mergePaymentMethodOptions([
                              ...(state.payments ?? []).map((p: R) => p.method),
                            ]),
                          )}
                          {v.tax_method === PAYMENT_METHOD_OTHER ||
                          v.tax_method === 'Other' ? (
                            <Field label="New tax payment method" required>
                              <input
                                aria-label="New tax payment method"
                                value={v.tax_method_custom ?? ''}
                                onChange={(e) => change('tax_method_custom', e.target.value)}
                                placeholder="e.g. Venmo"
                              />
                            </Field>
                          ) : null}
                          {entity(
                            'tax_account_id',
                            'Tax payment account',
                            'paymentAccounts',
                            'payment_account',
                            { kind: 'Card' },
                            undefined,
                            undefined,
                            (a) => accountSupports(a, v.tax_method),
                          )}
                        </>
                      )}
                    </>
                  )}
                  <small className="full">
                    Taxes paid directly by the customer or included in the seller price add no extra
                    Padova expense. Record a separate amount owed to a seller as another seller
                    component. Needed for sale-excluding-taxes extra income deals.
                  </small>
                </div>
              </details>
              <details
                className="optional-block full"
                open={!!v.referring_organization_id}
              >
                <OptionalSummary title="Referring organization (affiliate)" />
                {can('manage_commissions') ? (
                  <SearchableSelect
                    id="entry-referring_organization_id"
                    label="Referring organization (affiliate)"
                    value={v.referring_organization_id ?? ''}
                    placeholder="Select organization…"
                    options={[
                      {
                        value: '',
                        label: 'None',
                      },
                      ...(state.referralOrganizations ?? []).map((r: R) => ({
                        value: r.id,
                        label: `${r.name}${r.location ? ` · ${r.location}` : ''} · ${
                          r.terms?.calculation === 'fixed'
                            ? `fixed $${((Number(r.terms.fixed_amount) || 0) / 100).toFixed(2)}`
                            : `${((Number(r.terms?.rate_bps) || 0) / 100).toFixed(2)}% of ${r.terms?.percentage_basis ?? 'profit'}`
                        }`,
                      })),
                    ]}
                    onChange={(id) => change('referring_organization_id', id || '')}
                    emptyLabel="No matching organization"
                    hideCount
                  />
                ) : (
                  <small className="note">Commission permission required to set affiliate.</small>
                )}
              </details>
              <details
                className="optional-block full"
                open={
                  !!(
                    String(v.extra_income_label || '').trim() ||
                    String(v.extra_income_percent ?? '').trim() ||
                    String(v.extra_income_note || '').trim()
                  )
                }
              >
                <OptionalSummary
                  title="Extra income"
                  hint="Optional side deal (e.g. Marriott 10% cash) — blank stays Unknown"
                  filled={
                    [
                      v.extra_income_label,
                      v.extra_income_percent,
                      v.extra_income_note,
                    ].filter((x) => String(x ?? '').trim()).length
                  }
                />
                <Field label="Label" full>
                  <input
                    aria-label="Extra income label"
                    type="text"
                    placeholder="e.g. Marriott cash back"
                    value={v.extra_income_label ?? ''}
                    onChange={(e) => change('extra_income_label', e.target.value)}
                  />
                </Field>
                <Field label="Rate (%)">
                  <input
                    aria-label="Extra income percent"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    placeholder="10"
                    value={v.extra_income_percent ?? ''}
                    onChange={(e) => change('extra_income_percent', e.target.value)}
                  />
                </Field>
                <Field label="Of">
                  <select
                    aria-label="Extra income basis"
                    value={v.extra_income_basis || 'sale_ex_tax'}
                    onChange={(e) => change('extra_income_basis', e.target.value)}
                  >
                    {STANDING_DEAL_BASES.map((basis) => (
                      <option key={basis} value={basis}>
                        {basis === 'sale_ex_tax'
                          ? 'Stay price excluding taxes'
                          : 'Full customer sale'}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Note (optional)" full>
                  <textarea
                    aria-label="Extra income note"
                    rows={2}
                    placeholder="Optional — never invent an amount"
                    value={v.extra_income_note ?? ''}
                    onChange={(e) => change('extra_income_note', e.target.value)}
                  />
                </Field>
                <p className="full field-hint">
                  Seeds an expected Money Back line on save. Amount stays Incomplete when sale or
                  taxes needed for the basis are unknown. Customer standing deals still seed
                  separately.
                </p>
              </details>
            {howVis.showFhrHints ? (
              <details
                className="optional-block full"
                id="booking-fhr-more"
                open={bookingEntryFhrMoreShouldOpen(v)}
              >
                <OptionalSummary
                  title="Program rate (FHR)"
                  hint="Optional — FHR / Amex / similar; blank stays Unknown"
                  filled={
                    [v.program_rate_name, v.program_perks, v.program_benefit_gained].filter(
                      (x) => typeof x === 'string' && !!String(x).trim(),
                    ).length
                  }
                />
                <div className="form-grid">
                  <Field label="Program name (optional)">
                    <input
                      aria-label="Program name"
                      type="text"
                      placeholder="FHR"
                      value={v.program_rate_name ?? ''}
                      onChange={(e) => change('program_rate_name', e.target.value)}
                    />
                  </Field>
                  <Field label="Perks included (optional)" full>
                    <textarea
                      aria-label="Program perks"
                      rows={2}
                      placeholder="Breakfast, property credit, upgrade"
                      value={v.program_perks ?? ''}
                      onChange={(e) => change('program_perks', e.target.value)}
                    />
                  </Field>
                  <Field label="Amex credit / points gained (optional)" full>
                    <input
                      aria-label="Amex credit or points gained"
                      type="text"
                      placeholder="None — leave blank (info only, not income)"
                      value={v.program_benefit_gained ?? ''}
                      onChange={(e) => change('program_benefit_gained', e.target.value)}
                    />
                  </Field>
                  <p className="full field-hint">
                    Account used for the booking is under Booked Through (always someone
                    else&apos;s). Amex credit / points gained default to none and are never counted
                    as Padova income.
                  </p>
                </div>
              </details>
            ) : null}
            <details
              className="optional-block full"
              id="booking-held"
              open={bookingEntryHeldMoreShouldOpen(v)}
            >
              <OptionalSummary
                title="Held PNR"
                hint="Optional unpaid hold with ticketing deadline"
                filled={v.held_pnr || v.ticketing_deadline ? 1 : 0}
              />
              <div className="form-field full inline-checkbox-field">
                <label className="check-card">
                  <input
                    type="checkbox"
                    checked={!!v.held_pnr}
                    onChange={(e) => change('held_pnr', e.target.checked)}
                  />
                  <span className="check-card-body">
                    <span className="check-card-title">Hold this PNR (customer not paid yet)</span>
                    <small>
                      Status Held until paid and ticketed. Reminder before the deadline — no
                      auto-cancel.
                    </small>
                  </span>
                </label>
              </div>
              {v.held_pnr ? text('ticketing_deadline', 'Ticketing deadline', 'date', true) : null}
            </details>
            <details
              className="optional-block full"
              id="booking-summary"
              open={bookingEntryNotesMoreShouldOpen(v)}
            >
              <OptionalSummary
                title="Summary & notes"
                hint="Automatic summary and useful notes — leave collapsed when blank"
                filled={
                  [
                    v.summary_override ? 'edit' : '',
                    v.notes,
                    v.price_breakdown_note,
                  ].filter((x) => typeof x === 'string' && !!String(x).trim()).length
                }
              />
              <div className="full reservation-summary">
                <div className="summary-heading">
                  <label>Reservation summary · {v.summary_override ? 'Edited' : 'Automatic'}</label>
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => {
                      change('summary_override', !v.summary_override);
                      if (!v.summary_override)
                        change('reservation_summary', v.reservation_summary || derived.summary);
                    }}
                  >
                    {v.summary_override ? 'Reset to automatic' : 'Edit'}
                  </button>
                </div>
                {v.summary_override ? (
                  text('reservation_summary', 'Reservation summary', 'text', false, true)
                ) : (
                  <output>{derived.summary}</output>
                )}
              </div>
              <Field label="Booking notes (optional)" full>
                <textarea
                  aria-label="Booking notes"
                  rows={2}
                  placeholder="For example: Customer prefers aisle seats"
                  value={v.notes ?? ''}
                  onChange={(e) => change('notes', e.target.value)}
                />
              </Field>
              <Field label="Per-traveler / per-flight breakdown (optional)" full>
                <textarea
                  aria-label="Per-traveler or per-flight price breakdown"
                  rows={2}
                  placeholder="Optional note only — customer price stays one total"
                  value={v.price_breakdown_note ?? ''}
                  onChange={(e) => change('price_breakdown_note', e.target.value)}
                />
              </Field>
              <p className="full field-hint">
                One booking = one customer price. A per-traveler or per-flight split is a note
                only — never required, never invents dollars, and never shown on the list.
              </p>
            </details>
            <details
              className="optional-block full"
              open={
                !!(
                  String(v.document_label || '').trim() ||
                  String(v.document_url || '').trim() ||
                  String(v.document_note || '').trim()
                )
              }
            >
              <OptionalSummary
                title="Document link"
                hint="Optional itinerary / screenshot / PDF link — metadata only; blank stays Unknown"
                filled={
                  [
                    v.document_label,
                    v.document_url,
                    v.document_note,
                    v.document_kind && v.document_kind !== 'other' ? v.document_kind : '',
                  ].filter((x) => String(x || '').trim()).length
                }
              />
              <Field label="Label" full>
                <input
                  aria-label="Document label"
                  type="text"
                  placeholder="e.g. United eTicket, hotel confirmation screenshot"
                  value={v.document_label ?? ''}
                  onChange={(e) => change('document_label', e.target.value)}
                />
              </Field>
              <Field label="Kind">
                <select
                  aria-label="Document kind"
                  value={v.document_kind || 'other'}
                  onChange={(e) => change('document_kind', e.target.value)}
                >
                  {BOOKING_DOCUMENT_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {bookingDocumentKindLabel(kind)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Link URL (optional)" full>
                <input
                  aria-label="Document URL"
                  type="url"
                  placeholder="https://…"
                  value={v.document_url ?? ''}
                  onChange={(e) => change('document_url', e.target.value)}
                />
              </Field>
              <Field label="Note (optional)" full>
                <textarea
                  aria-label="Document note"
                  rows={2}
                  placeholder="Where this came from — never invent a file"
                  value={v.document_note ?? ''}
                  onChange={(e) => change('document_note', e.target.value)}
                />
              </Field>
              <Field label="Date (optional)">
                <input
                  aria-label="Document date"
                  type="date"
                  value={v.document_added_on ?? ''}
                  onChange={(e) => change('document_added_on', e.target.value)}
                />
              </Field>
              <p className="full field-hint">
                Saves with the booking as a document link. Add more links later from the booking
                page. No binary upload in v1.
              </p>
            </details>
              </details>
            </section>
            ) : null}
          </div>
          {!pageMode ? (
            <p className={recoveryAvailable ? 'muted' : 'form-error'} role="status">
              {recoveryAvailable
                ? 'Draft saved on this browser'
                : 'Automatic browser recovery is unavailable. Keep this page open or save a draft before leaving.'}
            </p>
          ) : null}
          </>
          )}
        </div>
        <div className={mockCard ? 'modal-footer booking-mock-footer' : 'modal-footer'}>
          {/* Simple only — Expand matches mock Expanded (Cancel + Save, no calc strip). */}
          {mockCard && !pageExpand ? (
            <div className="booking-mock-calc" aria-live="polite">
              <div className="booking-mock-calc-profit">
                <div className="booking-mock-calc-label">
                  Profit (calculated)
                  {draftProfit.status === 'ok' ? (
                    <span className="profit-badge is-estimated">Estimated</span>
                  ) : null}
                  {draftProfit.status === 'incomplete' ? (
                    <span className="profit-badge is-needs-info">Needs info</span>
                  ) : null}
                </div>
                <div
                  className={
                    draftProfit.status === 'incomplete'
                      ? 'booking-mock-calc-value is-incomplete'
                      : draftProfit.profit_cents != null && draftProfit.profit_cents < 0
                        ? 'booking-mock-calc-value is-loss'
                        : 'booking-mock-calc-value is-ok'
                  }
                >
                  {/* SAMPLE: value “Incomplete” + Needs info badge (not “Incomplete – needs info” twice). */}
                  {draftProfit.status === 'incomplete'
                    ? 'Incomplete'
                    : dollars(draftProfit.profit_cents ?? 0)}
                </div>
                {/* PDF #2: short line list under Profit (Sale · costs · credits / missing). */}
                <BookingProfitBreakdown draftProfit={draftProfit} dollars={dollars} />
              </div>
              <div>
                <div className="booking-mock-calc-label">Balance owed (calculated)</div>
                <div
                  className={
                    baseSale == null
                      ? 'booking-mock-calc-value is-incomplete'
                      : paidExceedsSale
                        ? 'booking-mock-calc-value is-warn'
                        : total - received > 0
                          ? 'booking-mock-calc-value is-warn'
                          : 'booking-mock-calc-value is-ok'
                  }
                >
                  {/* G9: when Sale is known, always show Sale − paid (never bare Incomplete). */}
                  {baseSale == null
                    ? 'Incomplete'
                    : paidExceedsSale
                      ? `Credit ${dollars(received - total)}`
                      : dollars(total - received)}
                </div>
              </div>
            </div>
          ) : null}
          <div className="modal-footer-actions">
          {isRevise ? (
            <>
              <button
                type="button"
                className="btn"
                onClick={() => void closeBooking()}
                disabled={busy && !readingPasteFile}
              >
                {readingPasteFile ? 'Stop reading' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="btn primary"
                disabled={
                  busy ||
                  !!dateOrderIssue ||
                  travelStartPast ||
                  travelEndPast ||
                  !!livePastePreview.reservationBlock
                }
                title={
                  livePastePreview.reservationBlock
                    ? 'Blocked until this looks like a real booking confirmation'
                    : travelStartPast || travelEndPast
                      ? 'Travel dates cannot be in the past'
                      : paidExceedsSale
                        ? paidExceedsMessage
                        : undefined
                }
              >
                {busy ? 'Saving…' : 'Save'}
              </button>
            </>
          ) : (
            <>
          {!pageMode ? (
          <button
            type="button"
            className="btn discard-draft"
            disabled={busy}
              onClick={async () => {
                const ok = await askConfirm({
                  title: 'Discard draft?',
                  message: 'Clear this unfinished booking draft?',
                  confirmLabel: 'Discard',
                  cancelLabel: 'Cancel',
                  tone: 'danger',
                });
                if (!ok) return;
              recoveryFinished.current = true;
              clearBookingRecovery(state.actor.id);
              onClose();
            }}
          >
            Discard draft
          </button>
          ) : null}
          <button
            type="button"
            className="btn"
            onClick={() => void closeBooking()}
            disabled={busy && !readingPasteFile}
          >
            {readingPasteFile ? 'Stop reading' : 'Cancel'}
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                if (hasUnsavedTicketing())
                  throw new Error(
                    'Save the edited traveler details to their profiles before saving the draft.',
                  );
                if (!onInlineCommand) throw new Error('Draft save unavailable');
                await onInlineCommand(
                  'booking_draft',
                  {
                    title: v.route || v.reservation_summary || `${v.product} draft`,
                    entry: { ...v, components, pending_traveler: traveler },
                  },
                  crypto.randomUUID(),
                );
                  recoveryFinished.current = true;
                  clearBookingRecovery(state.actor.id);
                onClose();
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Draft save failed');
              } finally {
                setBusy(false);
              }
            }}
          >
            Save Draft
          </button>
          {mockCard ? (
            <>
              <button
                type="button"
                className="btn"
                disabled={
                  busy ||
                  !!dateOrderIssue ||
                  travelStartPast ||
                  travelEndPast ||
                  !!livePastePreview.reservationBlock
                }
                title={
                  livePastePreview.reservationBlock
                    ? 'Blocked until this looks like a real booking confirmation'
                    : travelStartPast || travelEndPast
                      ? 'Travel dates cannot be in the past'
                      : paidExceedsSale
                        ? paidExceedsMessage
                        : undefined
                }
                onClick={() => {
                  openAfterSaveRef.current = false;
                  void save();
                }}
              >
                {busy ? 'Saving…' : 'Save and go to Bookings'}
              </button>
              <button
                type="submit"
                className="btn primary"
                disabled={
                  busy ||
                  !!dateOrderIssue ||
                  travelStartPast ||
                  travelEndPast ||
                  !!livePastePreview.reservationBlock
                }
                title={
                  livePastePreview.reservationBlock
                    ? 'Blocked until this looks like a real booking confirmation'
                    : paidExceedsSale
                      ? paidExceedsMessage
                      : undefined
                }
              >
                {busy ? 'Saving…' : 'Save'}
              </button>
            </>
          ) : (
            <button
              className="btn primary"
              disabled={busy || !!dateOrderIssue || !!livePastePreview.reservationBlock}
              title={
                livePastePreview.reservationBlock
                  ? 'Blocked until this looks like a real booking confirmation'
                  : undefined
              }
            >
            {busy ? 'Saving…' : 'Save Booking'}
          </button>
          )}
            </>
          )}
          </div>
        </div>
      </form>
  );

  if (moduleMode) {
    return (
      <div className="booking-entry-module-backdrop">
        <div className="booking-entry-module">
          {entryForm}
          {confirmDialog}
        </div>
      </div>
    );
  }

  if (pageMode) {
    return (
      <div className="booking-entry-page-shell">
        {entryForm}
        {confirmDialog}
      </div>
    );
  }

  return (
    <div className="modal-backdrop">
      {entryForm}
      {confirmDialog}
    </div>
  );
}
