import React, { useEffect, useState } from "react"
import type { WorkspaceDoc } from "~hooks/useWorkspace"
import { getTrialDaysRemaining } from "~utils/planLimits"
import { saveBannerDismissal, shouldShowBanner } from "~utils/trialBannerDismissal"
import { API_BASE_URL } from "~constants/config"

interface TrialBannerProps {
  workspace: WorkspaceDoc
  userId: string | null
  userEmail: string | null
  userRole: "owner" | "admin" | "member" | null
}

export function TrialBanner({ workspace, userId, userEmail, userRole }: TrialBannerProps) {
  const [visible, setVisible] = useState(false)
  const [isCheckingVisibility, setIsCheckingVisibility] = useState(true)

  const trialDaysRemaining = getTrialDaysRemaining(workspace)
  const isTrial = workspace.plan === "trial"
  const isAdminOrOwner = userRole === "owner" || userRole === "admin"

  // Check if banner should be shown
  useEffect(() => {
    async function checkVisibility() {
      if (!isTrial || trialDaysRemaining === null || trialDaysRemaining <= 0 || !isAdminOrOwner) {
        setVisible(false)
        setIsCheckingVisibility(false)
        return
      }

      const shouldShow = await shouldShowBanner(workspace.id)
      setVisible(shouldShow)
      setIsCheckingVisibility(false)
    }

    checkVisibility()
  }, [workspace.id, isTrial, trialDaysRemaining, isAdminOrOwner])

  const handleDismiss = async () => {
    await saveBannerDismissal(workspace.id)
    setVisible(false)
  }

  const handleUpgrade = () => {
    const upgradeUrl = `${API_BASE_URL}/billing/upgrade?workspaceId=${workspace.id}&userId=${userId}${userEmail ? `&email=${encodeURIComponent(userEmail)}` : ""}`
    window.open(upgradeUrl, "_blank")
  }

  // Don't render anything while checking or if not visible
  if (isCheckingVisibility || !visible) {
    return null
  }

  const daysText = trialDaysRemaining === 1 ? "day" : "days"

  return (
    <div
      className="mx-6 mt-4 mb-2 rounded-xl bg-gradient-to-r from-indigo-50 to-indigo-100/50 border border-indigo-200 overflow-hidden shadow-sm"
      style={{
        animation: "slideDown 220ms var(--ease-standard)",
      }}
    >
      <style>
        {`
          @keyframes slideDown {
            from {
              opacity: 0;
              transform: translateY(-8px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }
        `}
      </style>

      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          {/* Sparkle icon */}
          <svg
            className="h-5 w-5 text-indigo-600 flex-shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
            />
          </svg>

          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-indigo-900">
              {trialDaysRemaining} {daysText} left in your trial
            </p>
            <span className="text-indigo-400">•</span>
            <p className="text-sm text-indigo-700">
              Enjoying PolarTask? Upgrade to keep your unlimited features
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 ml-4">
          {/* Upgrade button */}
          <button
            onClick={handleUpgrade}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-all"
            style={{
              transitionDuration: "var(--motion-d1)",
              transitionTimingFunction: "var(--ease-standard)",
            }}
          >
            Upgrade Now
          </button>

          {/* Dismiss button */}
          <button
            onClick={handleDismiss}
            className="px-3 py-2 text-indigo-700 hover:bg-indigo-100 text-sm font-medium rounded-lg transition-all"
            style={{
              transitionDuration: "var(--motion-d1)",
              transitionTimingFunction: "var(--ease-standard)",
            }}
          >
            Remind me tomorrow
          </button>

          {/* Close icon (alternative dismiss) */}
          <button
            onClick={handleDismiss}
            className="p-1 text-indigo-400 hover:text-indigo-600 hover:bg-indigo-100 rounded transition-all"
            style={{
              transitionDuration: "var(--motion-d1)",
              transitionTimingFunction: "var(--ease-standard)",
            }}
            aria-label="Dismiss banner"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}
