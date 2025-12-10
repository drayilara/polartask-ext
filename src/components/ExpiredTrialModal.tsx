// @ts-nocheck
import { useMemo } from "react"
import { API_BASE_URL } from "~/constants/config"
import type { WorkspaceDoc } from "~/hooks/useWorkspace"
import type { WorkspaceMember } from "~/hooks/useWorkspaceMembers"
import { Users, Zap, Crown, Rocket, ExternalLink } from "lucide-react"

type ExpiredTrialModalProps = {
  open: boolean
  onClose: () => void
  workspace: WorkspaceDoc | null
  userId: string | null
  userEmail?: string | null
  userRole?: "owner" | "admin" | "member" | null
  members?: WorkspaceMember[]
}

export default function ExpiredTrialModal({
  open,
  onClose,
  workspace,
  userId,
  userEmail,
  userRole,
  members = []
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

  // Get admins from members list
  const admins = useMemo(() => {
    return members.filter(m => m.role === "owner" || m.role === "admin")
  }, [members])

  if (!open) return null

  const isAdminOrOwner = userRole === "admin" || userRole === "owner"

  const features = [
    { icon: Users, text: "Unlimited team members" },
    { icon: Zap, text: "Create and edit tasks" },
    { icon: Crown, text: "Full board access" },
  ]

  // Render features list (shared between admin and non-admin views)
  const renderFeatures = () => (
    <>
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
      <div className="text-center">
        <p className="text-sm text-gray-600">
          Starting at <span className="font-bold text-gray-900">$9/member/month</span>
        </p>
      </div>
    </>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className={`w-full bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col ${
        isAdminOrOwner ? "max-w-lg" : "max-w-2xl"
      }`}>
        {/* Header */}
        <div className="relative bg-indigo-600 px-6 py-6 text-center flex-shrink-0">
          <div className="flex justify-center mb-3">
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
              <Rocket className="w-6 h-6 text-white" />
            </div>
          </div>

          <h2 className="text-2xl font-bold text-white mb-2">
            Your Trial Has Expired
          </h2>
          <p className="text-indigo-100 text-sm">
            Upgrade to Plus to continue using PolarTask
          </p>
        </div>

        {/* Content */}
        {isAdminOrOwner ? (
          // Admin/Owner view - single column
          <div className="px-6 py-6 overflow-y-auto">
            {renderFeatures()}

            {/* CTA Buttons */}
            <div className="space-y-3 mt-5">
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
                Continue
              </button>
            </div>
          </div>
        ) : (
          // Non-admin view - two column layout
          <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
            {/* Left side - Upgrade info */}
            <div className="flex-1 px-6 py-6 md:border-r border-slate-200 overflow-y-auto">
              {renderFeatures()}
            </div>

            {/* Right side - Admin contacts */}
            <div className="flex-1 px-6 py-6 flex flex-col border-t md:border-t-0 border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Contact Your Admins
              </h3>
              <p className="text-xs text-slate-500 mb-4 flex items-center gap-1">
                <span>Click on an email to send a prefilled upgrade request</span>
                <ExternalLink className="w-3 h-3" />
              </p>

              {/* Scrollable admin list */}
              <div className="flex-1 overflow-y-auto max-h-[250px] space-y-3 mb-4">
                {admins.length > 0 ? (
                  admins.map((admin) => (
                    <div key={admin.userId} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors">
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
                  ))
                ) : (
                  <div className="text-sm text-slate-500 text-center py-4">
                    No admins found. Please contact support.
                  </div>
                )}
              </div>

              <button
                onClick={onClose}
                className="w-full px-6 py-3 bg-slate-600 hover:bg-slate-700 text-white font-semibold rounded-xl transition-all flex-shrink-0">
                Continue
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
