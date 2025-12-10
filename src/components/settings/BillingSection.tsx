// @ts-nocheck
import { useMemo } from "react"
import { useUser } from "~/hooks/useUser"
import { useWorkspace } from "~/hooks/useWorkspace"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useProjects } from "~/hooks/useProjects"
import { useToast } from "~/hooks/useToast"
import { useCurrentUserRole } from "~/hooks/useCurrentUserRole"
import { API_BASE_URL } from "~/constants/config"
import {
  getPlanDisplayName,
  getTrialDaysRemaining,
  isExpiredTrial
} from "~/utils/planLimits"
import { ExternalLink } from "lucide-react"

export default function BillingSection() {
  const { userDoc, loading: userLoading } = useUser()
  const { workspace, loading: workspaceLoading } = useWorkspace(userDoc?.activeWorkspaceId)
  const { members, loading: membersLoading } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { projects, loading: projectsLoading } = useProjects(userDoc?.activeWorkspaceId)
  const { showToast } = useToast()
  const { role, loading: roleLoading } = useCurrentUserRole(userDoc?.activeWorkspaceId, userDoc?.uid, userDoc?.boardOnlyAccess)

  // Calculate seat count and trial info
  const seatCount = members.length
  const projectCount = projects.length
  const trialDaysRemaining = getTrialDaysRemaining(workspace)
  const planName = getPlanDisplayName(workspace?.plan)
  const isPlus = workspace?.plan === "plus"
  const isTrial = workspace?.plan === "trial"
  const isExpired = workspace?.plan === "expired" || isExpiredTrial(workspace)
  const isAdminOrOwner = role === "admin" || role === "owner"

  // Get admins from members list for non-admin contact info
  const admins = useMemo(() => {
    return members.filter(m => m.role === "owner" || m.role === "admin")
  }, [members])

  // ============================================================================
  // HANDLERS
  // ============================================================================

  const handleUpgrade = () => {
    console.log("[BillingSection] handleUpgrade clicked")
    console.log("[BillingSection] userDoc:", userDoc)
    console.log("[BillingSection] userDoc?.uid:", userDoc?.uid)
    console.log("[BillingSection] workspace?.id:", workspace?.id)

    if (!workspace?.id) {
      console.error("[BillingSection] Missing workspace ID")
      showToast({
        type: "error",
        message: "Workspace information is not available. Please try again."
      })
      return
    }

    if (!userDoc?.uid) {
      console.error("[BillingSection] Missing user ID")
      showToast({
        type: "error",
        message: "User information is not available. Please try again."
      })
      return
    }

    if (!userDoc?.email) {
      console.error("[BillingSection] Missing user email")
      showToast({
        type: "error",
        message: "User email is not available. Please try again."
      })
      return
    }

    const upgradeUrl = `${API_BASE_URL}/billing/upgrade?workspaceId=${workspace.id}&userId=${userDoc.uid}&email=${encodeURIComponent(userDoc.email)}`
    console.log("[BillingSection] Opening upgrade URL:", upgradeUrl)
    window.open(upgradeUrl, "_blank", "noopener,noreferrer")
  }

  const handleManageBilling = () => {
    if (!workspace?.id) {
      console.error("[BillingSection] No workspace ID available")
      return
    }

    const manageBillingUrl = `${API_BASE_URL}/billing/manage-billing?workspaceId=${workspace.id}`
    console.log("[BillingSection] Opening manage billing page:", manageBillingUrl)
    window.open(manageBillingUrl, "_blank", "noopener,noreferrer")
  }

  // ============================================================================
  // GUARDS
  // ============================================================================

  if (userLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-3 text-slate-500">
          <div
            className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600"
            style={{ animationDuration: "600ms" }}
          />
          <span className="text-sm">Loading user information...</span>
        </div>
      </div>
    )
  }

  if (!userDoc?.activeWorkspaceId) {
    return null
  }

  // Additional safety check for uid
  if (userDoc && !userDoc.uid) {
    console.error("[BillingSection] UserDoc exists but uid is missing:", userDoc)
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-sm text-red-600">
          Error: User information is incomplete. Please refresh the page or sign in again.
        </div>
      </div>
    )
  }

  if (workspaceLoading || membersLoading || projectsLoading || roleLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-3 text-slate-500">
          <div
            className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600"
            style={{ animationDuration: "600ms" }}
          />
          <span className="text-sm">Loading billing information...</span>
        </div>
      </div>
    )
  }

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div className="space-y-6">
      {/* Current Plan Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Current Plan</h3>
            <p className="mt-1 text-sm text-slate-500">
              {isTrial && `${trialDaysRemaining} days left in trial`}
              {isExpired && "Trial expired - upgrade required"}
              {isPlus && "Full access to all features"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-lg bg-indigo-50 px-3 py-1.5 text-sm font-semibold text-indigo-700">
              {planName}
            </span>
          </div>
        </div>

        {/* Trial countdown banner */}
        {isTrial && trialDaysRemaining !== null && trialDaysRemaining <= 3 && (
          <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 p-4">
            <div className="flex items-start gap-3">
              <svg
                className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <div>
                <p className="text-sm font-medium text-amber-900">
                  Your trial ends in {trialDaysRemaining} day{trialDaysRemaining !== 1 ? "s" : ""}
                </p>
                <p className="mt-1 text-sm text-amber-700">
                  Upgrade to Plus to continue using unlimited projects and team members.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Expired trial banner */}
        {isExpired && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-4">
            <div className="flex items-start gap-3">
              <svg
                className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <div>
                <p className="text-sm font-medium text-red-900">
                  Your trial has expired
                </p>
                <p className="mt-1 text-sm text-red-700">
                  Upgrade to Plus to regain full access to all features.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Upgrade button for trial/free users (admins only) */}
        {!isPlus && isAdminOrOwner && (
          <button
            onClick={handleUpgrade}
            disabled={!userDoc?.uid || !workspace?.id}
            className={`w-full rounded-xl px-4 py-3 text-sm font-semibold text-white transition-all ${
              !userDoc?.uid || !workspace?.id
                ? "bg-gray-400 cursor-not-allowed"
                : "bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98]"
            }`}
            style={{
              transitionDuration: "var(--motion-d2)",
              transitionTimingFunction: "var(--ease-standard)"
            }}>
            {!userDoc?.uid || !workspace?.id ? "Loading..." : "Upgrade to Plus"}
          </button>
        )}

        {/* Message for non-admin members */}
        {!isPlus && !isAdminOrOwner && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <p className="text-sm text-slate-700 mb-2">
              Only workspace admins can upgrade the plan. Please contact one of your workspace admins:
            </p>
            <p className="text-xs text-slate-500 mb-4 flex items-center gap-1">
              <span>Click on an email to send a prefilled upgrade request</span>
              <ExternalLink className="w-3 h-3" />
            </p>
            <div className="space-y-3">
              {admins.map((admin) => (
                <div key={admin.userId} className="flex items-center gap-3">
                  {/* Avatar */}
                  <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center overflow-hidden flex-shrink-0">
                    {admin.photoURL ? (
                      <img src={admin.photoURL} alt={admin.displayName} className="w-8 h-8 rounded-full object-cover" />
                    ) : (
                      <span className="text-xs font-medium text-indigo-600">
                        {admin.displayName?.charAt(0)?.toUpperCase() || "?"}
                      </span>
                    )}
                  </div>
                  {/* Name and email */}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">{admin.displayName}</p>
                    {admin.email && (
                      <a
                        href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(admin.email)}&su=${encodeURIComponent('PolarTask Workspace Upgrade Request')}&body=${encodeURIComponent(`Hi ${admin.displayName || 'Admin'},\n\nCould you please upgrade our PolarTask workspace? The trial has expired and I'd like to continue using the full features.\n\nThanks!`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-indigo-600 hover:text-indigo-800 hover:underline truncate flex items-center gap-1 group"
                      >
                        <span className="truncate">{admin.email}</span>
                        <ExternalLink className="w-3 h-3 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </a>
                    )}
                  </div>
                  {/* Role badge */}
                  <span className="flex-shrink-0 text-xs px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 capitalize">
                    {admin.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Manage Billing Button (Plus users only) */}
      {isPlus && (
        <button
          onClick={handleManageBilling}
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-all hover:bg-slate-50 active:scale-[0.98] flex items-center justify-center gap-2"
          style={{
            transitionDuration: "var(--motion-d2)",
            transitionTimingFunction: "var(--ease-standard)"
          }}>
          <span>Manage Billing</span>
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            strokeWidth={2}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
            />
          </svg>
        </button>
      )}
    </div>
  )
}
