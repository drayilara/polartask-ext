// @ts-nocheck
import { API_BASE_URL } from "~/constants/config"
import { FREE_PLAN_LIMITS } from "~/utils/planLimits"
import type { WorkspaceDoc } from "~/hooks/useWorkspace"

type TrialExpiredModalProps = {
  workspace: WorkspaceDoc
  projectCount: number
  memberCount: number
  userId?: string | null
}

export default function TrialExpiredModal({
  workspace,
  projectCount,
  memberCount,
  userId
}: TrialExpiredModalProps) {
  const handleUpgrade = () => {
    const upgradeUrl = `${API_BASE_URL}/billing/upgrade?workspaceId=${workspace.id}${userId ? `&userId=${userId}` : ""}`
    window.open(upgradeUrl, "_blank", "noopener,noreferrer")
  }

  const handleViewWorkspace = () => {
    // Navigate to settings (this will be handled by parent component)
    const event = new CustomEvent("polartask:open-settings", { detail: { tab: "workspace" } })
    window.dispatchEvent(event)
  }

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />

      {/* Modal */}
      <div
        className="relative w-full max-w-lg mx-4 bg-white rounded-2xl shadow-2xl overflow-hidden"
        style={{
          animation: "slideUp 220ms cubic-bezier(0.2, 0.8, 0.2, 1)"
        }}>
        {/* Header with warning icon */}
        <div className="px-6 pt-6 pb-4">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-full bg-amber-100">
              <svg
                className="w-6 h-6 text-amber-600"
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
            </div>

            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold text-slate-900">Your trial has ended</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Your 7-day trial has expired. To continue using PolarTask with{" "}
                <strong>{projectCount} projects</strong> and{" "}
                <strong>{memberCount} team members</strong>, please upgrade to the Plus plan.
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 pb-6">
          {/* Options */}
          <div className="space-y-3">
            {/* Option 1: Upgrade */}
            <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50 p-4">
              <div className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-indigo-900">
                    Upgrade to Plus (Recommended)
                  </p>
                  <p className="mt-1 text-xs text-indigo-700">
                    $9 per member/month • Unlimited projects • Unlimited team members
                  </p>
                </div>
              </div>
            </div>

            {/* Option 2: Downgrade */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-slate-400 flex-shrink-0 mt-0.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-700">Use free plan</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Reduce to {FREE_PLAN_LIMITS.MAX_PROJECTS} project and{" "}
                    {FREE_PLAN_LIMITS.MAX_MEMBERS} member to continue on the free plan
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3">
            <button
              onClick={handleViewWorkspace}
              className="flex-1 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-all active:scale-[0.98]"
              style={{
                transitionDuration: "var(--motion-d2)",
                transitionTimingFunction: "var(--ease-standard)"
              }}>
              Manage Workspace
            </button>
            <button
              onClick={handleUpgrade}
              className="flex-1 px-4 py-3 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-all active:scale-[0.98]"
              style={{
                transitionDuration: "var(--motion-d2)",
                transitionTimingFunction: "var(--ease-standard)"
              }}>
              Upgrade to Plus
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(16px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  )
}
