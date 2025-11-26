// @ts-nocheck
import { API_BASE_URL } from "~/constants/config"
import type { WorkspaceDoc } from "~/hooks/useWorkspace"
import { Users, Zap, Crown, Clock, AlertTriangle } from "lucide-react"

type ExpiredTrialModalProps = {
  open: boolean
  onClose: () => void
  workspace: WorkspaceDoc | null
  userId: string | null
  userEmail?: string | null
  userRole?: "owner" | "admin" | "member" | null
}

export default function ExpiredTrialModal({
  open,
  onClose,
  workspace,
  userId,
  userEmail,
  userRole
}: ExpiredTrialModalProps) {
  const handleUpgrade = () => {
    if (!workspace?.id || !userId) {
      console.error("[ExpiredTrialModal] Missing workspace or user ID", {
        workspaceId: workspace?.id,
        userId
      })
      return
    }

    const upgradeUrl = userEmail
      ? `${API_BASE_URL}/billing/upgrade?workspaceId=${workspace.id}&userId=${userId}&email=${encodeURIComponent(userEmail)}`
      : `${API_BASE_URL}/billing/upgrade?workspaceId=${workspace.id}&userId=${userId}`

    console.log("[ExpiredTrialModal] Opening upgrade URL:", upgradeUrl)
    window.open(upgradeUrl, "_blank", "noopener,noreferrer")
    onClose()
  }

  if (!open) return null

  const isAdminOrOwner = userRole === "admin" || userRole === "owner"

  const features = [
    { icon: Users, text: "Unlimited team members" },
    { icon: Zap, text: "Create and edit tasks" },
    { icon: Crown, text: "Full project access" },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Header with gradient */}
        <div className="relative bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 px-6 py-8 text-center">
          <div className="flex justify-center mb-3">
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
              <Clock className="w-6 h-6 text-white" />
            </div>
          </div>

          <h2 className="text-2xl font-bold text-white mb-2">
            Your Trial Has Expired
          </h2>
          <p className="text-amber-100 text-sm">
            Upgrade to Plus to continue using PolarTask
          </p>
        </div>

        {/* Content */}
        <div className="px-6 py-6">
          {/* Read-only notice */}
          <div className="mb-5 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-800">
                Your workspace is in read-only mode
              </p>
              <p className="text-xs text-amber-700 mt-1">
                You can view existing tasks but cannot create or edit anything until you upgrade.
              </p>
            </div>
          </div>

          {/* Features */}
          <p className="text-sm font-medium text-gray-700 mb-3">
            Upgrade to Plus to unlock:
          </p>
          <div className="space-y-3 mb-6">
            {features.map((feature, index) => {
              const Icon = feature.icon
              return (
                <div
                  key={index}
                  className="flex items-start gap-3 p-3 rounded-xl bg-indigo-50 border-2 border-indigo-200">
                  <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 bg-indigo-600">
                    <svg
                      className="w-3 h-3 text-white"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div className="flex-1 flex items-center gap-2">
                    <Icon className="w-4 h-4 text-indigo-600" />
                    <span className="text-sm font-semibold text-gray-900">
                      {feature.text}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Pricing */}
          <div className="text-center mb-5">
            <p className="text-sm text-gray-600">
              Starting at <span className="font-bold text-gray-900">$9/member/month</span>
            </p>
          </div>

          {/* CTA Buttons */}
          <div className="space-y-3">
            {isAdminOrOwner ? (
              <>
                <button
                  onClick={handleUpgrade}
                  disabled={!workspace?.id || !userId}
                  className={`w-full px-6 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold rounded-xl transition-all shadow-lg hover:shadow-xl transform hover:scale-[1.02] flex items-center justify-center gap-2 ${
                    !workspace?.id || !userId ? "opacity-50 cursor-not-allowed" : ""
                  }`}>
                  <Crown className="w-5 h-5" />
                  Upgrade to PolarTask Plus
                </button>

                <button
                  onClick={onClose}
                  className="w-full text-sm text-gray-500 hover:text-gray-700 py-2 transition-colors">
                  Continue in Read-Only Mode
                </button>
              </>
            ) : (
              <>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                  <p className="text-sm text-slate-700 text-center">
                    Only workspace admins can upgrade the plan. Please contact your workspace admin to upgrade.
                  </p>
                </div>

                <button
                  onClick={onClose}
                  className="w-full px-6 py-3 bg-slate-600 hover:bg-slate-700 text-white font-semibold rounded-xl transition-all">
                  Continue in Read-Only Mode
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
