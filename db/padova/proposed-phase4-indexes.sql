-- Phase 4 read-path indexes for /api/state (padova schema). Additive, non-destructive.
-- Owner-approved for QA.
--
-- IMPORTANT: padova.app_* command/charge/note/allocation names are VIEWS.
-- Indexes must target base tables (command_context, charges, notes, commission_allocations).
-- Supabase SQL Editor: no CONCURRENTLY (transaction wrapper → 25001).

-- 1) Commands by kind (revise_asset batch, travel/fulfillment history)
--    app_commands = command_context LEFT JOIN requests
CREATE INDEX IF NOT EXISTS command_context_kind_created_idx
  ON padova.command_context (kind, created_at, id);

-- 2) revise_asset lookup by payload asset_id
CREATE INDEX IF NOT EXISTS command_context_revise_asset_id_idx
  ON padova.command_context ((payload->>'asset_id'))
  WHERE kind = 'revise_asset';

-- 3) Charges by booking (card-fee aggregate on list snapshot)
--    app_charges → padova.charges (amount is native decimal; >0 still valid)
CREATE INDEX IF NOT EXISTS charges_booking_amount_idx
  ON padova.charges (booking_id)
  WHERE amount > 0;

-- 4) Booking notes search aggregate
--    app_notes.record_type/record_id are COALESCE projections over notes
CREATE INDEX IF NOT EXISTS notes_booking_id_idx
  ON padova.notes (booking_id)
  WHERE booking_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS notes_app_record_booking_idx
  ON padova.notes (app_record_type, app_record_id)
  WHERE app_record_type = 'booking';

-- 5) Commission allocations by commission (received_commission rollup)
--    app_commission_allocations → padova.commission_allocations
CREATE INDEX IF NOT EXISTS commission_allocations_commission_idx
  ON padova.commission_allocations (commission_id);

-- Verify:
-- SELECT indexname, tablename FROM pg_indexes
-- WHERE schemaname = 'padova'
--   AND indexname IN (
--     'command_context_kind_created_idx',
--     'command_context_revise_asset_id_idx',
--     'charges_booking_amount_idx',
--     'notes_booking_id_idx',
--     'notes_app_record_booking_idx',
--     'commission_allocations_commission_idx'
--   )
-- ORDER BY 1;
