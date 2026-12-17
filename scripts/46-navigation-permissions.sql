-- Add explicit database-driven navigation permissions (including all sidebar submenus)
-- under module = 'navigation' so sidebar visibility is managed directly in
-- Settings -> Roles & Permissions.
-- Safe to re-run (idempotent for `npm run db:migrate`).

INSERT INTO permissions (name, module)
VALUES
  ('nav_dashboard', 'navigation'),
  ('nav_staff', 'navigation'),
  ('nav_members', 'navigation'),
  ('nav_third_party_agents', 'navigation'),
  ('nav_loans', 'navigation'),
  ('nav_sacco_loans', 'navigation'),
  ('nav_loan_products', 'navigation'),
  ('nav_savings', 'navigation'),
  ('nav_savings_account_types', 'navigation'),
  ('nav_investments', 'navigation'),
  ('nav_transactions', 'navigation'),
  ('nav_invoices', 'navigation'),
  ('nav_finances', 'navigation'),
  ('nav_expenses', 'navigation'),
  ('nav_reports', 'navigation'),
  ('nav_report_loans', 'navigation'),
  ('nav_report_savings', 'navigation'),
  ('nav_report_shares', 'navigation'),
  ('nav_report_statements', 'navigation'),
  ('nav_report_sacco_loans', 'navigation'),
  ('nav_report_invoices', 'navigation'),
  ('nav_report_staff_audit', 'navigation'),
  ('nav_report_financial', 'navigation'),
  ('nav_report_treasury', 'navigation'),
  ('nav_chats', 'navigation'),
  ('nav_settings', 'navigation')
ON CONFLICT (name) DO UPDATE
  SET module = EXCLUDED.module;

-- 1) Grant all navigation permissions to Admin on every branch.
INSERT INTO role_permissions (branch_id, role_id, permission_id)
SELECT b.id, r.id, p.id
FROM branches b
JOIN roles r ON r.name = 'Admin'
JOIN permissions p ON p.module = 'navigation'
ON CONFLICT (branch_id, role_id, permission_id) DO NOTHING;

-- 2) Grant nav_dashboard to all branch roles by default.
INSERT INTO role_permissions (branch_id, role_id, permission_id)
SELECT b.id, r.id, p.id
FROM branches b
JOIN roles r ON r.name NOT IN ('Super Admin', 'System Admin')
JOIN permissions p ON p.name = 'nav_dashboard'
ON CONFLICT (branch_id, role_id, permission_id) DO NOTHING;

-- 3) Backfill non-Admin role navigation & submenu permissions from existing grants
--    so no existing role loses sidebar items upon upgrading.
WITH nav_backfill(source_permission, nav_permission) AS (
  VALUES
    ('view_users', 'nav_staff'),
    ('view_members', 'nav_members'),
    ('view_third_party_agents', 'nav_third_party_agents'),
    ('view_loans', 'nav_loans'),
    ('view_sacco_loans', 'nav_sacco_loans'),
    ('view_loan_products', 'nav_loan_products'),
    ('view_savings', 'nav_savings'),
    ('view_savings', 'nav_savings_account_types'),
    ('view_investments', 'nav_investments'),
    ('view_transactions', 'nav_transactions'),
    ('view_invoices', 'nav_invoices'),
    ('view_bank_accouts', 'nav_finances'),
    ('view_grants', 'nav_finances'),
    ('view_unclaimed_deposits', 'nav_finances'),
    ('view_expenses', 'nav_expenses'),
    ('view_chats', 'nav_chats'),
    -- Reports parent menu
    ('view_loans', 'nav_reports'),
    ('view_savings', 'nav_reports'),
    ('view_invoices', 'nav_reports'),
    ('view_sacco_loans', 'nav_reports'),
    ('view_investment_reports', 'nav_reports'),
    ('view_transactions', 'nav_reports'),
    ('generate_loan_reports', 'nav_reports'),
    ('generate_financial_reports', 'nav_reports'),
    ('generate_statement_reports', 'nav_reports'),
    -- Reports submenu items
    ('view_loans', 'nav_report_loans'),
    ('generate_loan_reports', 'nav_report_loans'),
    ('view_savings', 'nav_report_savings'),
    ('nav_reports', 'nav_report_shares'),
    ('generate_share_reports', 'nav_report_shares'),
    ('nav_reports', 'nav_report_statements'),
    ('generate_statement_reports', 'nav_report_statements'),
    ('view_sacco_loans', 'nav_report_sacco_loans'),
    ('generate_sacco_loan_reports', 'nav_report_sacco_loans'),
    ('view_invoices', 'nav_report_invoices'),
    ('generate_invoice_reports', 'nav_report_invoices'),
    ('view_users', 'nav_report_staff_audit'),
    ('generate_staff_audit_reports', 'nav_report_staff_audit'),
    ('view_bank_accouts', 'nav_report_financial'),
    ('view_grants', 'nav_report_financial'),
    ('view_unclaimed_deposits', 'nav_report_financial'),
    ('generate_financial_reports', 'nav_report_financial'),
    ('view_bank_accouts', 'nav_report_treasury'),
    ('view_grants', 'nav_report_treasury'),
    ('view_unclaimed_deposits', 'nav_report_treasury'),
    ('generate_treasury_reports', 'nav_report_treasury'),
    -- Settings
    ('edit_loan_policies', 'nav_settings'),
    ('edit_membership_policies', 'nav_settings'),
    ('edit_invoice_policies', 'nav_settings'),
    ('edit_share_policies', 'nav_settings'),
    ('edit_branch_financial_info', 'nav_settings'),
    ('edit_institution_info', 'nav_settings'),
    ('edit_branch_info', 'nav_settings'),
    ('edit_role_permissions', 'nav_settings')
)
INSERT INTO role_permissions (branch_id, role_id, permission_id)
SELECT DISTINCT
  rp.branch_id,
  rp.role_id,
  np.id
FROM role_permissions rp
JOIN permissions sp ON sp.id = rp.permission_id
JOIN nav_backfill nb ON nb.source_permission = sp.name
JOIN permissions np ON np.name = nb.nav_permission
ON CONFLICT (branch_id, role_id, permission_id) DO NOTHING;
