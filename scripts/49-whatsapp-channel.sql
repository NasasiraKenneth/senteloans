-- WhatsApp Channel database schema supporting BOTH:
--   1) Own WABA (direct Meta WhatsApp Cloud API)
--   2) Service API / BSP (Twilio, Infobip, 360dialog, Africa's Talking, Custom HTTP)
-- Also adds whatsapp_enabled to notification_preferences and delivery-receipt tracking
-- indexes on channel_delivery_logs for async webhook status updates (sent -> delivered -> read / failed).
-- Safe to re-run (idempotent for `npm run db:migrate`).

CREATE TABLE IF NOT EXISTS whatsapp_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,

  -- Connection mode: 'own_waba' (Meta Cloud API) or 'service_api' (BSP / Gateway)
  mode VARCHAR(20) NOT NULL DEFAULT 'own_waba',
  -- Provider: 'meta_cloud' | 'twilio' | 'infobip' | '360dialog' | 'africastalking' | 'custom_http'
  provider VARCHAR(40) NOT NULL DEFAULT 'meta_cloud',

  -- Own WABA (Meta WhatsApp Cloud API) credentials
  phone_number_id VARCHAR(120),
  waba_id VARCHAR(120),
  api_version VARCHAR(20) NOT NULL DEFAULT 'v21.0',
  access_token TEXT, -- AES-256-GCM encrypted
  app_secret TEXT, -- AES-256-GCM encrypted (for X-Hub-Signature-256 verification)
  webhook_verify_token VARCHAR(255),

  -- Service API / BSP credentials
  account_sid VARCHAR(255), -- Twilio Account SID / Africa's Talking username / account ID
  api_key TEXT, -- AES-256-GCM encrypted (Auth Token / Infobip API Key / D360-API-KEY / Bearer token)
  sender_number VARCHAR(64), -- e.g. +256700000000 or whatsapp:+14155238886
  api_base_url VARCHAR(500), -- Infobip regional base URL or Custom HTTP endpoint

  -- Shared delivery & template configuration
  default_language VARCHAR(20) NOT NULL DEFAULT 'en_US',
  default_country_code VARCHAR(10) NOT NULL DEFAULT '+256',
  template_map JSONB NOT NULL DEFAULT '{}'::jsonb,
  triggers JSONB NOT NULL DEFAULT '{}'::jsonb,

  is_active BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uk_whatsapp_settings_branch UNIQUE (branch_id),
  CONSTRAINT chk_whatsapp_settings_mode CHECK (mode IN ('own_waba', 'service_api'))
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_settings_institution
  ON whatsapp_settings (institution_id);

CREATE INDEX IF NOT EXISTS idx_whatsapp_settings_phone_number_id
  ON whatsapp_settings (phone_number_id)
  WHERE phone_number_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_whatsapp_settings_verify_token
  ON whatsapp_settings (webhook_verify_token)
  WHERE webhook_verify_token IS NOT NULL;

ALTER TABLE whatsapp_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS whatsapp_settings_select ON whatsapp_settings;
CREATE POLICY whatsapp_settings_select ON whatsapp_settings
  FOR SELECT
  USING (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );

DROP POLICY IF EXISTS whatsapp_settings_insert ON whatsapp_settings;
CREATE POLICY whatsapp_settings_insert ON whatsapp_settings
  FOR INSERT
  WITH CHECK (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );

DROP POLICY IF EXISTS whatsapp_settings_update ON whatsapp_settings;
CREATE POLICY whatsapp_settings_update ON whatsapp_settings
  FOR UPDATE
  USING (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  )
  WITH CHECK (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );

DROP POLICY IF EXISTS whatsapp_settings_delete ON whatsapp_settings;
CREATE POLICY whatsapp_settings_delete ON whatsapp_settings
  FOR DELETE
  USING (
    COALESCE(app.current_role(), '') = 'system_admin'
    OR institution_id = COALESCE(app.current_institution_id(), get_current_institution_id())
  );

-- Add whatsapp_enabled opt-in flag to user notification preferences
ALTER TABLE notification_preferences
  ADD COLUMN IF NOT EXISTS whatsapp_enabled BOOLEAN DEFAULT false;

-- Support async webhook delivery receipt updates on channel_delivery_logs
ALTER TABLE channel_delivery_logs
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_channel_delivery_logs_provider_msg
  ON channel_delivery_logs (provider_message_id)
  WHERE provider_message_id IS NOT NULL;
