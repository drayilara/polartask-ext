// src/components/Canvas.tsx
// @ts-nocheck
import React, { useEffect, useRef, useState } from "react"
import WelcomeScreen from "./Welcome"
import { useAuth } from "../hooks/useAuth"
import { InviteFailurePanel } from "./InviteFailureScreens"
import DashboardWrapper from "./Dashboard"
import {useUser} from "~/hooks/useUser"
import { useWorkspace } from "~/hooks/useWorkspace"
import { useProjects } from "~/hooks/useProjects"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useCurrentUserRole } from "~/hooks/useCurrentUserRole"
import { initAnalytics, identifyUser, setUserProperties, track, resetAnalytics } from "~/utils/analytics"
import { PortalProvider } from "~/context/PortalContext"
import EmailMismatchModal from "./EmailMismatchModal"
import TrialExpiredModal from "./TrialExpiredModal"
import FreeReadOnlyModal from "./FreeReadOnlyModal"
import { readPolarParamsFromLocation } from "~/utils/readPolarUrl"
import { isTrialExpired, exceedsFreeLimits, isReadOnlyMode } from "~/utils/planLimits"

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
  const { workspace } = useWorkspace(userDoc?.activeWorkspaceId)
  const { projects } = useProjects(userDoc?.activeWorkspaceId)
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { role } = useCurrentUserRole(userDoc?.activeWorkspaceId, userDoc?.uid)

  console.log("userDoc: ", userDoc)

  const failure = inviteFailures[0] || null
  const [mismatchNotice, setMismatchNotice] = useState<MismatchNotice | null>(null)

  // Check if trial expired and exceeds free limits
  const showTrialExpiredModal =
    workspace &&
    isTrialExpired(workspace) &&
    exceedsFreeLimits(workspace, projects.length, members.length)

  // Read-only mode for free plan with >1 members
  const inReadOnlyMode = workspace && isReadOnlyMode(workspace, members.length)
  const [showFreeReadOnlyModal, setShowFreeReadOnlyModal] = useState(false)

  // Show read-only modal on load (when in read-only mode)
  useEffect(() => {
    if (inReadOnlyMode && !showTrialExpiredModal) {
      setShowFreeReadOnlyModal(true)
    } else {
      setShowFreeReadOnlyModal(false)
    }
  }, [inReadOnlyMode, showTrialExpiredModal])

  // Email mismatch modal state (for invite errors)
  const [mismatchModalOpen, setMismatchModalOpen] = useState(false)
  const [inviteParams, setInviteParams] = useState<{
    inviteId: string | null
    workspaceId: string | null
    email: string | null
    workspaceName: string | null
  }>({ inviteId: null, workspaceId: null, email: null, workspaceName: null })

  // Initialize analytics when component mounts
  useEffect(() => {
    initAnalytics()
  }, [])

  // Track first workspace creation for new users
  const [hasTrackedFirstWorkspace, setHasTrackedFirstWorkspace] = useState(false)

  // Track extension opened and identify user
  useEffect(() => {
    if (user && userDoc) {
      // Identify user
      identifyUser(user.uid, {
        email: user.email || undefined,
        displayName: user.displayName || userDoc.displayName || undefined,
        createdAt: user.metadata.creationTime ? new Date(user.metadata.creationTime) : undefined
      })

      // Check if this is a new user's first workspace (created automatically)
      // The default workspace is called "Untitled Workspace"
      if (!hasTrackedFirstWorkspace && userDoc.workspaceIds?.length === 1) {
        // Check if the user account was created very recently (within last 5 minutes)
        const accountCreationTime = user.metadata.creationTime ? new Date(user.metadata.creationTime).getTime() : 0
        const now = Date.now()
        const timeSinceCreation = now - accountCreationTime
        const fiveMinutes = 5 * 60 * 1000

        if (timeSinceCreation < fiveMinutes && userDoc.activeWorkspaceId) {
          // This is likely a brand new user with their auto-created workspace
          track.workspaceCreated(userDoc.activeWorkspaceId, "Untitled Workspace")
          track.activationMilestoneReached('first_workspace', {
            workspaceId: userDoc.activeWorkspaceId,
            timeToMilestoneMs: 0 // Instant, as it's auto-created
          })
          setHasTrackedFirstWorkspace(true)
        }
      }

      // Calculate session metrics
      const now = new Date().toISOString()
      const lastActiveAt = userDoc.lastActiveAt
      let daysSinceLastActive = 0

      if (lastActiveAt) {
        const lastActiveDate = typeof lastActiveAt === 'string' ? new Date(lastActiveAt) : lastActiveAt.toDate?.() || lastActiveAt
        const diffMs = Date.now() - lastActiveDate.getTime()
        daysSinceLastActive = Math.floor(diffMs / (1000 * 60 * 60 * 24))
      }

      // Set user properties with session tracking
      setUserProperties({
        email: user.email || undefined,
        displayName: user.displayName || userDoc.displayName || undefined,
        workspaceCount: userDoc.workspaceIds?.length || 0,
        activeWorkspaceId: userDoc.activeWorkspaceId || undefined,
        // Session tracking
        lastActiveAt: now,
        daysSinceLastActive: daysSinceLastActive,
        totalSessions: (userDoc.totalSessions || 0) + 1,
      })

      // Track extension opened (this is the main event for DAU tracking)
      track.extensionOpened(userDoc.activeWorkspaceId)

      // Only track session update for returning users (not on every open)
      // This helps detect churn by tracking when users come back after being away
      if (daysSinceLastActive > 0) {
        track.sessionUpdated({
          workspaceId: userDoc.activeWorkspaceId,
          totalSessions: (userDoc.totalSessions || 0) + 1,
          daysSinceLastActive: daysSinceLastActive
        })
      }
    }
  }, [user, userDoc])

  // Reset analytics on logout
  useEffect(() => {
    if (!user) {
      resetAnalytics()
    }
  }, [user])

  // Global error handler
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      const context = {
        url: window.location.href,
        userAgent: navigator.userAgent,
        timestamp: new Date().toISOString(),
        workspaceId: userDoc?.activeWorkspaceId,
        userId: user?.uid,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno
      }

      track.errorOccurred({
        errorType: 'javascript_error',
        errorMessage: event.error?.message || event.message,
        errorStack: event.error?.stack,
        context: JSON.stringify(context)
      })
    }

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const context = {
        url: window.location.href,
        userAgent: navigator.userAgent,
        timestamp: new Date().toISOString(),
        workspaceId: userDoc?.activeWorkspaceId,
        userId: user?.uid,
        promiseReason: String(event.reason)
      }

      track.errorOccurred({
        errorType: 'unhandled_promise_rejection',
        errorMessage: event.reason?.message || String(event.reason),
        errorStack: event.reason?.stack,
        context: JSON.stringify(context)
      })
    }

    window.addEventListener('error', handleError)
    window.addEventListener('unhandledrejection', handleUnhandledRejection)

    return () => {
      window.removeEventListener('error', handleError)
      window.removeEventListener('unhandledrejection', handleUnhandledRejection)
    }
  }, [user, userDoc])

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

  // Check for email mismatch when user is authenticated with invite params
  // Note: Actual invite claiming is handled automatically by useAuth
  useEffect(() => {
    if (user && !failure) {
      const params = readPolarParamsFromLocation()

      if (params.inviteId && params.workspaceId && params.email && params.workspaceName) {
        setInviteParams(params)

        // Show email mismatch modal if logged-in email doesn't match invite email
        if (user.email?.toLowerCase() !== params.email.toLowerCase()) {
          setMismatchModalOpen(true)
        }
      }
    }
  }, [user, failure])

  const handleSignIn = () => {
    setMismatchNotice(null)
    signIn()
  }

  return (
    <PortalProvider>
      <div
        ref={canvasRef}
        className="w-full h-full min-w-0 min-h-0 rounded-2xl"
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
              <>
                <DashboardWrapper
                  inReadOnlyMode={inReadOnlyMode}
                  onTriggerReadOnlyModal={() => setShowFreeReadOnlyModal(true)}
                />
                {showTrialExpiredModal && (
                  <TrialExpiredModal
                    workspace={workspace}
                    projectCount={projects.length}
                    memberCount={members.length}
                    userId={userDoc?.uid}
                  />
                )}
                {showFreeReadOnlyModal && !showTrialExpiredModal && (
                  <FreeReadOnlyModal
                    open={showFreeReadOnlyModal}
                    onClose={() => setShowFreeReadOnlyModal(false)}
                    workspace={workspace}
                    userId={userDoc?.uid}
                    memberCount={members.length}
                    userEmail={userDoc?.email}
                    userRole={role}
                  />
                )}
              </>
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

      {/* Email mismatch modal for invite errors */}
      {user && inviteParams.inviteId && inviteParams.workspaceId && inviteParams.email && inviteParams.workspaceName && (
        <EmailMismatchModal
          open={mismatchModalOpen}
          onClose={() => setMismatchModalOpen(false)}
          workspaceName={inviteParams.workspaceName}
          expectedEmail={inviteParams.email}
          currentEmail={user.email || ""}
          inviteId={inviteParams.inviteId}
          workspaceId={inviteParams.workspaceId}
          onSignOut={softLogOut}
        />
      )}
    </PortalProvider>
  )
}