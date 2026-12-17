-- Phase 3: RBAC and users seed
-- Seeds roles, permissions, staff/manager role_permissions, and users with role_id.
-- Admin gets full branch-scoped permission catalog; Super Admin access is role-driven by app/RLS.

-- 1) Seed role catalog


INSERT INTO roles (name, description)
VALUES
  ('Manager', 'Department manager'),
  ('Loan Officer', 'Loan processing and member loan support'),
  ('Teller', 'Cash and front desk transactions'),
  ('Consultant', 'Advisory and support access'),
  ('Treasurer', 'Treasury and cash management'),
  ('Credit Officer', 'Credit appraisal and monitoring'),
  ('Accountant', 'Accounting and reconciliation'),
  ('Admin', 'Institution branch system management'),
  ('Super Admin', 'Full institution system access that is (All branches of an institution)')
ON CONFLICT (name) DO NOTHING;

-- 2) Seed permission catalog
INSERT INTO permissions (name, module)
VALUES
  ('edit_loan_policies', 'settings'),
  ('edit_membership_policies', 'settings'),
  ('edit_invoice_policies', 'settings'),
  ('edit_share_policies', 'settings'),
  ('edit_loan_policies', 'settings'),
  ('edit_branch_info', 'settings'),
  ('edit_branch_financial_info', 'settings'),
  ('edit_institution_info', 'settings'),
  ('edit_role_permissions', 'settings'),
  ('view_users', 'users'),
  ('create_user', 'users'),
  ('edit_user', 'users'),
  ('edit_daily_report', 'finances'),
  ('view_bank_accouts', 'finances'),
  ('add_bank_account', 'finances'),
  ('edit_bank_account', 'finances'),
  ('edit_bank_amount', 'finances'),
  ('view_grants', 'finances'),
  ('add_grant', 'finances'),
  ('edit_grant', 'finances'),
  ('edit_grant_amount', 'finances'),
  ('view_unclaimed_deposits', 'finances'),
  ('add_unclaimed_deposit', 'finances'),
  ('edit_unclaimed_deposit', 'finances'),
  ('view_members', 'members'),
  ('edit_member', 'members'),
  ('edit_membership_fee', 'members'),
  ('edit_opening_savings', 'members'),
  ('edit_opening_loans', 'members'),
  ('edit_shares', 'members'),
  ('edit_kyc', 'members'),
  ('create_member', 'members'),
  ('create_third_party_agent', 'third_party_agents'),
  ('edit_third_party_agent', 'third_party_agents'),
  ('view_third_party_agents', 'third_party_agents'),
  ('view_account', 'savings'),
  ('add_account', 'savings'),
  ('edit_account', 'savings'),
  ('generate_account_statements', 'savings'),
  ('view_savings', 'savings'),
  ('view_account', 'savings'),
  ('view_loans', 'loans'),
  ('approve_loan', 'loans'),
  ('review_loan', 'loans'),
  ('create_loan', 'loans'),
  ('disburse_loan', 'loans'),
  ('record_payment', 'loans'),
  ('sell_loan', 'loans'),
  ('review_eligibilities', 'loans'),
  ('reject_loan', 'loans'),
  ('close_loan', 'loans'),
  ('view_expenses', 'expenses'),
  ('create_expense', 'expenses'),
  ('edit_expense', 'expenses'),
  ('view_expense', 'expenses'),
  ('edit_expense_status', 'expenses'),
  ('record_cashflow', 'expenses'),
  ('add_expense_funding', 'expenses'),
  ('edit_expense_funding', 'expenses'),
  ('delete_expense_funding', 'expenses'),
  ('edit_cashflow', 'expenses'),
  ('edit_cashflow_status', 'expenses'),
  ('download_expense', 'expenses'),
  ('view_loan_products', 'loan_products'),
  ('create_loan_product', 'loan_products'),
  ('edit_loan_product', 'loan_products'),
  ('create_sacco_loan', 'sacco_loans'),
  ('approve_sacco_loan', 'sacco_loans'),
  ('activate_sacco_loan', 'sacco_loans'),
  ('reject_sacco_loan', 'sacco_loans'),
  ('view_sacco_loan', 'sacco_loans'),
  ('view_sacco_loans', 'sacco_loans'),
  ('disburse_sacco_loan', 'sacco_loans'),
  ('record_sacco_loan_payment', 'sacco_loans'),
  ('view_transactions', 'transactions'),
  ('view_transaction', 'transactions'),
  ('create_transaction', 'transactions'),
  ('edit_transaction_status', 'transactions'),
  ('add_investment', 'investments'),
  ('edit_investment', 'investments'),
  ('view_investments', 'investments'),
  ('record_cashflow', 'investments'),
  ('record_monthly_report', 'investments'),
  ('edit_investment_funding', 'investments'),
  ('edit_investment_status', 'investments'),
  ('view_investment_reports', 'investment_reports'),
  ('download_investment_report', 'investment_reports'),
  ('view_invoices', 'invoices'),
  ('add_invoice', 'invoices'),
  ('edit_invoice', 'invoices'),
  ('send_invoice', 'invoices'),
  ('edit_invoice_status', 'invoices'),
  ('download_invoice', 'invoices'),
  ('generate_staff_audit_reports', 'reports'),
  ('generate_invoice_reports', 'reports'),
  ('generate_investment_reports', 'reports'),
  ('generate_treasury_reports', 'reports'),
  ('generate_financial_reports', 'reports'),
  ('generate_statement_reports', 'reports'),
  ('generate_share_reports', 'reports'),
  ('generate_loan_reports', 'reports'),
  ('generate_balance_sheets', 'reports'),
  ('generate_sacco_loan_reports', 'reports'),
  ('generate_channel_reports', 'reports'),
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
  ('nav_report_channels', 'navigation'),
  ('nav_chats', 'navigation'),
  ('nav_settings', 'navigation')
