import type { WorkspaceDoc } from "~/hooks/useWorkspace"

// Free plan limits
// Note: Projects are now unlimited on all plans
// Members > 1 on free plan triggers read-only mode instead of hard blocking
export const FREE_PLAN_LIMITS = {
  MAX_MEMBERS: 1 // Used only for read-only mode detection, not hard blocking
}

/**
 * Check if the workspace trial has expired
 */
export function isTrialExpired(workspace: WorkspaceDoc | null): boolean {
  if (!workspace || workspace.plan !== "trial") return false
  if (!workspace.trialEndsAt) return false

  const now = new Date()
  const trialEnd = new Date(workspace.trialEndsAt)
  return now > trialEnd
}

/**
 * Check if workspace is on free plan (or expired trial treated as free)
 */
export function isFreePlan(workspace: WorkspaceDoc | null): boolean {
  if (!workspace) return false
  return workspace.plan === "free" || isTrialExpired(workspace)
}

/**
 * Check if workspace exceeds free plan limits
 * Note: Only checks members now, projects are unlimited
 */
export function exceedsFreeLimits(
  workspace: WorkspaceDoc | null,
  projectCount: number,
  memberCount: number
): boolean {
  if (!workspace) return false

  return memberCount > FREE_PLAN_LIMITS.MAX_MEMBERS
}

/**
 * Check if workspace is in read-only mode
 * Free plan with >1 members = read-only for all users
 */
export function isReadOnlyMode(
  workspace: WorkspaceDoc | null,
  memberCount: number
): boolean {
  if (!workspace) return false

  return workspace.plan === "free" && memberCount > 1
}

/**
 * Check if user can create a new project
 * Note: All plans now allow unlimited projects
 * Read-only mode is checked separately via isReadOnlyMode()
 */
export function canCreateProject(
  workspace: WorkspaceDoc | null,
  currentProjectCount: number
): { allowed: boolean; reason?: string } {
  if (!workspace) {
    return { allowed: false, reason: "No workspace found" }
  }

  // All plans allow unlimited projects
  return { allowed: true }
}

/**
 * Check if user can add/invite a new member
 * Free plan members > 1 requires upgrade (triggers read-only mode)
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

  // Trial can add unlimited (but check if trial expired)
  if (workspace.plan === "trial" && !isTrialExpired(workspace)) {
    return { allowed: true }
  }

  // Free plan or expired trial: adding members beyond 1 requires upgrade
  if (currentMemberCount >= FREE_PLAN_LIMITS.MAX_MEMBERS) {
    return {
      allowed: false,
      reason: "Upgrade to Plus to add team members."
    }
  }

  return { allowed: true }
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
    case "free":
      return "Free"
    default:
      return "Unknown"
  }
}
