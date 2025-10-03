// src/components/Canvas.tsx
// @ts-nocheck
import React, { useEffect, useRef, useState } from "react"
import WelcomeScreen from "./Welcome"
import { useAuth } from "../hooks/useAuth"
import { InviteFailurePanel } from "./InviteFailureScreens"
import DashboardWrapper from "./Dashboard"
import {useUser} from "~/hooks/useUser"

type Props = { canvasRef: React.RefObject<HTMLDivElement> }

type MismatchNotice = {
  code: "INVITE_EMAIL_MISMATCH"
  expectedEmail?: string | null
  inviterEmail?: string | null
  message?: string | null
  at?: number
}

export default function Canvas({ canvasRef }: Props) {
  const {
    user,
    loading,
    error,
    signIn,
    softLogOut,
    hardLogOut,
    inviteFailures,
    clearInviteFailures
  } = useAuth()

  const {userDoc} = useUser()

  console.log("userDoc: ", userDoc)

  const failure = inviteFailures[0] || null
  const [mismatchNotice, setMismatchNotice] = useState<MismatchNotice | null>(null)

  // Auto-logout on email mismatch, but leave a friendly breadcrumb
  useEffect(() => {
    if (user && failure?.code === "INVITE_EMAIL_MISMATCH") {
      setMismatchNotice({
        code: "INVITE_EMAIL_MISMATCH",
        expectedEmail: failure.expectedEmail ?? null,
        inviterEmail: failure.inviterEmail ?? null,
        message: failure.message || "This invite was sent to a different Google account.",
        at: Date.now()
      })
      softLogOut()
    }
  }, [user, failure, softLogOut])

  const handleSignIn = () => {
    setMismatchNotice(null)
    signIn()
  }

  return (
    <div
      ref={canvasRef}
      className="w-full h-full min-w-0 min-h-0 bg-white rounded-2xl overflow-scroll"
    >
      <div className="flex items-center justify-center w-full h-full">
        {loading ? (
          <div className="text-gray-500 text-sm">Loading…</div>
        ) : error ? (
          <div className="max-w-lg w-full rounded-md border border-red-200 bg-red-50 text-red-800 text-sm px-4 py-3">
            {error}
          </div>
        ) : user ? (
          failure ? (
            // Panel no longer takes `actions`; it reads failure only.
            <InviteFailurePanel
              failure={failure}
              expectedEmail={failure.expectedEmail ?? undefined}
            />
          ) : (
            <DashboardWrapper />
          )
        ) : (
          <div className="flex flex-col items-center justify-center w-full h-full">
            {mismatchNotice?.code === "INVITE_EMAIL_MISMATCH" && (
              <div className="max-w-lg w-full mb-6 rounded-md border border-amber-200 bg-amber-50 text-amber-900 text-sm px-4 py-3">
                <div className="font-semibold mb-1">
                  This invite was sent to a different Google account.
                </div>
                {mismatchNotice.expectedEmail ? (
                  <div>
                    Please sign in with:&nbsp;
                    <span className="font-medium">
                      {mismatchNotice.expectedEmail}
                    </span>
                  </div>
                ) : (
                  <div>Please sign in with the invited account.</div>
                )}
                {mismatchNotice.inviterEmail && (
                  <div className="mt-1 text-xs text-amber-800">
                    Invited by: {mismatchNotice.inviterEmail}
                  </div>
                )}
                <div className="mt-3">
                  <button
                    onClick={handleSignIn}
                    className="px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                  >
                    Sign in with invited account
                  </button>
                  <button
                    onClick={() => {
                      setMismatchNotice(null)
                    }}
                    className="ml-2 px-3 py-2 rounded-md text-sm text-gray-600 hover:text-gray-900"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {!mismatchNotice && <WelcomeScreen onSignIn={handleSignIn} />}
          </div>
        )}
      </div>
    </div>
  )
}