ON CONFLICT (name) DO NOTHING;

-- 3) Seed role permissions
WITH role_permission_map(role_name, permission_name) AS (
  VALUES
    -- Loan Officer
    ('Loan Officer', 'view_users'),
    ('Loan Officer', 'view_members'),
    ('Loan Officer', 'edit_kyc'),
    ('Loan Officer', 'view_third_party_agents'),
    ('Loan Officer', 'view_savings'),
    ('Loan Officer', 'view_account'),
    ('Loan Officer', 'view_loans'),
    ('Loan Officer', 'view_loan_products'),
    ('Loan Officer', 'view_transactions'),
    ('Loan Officer', 'create_transaction'),
    ('Loan Officer', 'record_payment'),

    -- Manager
    ('Manager', 'view_users'),
    ('Manager', 'create_user'),
    ('Manager', 'edit_user'),
    ('Manager', 'view_members'),
    ('Manager', 'create_member'),
    ('Manager', 'edit_member'),
    ('Manager', 'edit_kyc'),
    ('Manager', 'edit_membership_fee'),
    ('Manager', 'edit_opening_savings'),
    ('Manager', 'edit_opening_loans'),
    ('Manager', 'edit_shares'),
    ('Manager', 'view_third_party_agents'),
    ('Manager', 'create_third_party_agent'),
    ('Manager', 'edit_third_party_agent'),
    ('Manager', 'view_savings'),
    ('Manager', 'view_account'),
    ('Manager', 'view_loans'),
    ('Manager', 'review_loan'),
    ('Manager', 'create_loan'),
    ('Manager', 'approve_loan'),
    ('Manager', 'disburse_loan'),
    ('Manager', 'record_payment'),
    ('Manager', 'sell_loan'),
    ('Manager', 'reject_loan'),
    ('Manager', 'close_loan'),
    ('Manager', 'view_loan_products'),
    ('Manager', 'create_loan_product'),
    ('Manager', 'edit_loan_product'),
    ('Manager', 'view_transactions'),
    ('Manager', 'create_transaction')
)
INSERT INTO role_permissions (branch_id, role_id, permission_id)
SELECT
  b.id,
  r.id,
  p.id
FROM branches b
JOIN role_permission_map rpm ON TRUE
JOIN roles r ON r.name = rpm.role_name
JOIN permissions p ON p.name = rpm.permission_name
UNION ALL
-- Admin: full permission catalog for branch-level operations.
SELECT
  b.id,
  r.id,
  p.id
FROM branches b
JOIN roles r ON r.name = 'Admin'
JOIN permissions p ON TRUE
ON CONFLICT (branch_id, role_id, permission_id) DO NOTHING;

-- 4) Seed users with role_id
DO $$
DECLARE
    platform_id UUID;
    kampala_sacco_id UUID;
    quick_cash_id UUID;
    opportunity_mfi_id UUID;
    platform_branch_id UUID;
    kampala_sacco_branch_id UUID;
    quick_cash_branch_id UUID;
    opportunity_mfi_branch_id UUID;
    role_loan_officer_id UUID;
    role_teller_id UUID;
    role_manager_id UUID;
    role_admin_id UUID;
    role_super_admin_id UUID;
