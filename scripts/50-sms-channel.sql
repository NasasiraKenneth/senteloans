-- SMS Channel database schema supporting:
--   Africa's Talking, EgoSMS (Uganda), Twilio SMS, Infobip, Termii, and Custom HTTP gateways.
-- Branch-scoped with RLS and AES-256-GCM encrypted credentials.
-- Safe to re-run (idempotent for `npm run db:migrate`).

CREATE TABLE IF NOT EXISTS sms_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,

  -- Provider: 'africastalking' | 'egosms' | 'twilio' | 'infobip' | 'termii' | 'custom'
  provider VARCHAR(40) NOT NULL DEFAULT 'africastalking',
  -- Environment: 'sandbox' | 'production'
  environment VARCHAR(20) NOT NULL DEFAULT 'sandbox',

  -- Provider credentials & sender configuration
  sender_id VARCHAR(64), -- Alphanumeric Sender ID (<=11 chars) or E.164 phone number (Twilio/Infobip)
  username VARCHAR(255), -- Account username / Twilio Account SID
  api_key TEXT, -- AES-256-GCM encrypted (API Key / Auth Token / EgoSMS Password / Bearer Token)
  api_base_url VARCHAR(500), -- Infobip base URL or Custom HTTP endpoint URL

  -- Normalization & automation preferences
  default_country_code VARCHAR(10) NOT NULL DEFAULT '+256',
  triggers JSONB NOT NULL DEFAULT '{}'::jsonb,

  is_active BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uk_sms_settings_branch UNIQUE (branch_id),
  CONSTRAINT chk_sms_settings_env CHECK (environment IN ('sandbox', 'production'))
);

CREATE INDEX IF NOT EXISTS idx_sms_settings_institution
  ON sms_settings (institution_id);

ALTER TABLE sms_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sms_settings_select ON sms_settings;
CREATE POLICY sms_settings_select ON sms_settings
  FOR SELECT
  USING (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );

DROP POLICY IF EXISTS sms_settings_insert ON sms_settings;
CREATE POLICY sms_settings_insert ON sms_settings
  FOR INSERT
  WITH CHECK (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );

DROP POLICY IF EXISTS sms_settings_update ON sms_settings;
CREATE POLICY sms_settings_update ON sms_settings
  FOR UPDATE
  USING (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  )
  WITH CHECK (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );

DROP POLICY IF EXISTS sms_settings_delete ON sms_settings;
CREATE POLICY sms_settings_delete ON sms_settings
  FOR DELETE
  USING (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );
