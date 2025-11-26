import type { WorkspaceDoc } from "~/hooks/useWorkspace"

/**
 * Check if the workspace trial has expired (client-side check)
 * Returns true if plan is 'trial' and trialEndsAt has passed
 */
export function isTrialExpired(workspace: WorkspaceDoc | null): boolean {
  if (!workspace) return false
  if (workspace.plan === "expired") return true
  if (workspace.plan !== "trial") return false
  if (!workspace.trialEndsAt) return false

  const now = new Date()
  const trialEnd = new Date(workspace.trialEndsAt)
  return now > trialEnd
}

/**
 * Check if workspace is in expired/read-only state
 * This is the main function to check if workspace should be blocked
 */
export function isExpiredTrial(workspace: WorkspaceDoc | null): boolean {
  if (!workspace) return false
  // Explicit expired state from backend
  if (workspace.plan === "expired") return true
  // Client-side check for trial expiration
  if (workspace.plan === "trial" && workspace.trialEndsAt) {
    const now = new Date()
    const trialEnd = new Date(workspace.trialEndsAt)
    return now > trialEnd
  }
  return false
}

/**
 * Check if user can create a new project
 * Expired trials cannot create projects (read-only mode)
 */
export function canCreateProject(
  workspace: WorkspaceDoc | null,
  currentProjectCount: number
): { allowed: boolean; reason?: string } {
  if (!workspace) {
    return { allowed: false, reason: "No workspace found" }
  }

  // Expired trials are in read-only mode
  if (isExpiredTrial(workspace)) {
    return {
      allowed: false,
      reason: "Your trial has expired. Upgrade to Plus to create projects."
    }
  }

  // All active plans allow unlimited projects
  return { allowed: true }
}

/**
 * Check if user can add/invite a new member
 * Expired trials cannot add members
 */
export function canAddMember(
  workspace: WorkspaceDoc | null,
  currentMemberCount: number
): { allowed: boolean; reason?: string } {
  if (!workspace) {
    return { allowed: false, reason: "No workspace found" }
  }

  // Plus plan can add unlimited members
  if (workspace.plan === "plus") {
    return { allowed: true }
  }

  // Active trial can add unlimited members
  if (workspace.plan === "trial" && !isTrialExpired(workspace)) {
    return { allowed: true }
  }

  // Expired trials cannot add members
  return {
    allowed: false,
    reason: "Your trial has expired. Upgrade to Plus to add team members."
  }
}

/**
 * Get days remaining in trial
 */
export function getTrialDaysRemaining(workspace: WorkspaceDoc | null): number | null {
  if (!workspace || workspace.plan !== "trial" || !workspace.trialEndsAt) {
    return null
  }

  const now = new Date()
  const trialEnd = new Date(workspace.trialEndsAt)
  const msRemaining = trialEnd.getTime() - now.getTime()
  const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24))

  return Math.max(0, daysRemaining)
}

/**
 * Format plan name for display
 */
export function getPlanDisplayName(plan: string | undefined): string {
  switch (plan) {
    case "trial":
      return "Trial"
    case "plus":
      return "Plus"
    case "expired":
      return "Expired"
    default:
      return "Unknown"
  }
}
