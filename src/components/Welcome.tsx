import { useState, useEffect } from "react"
import GetHelpModal from "./GetHelpModal"
import FirstTimeUserModal from "./FirstTimeUserModal"
import { ToastProvider } from "~/context/ToastContext"
import ToastContainer from "./Toast"
import { track } from "~/utils/analytics"
import { getInviteContext } from "~/utils/inviteContext"

export default function WelcomeScreen({ onSignIn }) {
  const [helpModalOpen, setHelpModalOpen] = useState(false)
  const [showFirstTimeModal, setShowFirstTimeModal] = useState(false)
  const [inviteParams, setInviteParams] = useState<{
    email: string | null
    workspaceName: string | null
  }>({ email: null, workspaceName: null })

  // Check if this is first-time install
  // If firstTimeInstall is undefined, user has never seen the modal before
  // Once dismissed, it's set to false and persists forever
  useEffect(() => {
    chrome.storage.local.get("firstTimeInstall", (result) => {
      if (result.firstTimeInstall === undefined) {
        setShowFirstTimeModal(true)
      }
    })
  }, [])

  useEffect(() => {
    async function loadInviteParams() {
      const ctx = await getInviteContext()
      if (ctx) {
        setInviteParams({
          email: ctx.email || null,
          workspaceName: ctx.workspaceName || null
        })
      }
    }
    loadInviteParams()
  }, [])

  const handleSignIn = () => {
    track.userLoggedIn()
    onSignIn()
  }

  const hasInvite = inviteParams.email && inviteParams.workspaceName

  return (
    <ToastProvider>
      <div className="h-full w-full bg-slate-50 relative overflow-hidden flex items-center justify-center">
        {/* soft radial glow */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[-40%] h-[60%] rounded-full blur-3xl opacity-40 bg-gradient-to-t from-indigo-200/60 via-indigo-100/40 to-transparent" />

        {/* Content container */}
        <div className="mx-auto max-w-5xl px-4 animate-fade-in">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">
              Welcome to <span className="text-slate-900">PolarTask</span>
            </h1>
            <p className="mt-4 text-slate-600 md:text-lg">
              Manage your tasks right inside Gmail. Stay organized and get more done with a simple, powerful interface.
            </p>

            {/* Primary CTA */}
            <div className="mt-10 flex flex-col items-center gap-4">
              {hasInvite && (
                <p className="text-sm text-slate-700 mb-2">
                  You've been invited to join <span className="font-semibold text-slate-900">{inviteParams.workspaceName}</span>
                </p>
              )}
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-3 rounded-2xl bg-indigo-600 px-5 py-3 text-white font-medium shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-400 active:scale-[0.98] transition-all"
                aria-label={hasInvite ? `Join ${inviteParams.workspaceName} as ${inviteParams.email}` : "Sign in with Google"}
              >
                <GoogleG />
                {hasInvite ? (
                  <span className="flex flex-col items-start gap-0.5">
                    <span className="text-xs opacity-90">Join {inviteParams.workspaceName} as</span>
                    <span className="font-semibold">{inviteParams.email}</span>
                  </span>
                ) : (
                  "Sign in with Google"
                )}
              </button>

              {/* Help link per spec: underline + brand color */}
              <button
                onClick={() => setHelpModalOpen(true)}
                className="text-indigo-600 underline underline-offset-2 hover:text-indigo-700 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-400 rounded"
              >
                Can't sign in? Get help
              </button>

              {/* Privacy policy link */}
              <p className="text-xs text-slate-500">
                By signing in, you agree to our{' '}
                <a
                  href="https://polartask.cc/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 underline underline-offset-2 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-indigo-400 rounded"
                >
                  Privacy Policy
                </a>
              </p>
            </div>

            {/* Feature highlights */}
            <div className="mt-16 flex items-center justify-center gap-3">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-200 bg-white/80 backdrop-blur-sm">
                <BoltIcon />
                <span className="text-sm text-slate-700 font-medium">Quick capture</span>
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-200 bg-white/80 backdrop-blur-sm">
                <KanbanIcon />
                <span className="text-sm text-slate-700 font-medium">Kanban view</span>
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-200 bg-white/80 backdrop-blur-sm">
                <CogPairIcon />
                <span className="text-sm text-slate-700 font-medium">Fully integrated</span>
              </div>
            </div>
          </div>
        </div>

        {/* Help Modal */}
        <GetHelpModal open={helpModalOpen} onClose={() => setHelpModalOpen(false)} />

        {/* First Time User Modal */}
        <FirstTimeUserModal open={showFirstTimeModal} onClose={() => setShowFirstTimeModal(false)} />

        {/* Toast Container */}
        <ToastContainer />

        <style>{`
          @keyframes fade-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
          .animate-fade-in { animation: fade-in 220ms cubic-bezier(0.2,0.8,0.2,1) both; }
        `}</style>
      </div>
    </ToastProvider>
  )
}

function GoogleG({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden xmlns="http://www.w3.org/2000/svg" className="-ml-1">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.157 7.96 3.04l5.657-5.657C34.671 6.053 29.671 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.651-.389-3.917z"/>
      <path fill="#FF3D00" d="M6.306 14.691l6.571 4.817C14.76 15.108 19.03 12 24 12c3.059 0 5.842 1.157 7.96 3.04l5.657-5.657C34.671 6.053 29.671 4 24 4 16.318 4 9.688 8.337 6.306 14.691z"/>
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.197l-6.197-5.238C29.136 35.091 26.708 36 24 36c-5.202 0-9.617-3.317-11.278-7.957l-6.54 5.037C9.518 39.52 16.227 44 24 44z"/>
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.79 2.231-2.226 4.139-4.091 5.565l.003-.002 6.197 5.238C35.164 40.45 40 37 42.395 31.724 43.104 30.045 43.545 28.077 43.545 26c0-2.046-.334-4.016-.934-5.917z"/>
    </svg>
  )
}

function BoltIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-indigo-600">
      <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" fill="currentColor" />
    </svg>
  )
}

function KanbanIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-indigo-600">
      <rect x="3" y="4" width="5" height="16" rx="1.5" fill="currentColor" opacity=".9" />
      <rect x="10" y="4" width="5" height="10" rx="1.5" fill="currentColor" opacity=".6" />
      <rect x="17" y="4" width="4" height="13" rx="1.5" fill="currentColor" opacity=".3" />
    </svg>
  )
}

function CogPairIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-indigo-600">
      <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {/* Gear A */}
        <circle cx="9" cy="9" r="2.6"/>
        <path d="M9 5.6V4.2"/>
        <path d="M12.4 9h1.4"/>
        <path d="M9 12.4v1.4"/>
        <path d="M5.6 9H4.2"/>
        <path d="M7.2 6.8l-1-1"/>
        <path d="M10.8 6.8l1-1"/>
        <path d="M7.2 11.2l-1 1"/>
        <path d="M10.8 11.2l1 1"/>
        {/* Gear B */}
        <circle cx="15.5" cy="14.5" r="2.6"/>
        <path d="M15.5 11.1v-1.4"/>
        <path d="M18.9 14.5h1.4"/>
        <path d="M15.5 17.9v1.4"/>
        <path d="M12.1 14.5h-1.4"/>
        <path d="M13.7 12.3l-1-1"/>
        <path d="M17.3 12.3l1-1"/>
        <path d="M13.7 16.7l-1 1"/>
        <path d="M17.3 16.7l1 1"/>
      </g>
    </svg>
  )
}
