export type NavPermissions = {
  viewDashboard: boolean
  viewStaff: boolean
  viewMembers: boolean
  viewThirdPartyAgents: boolean
  viewLoans: boolean
  viewSaccoLoans: boolean
  viewLoanProducts: boolean
  viewSavings: boolean
  viewSavingsAccountTypes: boolean
  viewInvestments: boolean
  viewInvestmentReports: boolean
  viewTransactions: boolean
  viewInvoices: boolean
  viewFinances: boolean
  viewExpenses: boolean
  viewReports: boolean
  viewLoanReports: boolean
  viewSavingsReports: boolean
  viewShareReports: boolean
  viewStatementReports: boolean
  viewSaccoLoanReports: boolean
  viewInvoiceReports: boolean
  viewStaffAuditReports: boolean
  viewFinancialReports: boolean
  viewTreasuryReports: boolean
  viewChannelReports: boolean
  viewChats: boolean
  viewSettings: boolean
}

export const DEFAULT_NAV_PERMISSIONS: NavPermissions = {
  viewDashboard: true,
  viewStaff: false,
  viewMembers: false,
  viewThirdPartyAgents: false,
  viewLoans: false,
  viewSaccoLoans: false,
  viewLoanProducts: false,
  viewSavings: false,
  viewSavingsAccountTypes: false,
  viewInvestments: false,
  viewInvestmentReports: false,
  viewTransactions: false,
  viewInvoices: false,
  viewFinances: false,
  viewExpenses: false,
  viewReports: false,
  viewLoanReports: false,
  viewSavingsReports: false,
  viewShareReports: false,
  viewStatementReports: false,
  viewSaccoLoanReports: false,
  viewInvoiceReports: false,
  viewStaffAuditReports: false,
  viewFinancialReports: false,
  viewTreasuryReports: false,
  viewChannelReports: false,
  viewChats: false,
  viewSettings: false,
}

export const NAV_PERMISSIONS_STORAGE_KEY = "nav_permissions"
export const NAV_PERMISSIONS_UPDATED_EVENT = "nav-permissions-updated"

type CachedNavPermissionsPayload = {
  userId: string
  permissions: NavPermissions
}

export function normalizeNavPermissions(
  raw: Partial<Record<keyof NavPermissions, unknown>> | null | undefined,
): NavPermissions {
  if (!raw) return DEFAULT_NAV_PERMISSIONS
  return {
    viewDashboard: raw.viewDashboard === undefined ? true : !!raw.viewDashboard,
    viewStaff: !!raw.viewStaff,
    viewMembers: !!raw.viewMembers,
    viewThirdPartyAgents: !!raw.viewThirdPartyAgents,
    viewLoans: !!raw.viewLoans,
    viewSaccoLoans: !!raw.viewSaccoLoans,
    viewLoanProducts: !!raw.viewLoanProducts,
    viewSavings: !!raw.viewSavings,
    viewSavingsAccountTypes: !!raw.viewSavingsAccountTypes,
    viewInvestments: !!raw.viewInvestments,
    viewInvestmentReports: !!raw.viewInvestmentReports,
    viewTransactions: !!raw.viewTransactions,
    viewInvoices: !!raw.viewInvoices,
    viewFinances: !!raw.viewFinances,
    viewExpenses: !!raw.viewExpenses,
    viewReports: !!raw.viewReports,
    viewLoanReports: !!raw.viewLoanReports,
    viewSavingsReports: !!raw.viewSavingsReports,
    viewShareReports: !!raw.viewShareReports,
    viewStatementReports: !!raw.viewStatementReports,
    viewSaccoLoanReports: !!raw.viewSaccoLoanReports,
    viewInvoiceReports: !!raw.viewInvoiceReports,
    viewStaffAuditReports: !!raw.viewStaffAuditReports,
    viewFinancialReports: !!raw.viewFinancialReports,
    viewTreasuryReports: !!raw.viewTreasuryReports,
    viewChannelReports: !!raw.viewChannelReports,
    viewChats: !!raw.viewChats,
    viewSettings: !!raw.viewSettings,
  }
}

export function getCachedNavPermissions(userId?: string | null): NavPermissions | null {
  if (typeof window === "undefined" || !userId) return null
  try {
    const raw = localStorage.getItem(NAV_PERMISSIONS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CachedNavPermissionsPayload
    if (!parsed || parsed.userId !== userId || !parsed.permissions) return null
    return normalizeNavPermissions(parsed.permissions)
  } catch {
    return null
  }
}

export function setCachedNavPermissions(userId: string, permissions: NavPermissions): void {
  if (typeof window === "undefined" || !userId) return
  try {
    const payload: CachedNavPermissionsPayload = { userId, permissions }
    localStorage.setItem(NAV_PERMISSIONS_STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // ignore storage restrictions
  }
}

export function clearCachedNavPermissions(): void {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(NAV_PERMISSIONS_STORAGE_KEY)
  } catch {
    // ignore
  }
}
