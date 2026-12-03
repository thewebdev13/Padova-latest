-- Plan Later: QA Report a problem — issue status (additive; QA synthetic only).
-- Owner-reviewed apply on Padova QA synthetic beta. Production LOCKED / never apply here.

ALTER TABLE padova.qa_issues
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Open';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'qa_issues_status_check'
      AND conrelid = 'padova.qa_issues'::regclass
  ) THEN
    ALTER TABLE padova.qa_issues
      ADD CONSTRAINT qa_issues_status_check
      CHECK (status IN ('Open', 'Looking', 'Fixed', 'Won''t fix'));
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE ON padova.qa_issues TO padova_app_server;

DROP POLICY IF EXISTS qa_issue_server_update ON padova.qa_issues;
CREATE POLICY qa_issue_server_update ON padova.qa_issues
  FOR UPDATE TO padova_app_server USING (true) WITH CHECK (true);

INSERT INTO padova.schema_migrations(id)
  VALUES ('20261127_qa_issue_status')
  ON CONFLICT DO NOTHING;
