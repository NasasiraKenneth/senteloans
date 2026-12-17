-- Unified multi-channel delivery logs (Email, SMS, WhatsApp) + Reports permissions.
-- Moves channel delivery observability from Settings -> Channels into Reports -> Channel Logs.
-- Safe to re-run (idempotent for `npm run db:migrate`).

CREATE TABLE IF NOT EXISTS channel_delivery_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  channel VARCHAR(20) NOT NULL DEFAULT 'email', -- 'email' | 'sms' | 'whatsapp'
  recipient VARCHAR(255) NOT NULL,
  subject VARCHAR(500),
  template VARCHAR(120),
  provider VARCHAR(40),
  status VARCHAR(20) NOT NULL, -- 'sent' | 'failed' | 'skipped'
  provider_message_id VARCHAR(255),
  error_message TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_channel_delivery_logs_branch_created
  ON channel_delivery_logs (branch_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_channel_delivery_logs_inst_channel_created
  ON channel_delivery_logs (institution_id, channel, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_channel_delivery_logs_inst_status_created
  ON channel_delivery_logs (institution_id, status, created_at DESC);

ALTER TABLE channel_delivery_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS channel_delivery_logs_select ON channel_delivery_logs;
CREATE POLICY channel_delivery_logs_select ON channel_delivery_logs
  FOR SELECT
  USING (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );

DROP POLICY IF EXISTS channel_delivery_logs_insert ON channel_delivery_logs;
CREATE POLICY channel_delivery_logs_insert ON channel_delivery_logs
  FOR INSERT
  WITH CHECK (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );

-- Migrate any existing rows from email_delivery_logs and drop the legacy email-only table
DO $$
BEGIN
  IF to_regclass('public.email_delivery_logs') IS NOT NULL THEN
    INSERT INTO channel_delivery_logs (
      id, institution_id, branch_id, channel, recipient, subject,
      template, provider, status, provider_message_id, error_message, created_at
    )
    SELECT
      id, institution_id, branch_id, 'email', recipient_email, subject,
      template, provider, status, provider_message_id, error_message, created_at
    FROM email_delivery_logs
    ON CONFLICT (id) DO NOTHING;

    DROP TABLE email_delivery_logs;
  END IF;
END $$;

-- Seed report & navigation permissions for Channel Logs
INSERT INTO permissions (name, module)
VALUES
  ('generate_channel_reports', 'reports'),
  ('nav_report_channels', 'navigation')
ON CONFLICT (name) DO UPDATE SET module = EXCLUDED.module;

-- Backfill both permissions for branch Admin roles on existing branches
INSERT INTO role_permissions (branch_id, role_id, permission_id)
SELECT b.id, r.id, p.id
FROM branches b
CROSS JOIN roles r
JOIN permissions p ON p.name IN ('generate_channel_reports', 'nav_report_channels')
WHERE r.name = 'Admin'
ON CONFLICT (branch_id, role_id, permission_id) DO NOTHING;
