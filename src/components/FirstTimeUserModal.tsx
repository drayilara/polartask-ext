// FirstTimeUserModal.tsx
import { useEffect } from "react"

type FirstTimeUserModalProps = {
  open: boolean
  onClose: () => void
}

export default function FirstTimeUserModal({ open, onClose }: FirstTimeUserModalProps) {

  // Handle ESC key to close
  useEffect(() => {
    if (!open) return

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleDismiss()
      }
    }

    window.addEventListener("keydown", handleEsc)
    return () => window.removeEventListener("keydown", handleEsc)
  }, [open])

  const handleDismiss = () => {
    // Set flag in Chrome storage to never show again
    // Using positive flag (true) is more robust than checking for undefined
    chrome.storage.local.set({ firstTimeInstallSeen: true }, () => {
      onClose()
    })
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to PolarTask"
    >
      {/* Backdrop */}
      <div
        onClick={handleDismiss}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm animate-[fade-in_220ms_cubic-bezier(0.2,0.8,0.2,1)_both]"
      />

      {/* Modal Panel */}
      <div className="absolute inset-0 grid place-items-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-[0_16px_32px_rgba(0,0,0,0.15)] animate-[scale-in_220ms_cubic-bezier(0.2,0.8,0.2,1)_both] relative overflow-hidden">

          {/* Gradient accent at top */}
          <div className="h-1.5 bg-gradient-to-r from-indigo-500 via-indigo-600 to-indigo-500" />

          {/* Content */}
          <div className="p-8 text-center">
            {/* Animated Illustration */}
            <div className="mb-6 relative h-32 flex items-center justify-center">
              {/* Simplified sidebar illustration with pulsing arrow */}
              <div className="relative">
                {/* Sidebar representation */}
                <div className="w-12 h-24 bg-slate-200 rounded-lg border border-slate-300 flex flex-col items-center justify-start p-2 gap-2">
                  <div className="w-6 h-6 bg-indigo-600 rounded flex items-center justify-center">
                    {/* Zap/Lightning icon */}
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                      <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
                    </svg>
                  </div>
                  <div className="w-6 h-1 bg-slate-300 rounded" />
                  <div className="w-6 h-1 bg-slate-300 rounded" />
                </div>

                {/* Animated pulsing arrow pointing LEFT to the sidebar icon */}
                <div className="absolute -right-16 top-2 animate-pulse-arrow">
                  <svg width="40" height="24" viewBox="0 0 40 24" fill="none">
                    <path
                      d="M38 12 L10 12 M10 12 L16 6 M10 12 L16 18"
                      stroke="#4f46e5"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* Heading */}
            <h2 className="text-2xl font-semibold text-slate-900 mb-2">
              Welcome to PolarTask! 👋
            </h2>

            {/* Subtitle */}
            <p className="text-base text-slate-600 mb-4">
              The integrated workspace for inbox teams
            </p>

            {/* Main message */}
            <p className="text-lg text-slate-700 font-normal mb-6">
              PolarTask now lives in your sidebar
            </p>

            {/* Subtext with standalone icon above */}
            <div className="mb-8">
              {/* Large standalone zap icon */}
              <div className="flex justify-center mb-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-indigo-600">
                    <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" fill="currentColor" />
                  </svg>
                </div>
              </div>

              {/* Text referencing the icon */}
              <p className="text-sm text-slate-600 text-center">
                Find PolarTask anytime by clicking the zap icon in your Gmail sidebar
              </p>
            </div>

            {/* CTA Button */}
            <button
              onClick={handleDismiss}
              className="w-full rounded-xl bg-indigo-600 px-6 py-3 text-white font-semibold shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-400 active:scale-[0.98] transition-all"
            >
              Got it!
            </button>
          </div>
        </div>
      </div>

      {/* Animations */}
      <style>{`
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes scale-in {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        @keyframes pulse-arrow {
          0%, 100% {
            opacity: 0.4;
            transform: translateX(0);
          }
          50% {
            opacity: 1;
            transform: translateX(-4px);
          }
        }

        .animate-pulse-arrow {
          animation: pulse-arrow 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }
      `}</style>
    </div>
  )
}
