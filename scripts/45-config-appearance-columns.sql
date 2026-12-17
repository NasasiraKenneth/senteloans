-- Add branch-level appearance settings columns to `config`.
-- Safe to re-run (idempotent for `npm run db:migrate`).

ALTER TABLE config
  ADD COLUMN IF NOT EXISTS theme_mode VARCHAR(20) NOT NULL DEFAULT 'light',
  ADD COLUMN IF NOT EXISTS accent_color VARCHAR(20) NOT NULL DEFAULT 'orange',
  ADD COLUMN IF NOT EXISTS compact_tables VARCHAR(10) NOT NULL DEFAULT 'false',
  ADD COLUMN IF NOT EXISTS reduced_motion VARCHAR(10) NOT NULL DEFAULT 'false';
