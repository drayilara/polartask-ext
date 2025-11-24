// @ts-nocheck
import { API_BASE_URL } from "~/constants/config"
import type { WorkspaceDoc } from "~/hooks/useWorkspace"
import { Users, Zap, Shield, Crown, Sparkles, X } from "lucide-react"

type FreeReadOnlyModalProps = {
  open: boolean
  onClose: () => void
  workspace: WorkspaceDoc | null
  userId: string | null
  memberCount: number
  userEmail?: string | null
  userRole?: "owner" | "admin" | "member" | null
}

export default function FreeReadOnlyModal({
  open,
  onClose,
  workspace,
  userId,
  memberCount,
  userEmail,
  userRole
}: FreeReadOnlyModalProps) {
  const handleUpgrade = () => {
    if (!workspace?.id || !userId) {
      console.error("[FreeReadOnlyModal] Missing workspace or user ID", {
        workspaceId: workspace?.id,
        userId
      })
      return
    }

    const upgradeUrl = userEmail
      ? `${API_BASE_URL}/billing/upgrade?workspaceId=${workspace.id}&userId=${userId}&email=${encodeURIComponent(userEmail)}`
      : `${API_BASE_URL}/billing/upgrade?workspaceId=${workspace.id}&userId=${userId}`

    console.log("[FreeReadOnlyModal] Opening upgrade URL:", upgradeUrl)
    window.open(upgradeUrl, "_blank", "noopener,noreferrer")
    onClose()
  }

  if (!open) return null

  const isAdminOrOwner = userRole === "admin" || userRole === "owner"

  const features = [
    { icon: Users, text: "Collaborate with your team" },
    { icon: Zap, text: "Unlimited projects and workspaces" },
    { icon: Crown, text: "Priority support" },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Header with gradient */}
        <div className="relative bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 px-6 py-8 text-center">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/80 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>

          <h2 className="text-2xl font-bold text-white mb-2">
            Unlock Full Collaboration
          </h2>
          <p className="text-blue-100 text-sm">
            Your workspace has <span className="font-semibold text-white">{memberCount} members</span> on the free plan
          </p>
        </div>

        {/* Content */}
        <div className="px-6 py-6">
          {/* Features */}
          <div className="space-y-3 mb-6">
            {features.map((feature, index) => {
              const Icon = feature.icon
              return (
                <div
                  key={index}
                  className="flex items-start gap-3 p-3 rounded-xl bg-blue-50 border-2 border-blue-200">
                  <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 bg-blue-600">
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
                    <Icon className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-semibold text-gray-900">
                      {feature.text}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* CTA Buttons */}
          <div className="space-y-3">
            {isAdminOrOwner ? (
              <>
                <button
                  onClick={handleUpgrade}
                  disabled={!workspace?.id || !userId}
                  className={`w-full px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-xl transition-all shadow-lg hover:shadow-xl transform hover:scale-[1.02] flex items-center justify-center gap-2 ${
                    !workspace?.id || !userId ? "opacity-50 cursor-not-allowed" : ""
                  }`}>
                  <Crown className="w-5 h-5" />
                  Upgrade to PolarTask Plus
                </button>

                <button
                  onClick={onClose}
                  className="w-full text-sm text-gray-500 hover:text-gray-700 py-2 transition-colors">
                  Cancel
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
                  Close
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