BEGIN
    SELECT id INTO platform_id FROM institutions WHERE name = 'SenteLoans Platform';
    SELECT id INTO kampala_sacco_id FROM institutions WHERE name = 'Kampala Central SACCO';
    SELECT id INTO quick_cash_id FROM institutions WHERE name = 'Quick Cash Uganda';
    SELECT id INTO opportunity_mfi_id FROM institutions WHERE name = 'Opportunity Microfinance Uganda';

    SELECT id INTO platform_branch_id FROM branches WHERE institution_id = platform_id ORDER BY created_at LIMIT 1;
    SELECT id INTO kampala_sacco_branch_id FROM branches WHERE institution_id = kampala_sacco_id ORDER BY created_at LIMIT 1;
    SELECT id INTO quick_cash_branch_id FROM branches WHERE institution_id = quick_cash_id ORDER BY created_at LIMIT 1;
    SELECT id INTO opportunity_mfi_branch_id FROM branches WHERE institution_id = opportunity_mfi_id ORDER BY created_at LIMIT 1;

    SELECT id INTO role_loan_officer_id FROM roles WHERE name = 'Loan Officer' LIMIT 1;
    SELECT id INTO role_teller_id FROM roles WHERE name = 'Teller' LIMIT 1;
    SELECT id INTO role_manager_id FROM roles WHERE name = 'Manager' LIMIT 1;
    SELECT id INTO role_admin_id FROM roles WHERE name = 'Admin' LIMIT 1;
    SELECT id INTO role_super_admin_id FROM roles WHERE name = 'Super Admin' LIMIT 1;

    -- Platform super admin (System Admin does not belong to any institution, branch, or tenant role)
    INSERT INTO users (
        id, auth_id, institution_id, branch_id, role_id, email, full_name, phone_number, status
    ) VALUES (
        uuid_generate_v4(), NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid,
        'admin@senteloans.com', 'SenteLoans System Admin', '+256000000000', 'Active'
    )
    ON CONFLICT (email) DO UPDATE
    SET institution_id = NULL,
        branch_id = NULL,
        role_id = NULL;

    -- Institution admins
    INSERT INTO users (
        id, auth_id, institution_id, branch_id, role_id, email, full_name, phone_number, status
    ) VALUES
    (
        uuid_generate_v4(), NULL::uuid, kampala_sacco_id, kampala_sacco_branch_id, role_admin_id,
        'admin@kampalacentralsacco.ug', 'John Ssebunya', '+256414123456', 'Active'
    ),
    (
        uuid_generate_v4(), NULL::uuid, quick_cash_id, quick_cash_branch_id, role_admin_id,
        'admin@quickcashug.com', 'Moses Lubega', '+256701987654', 'Active'
    ),
    (
        uuid_generate_v4(), NULL::uuid, opportunity_mfi_id, opportunity_mfi_branch_id, role_admin_id,
        'admin@opportunityug.org', 'Sarah Namukasa', '+256312456789', 'Active'
    )
    ON CONFLICT (email) DO NOTHING;

    -- Institution users
    INSERT INTO users (
        id, auth_id, institution_id, branch_id, role_id, email, full_name, phone_number, status
    ) VALUES
    (
        uuid_generate_v4(), NULL::uuid, kampala_sacco_id, kampala_sacco_branch_id, role_loan_officer_id,
        'annet.mukasa@kampalacentralsacco.ug', 'Annet Mukasa', '+256701111111', 'Active'
    ),
    (
        uuid_generate_v4(), NULL::uuid, kampala_sacco_id, kampala_sacco_branch_id, role_loan_officer_id,
        'samuel.kato@kampalacentralsacco.ug', 'Samuel Kato', '+256702222222', 'Active'
    ),
    (
        uuid_generate_v4(), NULL::uuid, quick_cash_id, quick_cash_branch_id, role_loan_officer_id,
        'peter.ssali@quickcashug.com', 'Peter Ssali', '+256703333333', 'Active'
    ),
    (
        uuid_generate_v4(), NULL::uuid, opportunity_mfi_id, opportunity_mfi_branch_id, role_loan_officer_id,
        'grace.nakato@opportunityug.org', 'Grace Nakato', '+256704444444', 'Active'
    ),
    (
        uuid_generate_v4(), NULL::uuid, kampala_sacco_id, kampala_sacco_branch_id, role_teller_id,
        'mary.nakato@kampalacentralsacco.ug', 'Mary Nakato', '+256705555555', 'Active'
    ),
    (
        uuid_generate_v4(), NULL::uuid, opportunity_mfi_id, opportunity_mfi_branch_id, role_loan_officer_id,
        'patricia.nambi@opportunityug.org', 'Patricia Nambi', '+256707777777', 'Active'
    )
    ON CONFLICT (email) DO NOTHING;

    -- Manager user
    INSERT INTO users (
        id, auth_id, institution_id, branch_id, role_id, email, full_name, phone_number, status
    ) VALUES
    (
        uuid_generate_v4(), NULL::uuid, quick_cash_id, quick_cash_branch_id, role_manager_id,
        'james.mukasa@quickcashug.com', 'James Mukasa', '+256706666666', 'Active'
    )
    ON CONFLICT (email) DO NOTHING;
END $$;

SELECT
    'User Accounts Created Successfully' as status,
    COUNT(*) as total_users_created
FROM users;

SELECT
    COALESCE(i.name, 'Platform System') as institution_name,
    COALESCE(b.name, 'N/A') as branch_name,
    u.full_name,
    u.email,
    COALESCE(r.name, 'System Admin') as role_name,
    u.status
FROM users u
LEFT JOIN institutions i ON u.institution_id = i.id
LEFT JOIN branches b ON u.branch_id = b.id
LEFT JOIN roles r ON u.role_id = r.id
ORDER BY i.name NULLS FIRST, b.name NULLS FIRST, r.name NULLS FIRST, u.full_name;
