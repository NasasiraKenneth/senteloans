-- Email channel enhancements:
-- 1) Add Mailgun region support ('us' | 'eu') to email_settings.
-- 2) Create email_delivery_logs table for delivery observability in Settings -> Channels -> Email.
-- Safe to re-run (idempotent for `npm run db:migrate`).

ALTER TABLE email_settings
  ADD COLUMN IF NOT EXISTS mailgun_region VARCHAR(10) NOT NULL DEFAULT 'us';

CREATE TABLE IF NOT EXISTS email_delivery_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  recipient_email VARCHAR(255) NOT NULL,
  subject VARCHAR(500) NOT NULL,
  template VARCHAR(120),
  provider VARCHAR(40),
  status VARCHAR(20) NOT NULL, -- 'sent' | 'failed' | 'skipped'
  provider_message_id VARCHAR(255),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_delivery_logs_branch_created
  ON email_delivery_logs (branch_id, created_at DESC);

ALTER TABLE email_delivery_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_delivery_logs_select ON email_delivery_logs;
CREATE POLICY email_delivery_logs_select ON email_delivery_logs
  FOR SELECT
  USING (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );

DROP POLICY IF EXISTS email_delivery_logs_insert ON email_delivery_logs;
CREATE POLICY email_delivery_logs_insert ON email_delivery_logs
  FOR INSERT
  WITH CHECK (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );
