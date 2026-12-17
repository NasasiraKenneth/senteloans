import type { PoolClient } from "pg"
import { hasPermissions, type ActorContext } from "@/lib/api/rbac"
import { normalizeNavPermissions, type NavPermissions } from "@/lib/dashboard/nav-permissions"

const NAV_PERMISSION_KEYS = [
  "nav_dashboard",
  "nav_staff",
  "nav_members",
  "nav_third_party_agents",
  "nav_loans",
  "nav_sacco_loans",
  "nav_loan_products",
  "nav_savings",
  "nav_savings_account_types",
  "nav_investments",
  "nav_transactions",
  "nav_invoices",
  "nav_finances",
  "nav_expenses",
  "nav_reports",
  "nav_report_loans",
  "nav_report_savings",
  "nav_report_shares",
  "nav_report_statements",
  "nav_report_sacco_loans",
  "nav_report_invoices",
  "nav_report_staff_audit",
  "nav_report_financial",
  "nav_report_treasury",
  "nav_report_channels",
  "nav_chats",
  "nav_settings",
  "view_investment_reports",
] as const

/**
 * Resolves sidebar & header navigation visibility (including all submenu items)
 * directly from database-backed `role_permissions` (`module = 'navigation'`),
 * managed in Settings -> Roles & Permissions.
 */
export async function resolveNavPermissionsForActor(
  client: PoolClient,
  actor: ActorContext,
): Promise<NavPermissions> {
  const perms = await hasPermissions(client, actor, NAV_PERMISSION_KEYS)

  const role = String(actor.role || "").trim().toLowerCase()
  const actorIsAdminRole =
    role === "super_admin" || role === "system_admin" || role === "institution_admin"

  return normalizeNavPermissions({
    viewDashboard: perms.nav_dashboard,
    viewStaff: perms.nav_staff,
    viewMembers: perms.nav_members,
    viewThirdPartyAgents: perms.nav_third_party_agents,
    viewLoans: perms.nav_loans,
    viewSaccoLoans: perms.nav_sacco_loans,
    viewLoanProducts: perms.nav_loan_products,
    viewSavings: perms.nav_savings,
    viewSavingsAccountTypes: perms.nav_savings_account_types,
    viewInvestments: perms.nav_investments,
    viewInvestmentReports: perms.view_investment_reports,
    viewTransactions: perms.nav_transactions,
    viewInvoices: perms.nav_invoices,
    viewFinances: perms.nav_finances,
    viewExpenses: perms.nav_expenses,
    viewReports: perms.nav_reports,
    viewLoanReports: perms.nav_report_loans,
    viewSavingsReports: perms.nav_report_savings,
    viewShareReports: perms.nav_report_shares,
    viewStatementReports: perms.nav_report_statements,
    viewSaccoLoanReports: perms.nav_report_sacco_loans,
    viewInvoiceReports: perms.nav_report_invoices,
    viewStaffAuditReports: perms.nav_report_staff_audit,
    viewFinancialReports: perms.nav_report_financial,
    viewTreasuryReports: perms.nav_report_treasury,
    viewChannelReports: perms.nav_report_channels,
    viewChats: perms.nav_chats,
    viewSettings: actorIsAdminRole || perms.nav_settings,
  })
}
