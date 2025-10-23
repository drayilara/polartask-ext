// src/components/InviteFailureScreens.tsx
import * as React from "react"
import { getAuth, signOut } from "firebase/auth/web-extension"
import { clearInviteContext } from "~/utils/inviteContext"

export type InviteFailureCode =
  | "INVITE_EMAIL_MISMATCH"
  | "INVITE_EXPIRED"
  | "INVITE_NOT_FOUND"
  | "WORKSPACE_NOT_FOUND"
  | "ALREADY_MEMBER"
  | "INTERNAL"
  | string

export type InviteFailure = {
  inviteId: string
  code: InviteFailureCode
  message: string
  workspaceId?: string | null
  expectedEmail?: string | null
  inviterEmail?: string | null
}

export type InviteFailureActions = {
  onRequestResend?: () => void
  onOpenWorkspace?: (workspaceId?: string | null) => void
  onCreatePersonalWorkspace?: () => void
  onRetry?: () => void
  onDismiss?: () => void
  onNotifyInviter?: (inviterEmail: string) => void
}

/* ---------- shared helpers ---------- */

function logBreadcrumb(code: string, meta: Partial<InviteFailure>) {
  try {
    console.info("[invite-failure]", code, {
      inviteId: meta.inviteId,
      workspaceId: meta.workspaceId,
      expectedEmail: meta.expectedEmail,
      inviterEmail: meta.inviterEmail
    })
  } catch {}
}

async function hardLogout() {
  try {
    await signOut(getAuth())
    await clearInviteContext()
  } catch {}
}

/* ---------- shared UI bits ---------- */

function Card({
  title,
  children,
  icon,
  showClose = false,
  onClose
}: {
  title: string
  children: React.ReactNode
  icon?: React.ReactNode
  showClose?: boolean
  onClose?: () => void
}) {
  return (
    <div className="relative w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      {showClose ? (
        <button
          type="button"
          aria-label="Dismiss"
          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900 focus:outline-none"
          onClick={onClose}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 18L18 6M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : null}
      <div className="flex items-start gap-3">
        <div className="shrink-0">{icon ?? <DefaultIcon />}</div>
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          <div className="mt-2 text-sm text-gray-600">{children}</div>
        </div>
      </div>
    </div>
  )
}

function DefaultIcon() {
  return (
    <div className="h-9 w-9 rounded-full bg-amber-100 flex items-center justify-center">
      <svg className="h-5 w-5 text-amber-700" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 8v4m0 4h.01M12 2a10 10 0 100 20 10 10 0 000-20z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

function Button({
  children,
  onClick,
  kind = "primary"
}: {
  children: React.ReactNode
  onClick?: () => void
  kind?: "primary" | "secondary" | "ghost"
}) {
  const base = "px-4 py-2 rounded-md text-sm font-medium transition focus:outline-none"
  const styles =
    kind === "primary"
      ? "bg-blue-600 text-white hover:bg-blue-700"
      : kind === "secondary"
      ? "bg-gray-100 text-gray-900 hover:bg-gray-200"
      : "text-gray-600 hover:text-gray-900"
  return (
    <button type="button" onClick={onClick} className={`${base} ${styles}`}>
      {children}
    </button>
  )
}

/* ---------- small meta block ---------- */

function InvitedMeta({
  expectedEmail,
  inviterEmail
}: {
  expectedEmail?: string | null
  inviterEmail?: string | null
}) {
  if (!expectedEmail && !inviterEmail) return null
  return (
    <div className="mt-2 space-y-1">
      {expectedEmail ? (
        <p>
          <span className="text-gray-500">Invited email:&nbsp;</span>
          <strong className="text-gray-800 break-all">{expectedEmail}</strong>
        </p>
      ) : null}
      {inviterEmail ? (
        <p>
          <span className="text-gray-500">Invited by:&nbsp;</span>
          <strong className="text-gray-800 break-all">{inviterEmail}</strong>
        </p>
      ) : null}
    </div>
  )
}

/* ---------- individual cards ---------- */

/** Mismatch: user signed in with wrong Google account.
    No close button; you already auto-logout + show Welcome elsewhere. */
export function InviteEmailMismatchCard({
  failure
}: {
  failure: InviteFailure
}) {
  logBreadcrumb("INVITE_EMAIL_MISMATCH", failure)
  const expectedEmail = failure.expectedEmail ?? null
  const inviterEmail = failure.inviterEmail ?? null

  return (
    <Card title="This invite was sent to a different email" showClose={false}>
      <p>You’re signed in with a different Google account than the one this invite was sent to.</p>
      <InvitedMeta expectedEmail={expectedEmail} inviterEmail={inviterEmail} />
      {/* MVP: no actions here; Canvas handles the flow. */}
    </Card>
  )
}

/** Expired: invite older than policy; usually deleted on claim attempt */
export function InviteExpiredCard({
  failure
}: {
  failure: InviteFailure
}) {
  logBreadcrumb("INVITE_EXPIRED", failure)
  const expectedEmail = failure.expectedEmail ?? null
  const inviterEmail = failure.inviterEmail ?? null

  return (
    <Card
      title="Invite link expired"
      showClose={true}
      onClose={async () => {
        logBreadcrumb("DISMISS_EXPIRED", failure)
        await hardLogout()
      }}
    >
      <p>This invite has expired. Ask your admin to send a fresh invite, or create a personal workspace to get started.</p>
      <InvitedMeta expectedEmail={expectedEmail} inviterEmail={inviterEmail} />
    </Card>
  )
}

/** Not found (deleted or wrong id) */
export function InviteNotFoundCard({
  failure
}: {
  failure: InviteFailure
}) {
  logBreadcrumb("INVITE_NOT_FOUND", failure)
  const expectedEmail = failure.expectedEmail ?? null
  const inviterEmail = failure.inviterEmail ?? null

  return (
    <Card
      title="Invite not found"
      showClose={true}
      onClose={async () => {
        logBreadcrumb("DISMISS_NOT_FOUND", failure)
        await hardLogout()
      }}
    >
      <p>We couldn’t find this invite. It may have been deleted or the link is incorrect.</p>
      <InvitedMeta expectedEmail={expectedEmail} inviterEmail={inviterEmail} />
    </Card>
  )
}

/** Workspace missing or deleted */
export function WorkspaceNotFoundCard({
  failure
}: {
  failure: InviteFailure
}) {
  logBreadcrumb("WORKSPACE_NOT_FOUND", failure)
  const expectedEmail = failure.expectedEmail ?? null
  const inviterEmail = failure.inviterEmail ?? null

  return (
    <Card
      title="Workspace not available"
      showClose={true}
      onClose={async () => {
        logBreadcrumb("DISMISS_WORKSPACE_NOT_FOUND", failure)
        await hardLogout()
      }}
    >
      <p>The workspace linked to this invite no longer exists. You can ask your admin to set it up again, or start with a personal workspace.</p>
      <InvitedMeta expectedEmail={expectedEmail} inviterEmail={inviterEmail} />
    </Card>
  )
}

/** Already a member: just open it (or set active) */
export function AlreadyMemberCard({
  failure
}: {
  failure: InviteFailure
}) {
  logBreadcrumb("ALREADY_MEMBER", failure)
  return (
    <Card
      title="You’re already a member"
      showClose={true}
      onClose={async () => {
        logBreadcrumb("DISMISS_ALREADY_MEMBER", failure)
        await hardLogout()
      }}
    >
      <p>You already belong to this workspace. Open it to continue where you left off.</p>
    </Card>
  )
}

/** Generic catch-all */
export function GenericInviteFailureCard({
  failure
}: {
  failure: InviteFailure
}) {
  logBreadcrumb("GENERIC_INVITE_FAILURE", failure)
  const expectedEmail = failure.expectedEmail ?? null
  const inviterEmail = failure.inviterEmail ?? null

  return (
    <Card
      title="We couldn’t process your invite"
      showClose={true}
      onClose={async () => {
        logBreadcrumb("DISMISS_GENERIC", failure)
        await hardLogout()
      }}
    >
      <p className="break-words">
        {failure.message || "Something went wrong while processing this invite."}
      </p>
      <InvitedMeta expectedEmail={expectedEmail} inviterEmail={inviterEmail} />
    </Card>
  )
}

/* ---------- smart wrapper ---------- */

export function InviteFailurePanel({
  failure,
  expectedEmail // kept for backward-compat; prefer failure.expectedEmail
}: {
  failure: InviteFailure
  expectedEmail?: string
}) {
  const resolvedFailure: InviteFailure = {
    ...failure,
    expectedEmail: failure.expectedEmail ?? expectedEmail ?? null
  }

  switch (resolvedFailure.code) {
    case "INVITE_EMAIL_MISMATCH":
      return <InviteEmailMismatchCard failure={resolvedFailure} />
    case "INVITE_EXPIRED":
      return <InviteExpiredCard failure={resolvedFailure} />
    case "INVITE_NOT_FOUND":
      return <InviteNotFoundCard failure={resolvedFailure} />
    case "WORKSPACE_NOT_FOUND":
      return <WorkspaceNotFoundCard failure={resolvedFailure} />
    case "ALREADY_MEMBER":
      return <AlreadyMemberCard failure={resolvedFailure} />
    default:
      return <GenericInviteFailureCard failure={resolvedFailure} />
  }
}

/* ---------------------------------------
   TODOs for V2 (kept here for convenience)
   ---------------------------------------
   - Wire real actions back in when needed:
     - onRequestResend: mailto:inviterEmail or queue backend notification
     - onOpenWorkspace: setActiveWorkspaceForUser(db, uid, wsId) then refresh
     - onCreatePersonalWorkspace: ensurePrimaryWorkspace(db, user)
     - onRetry: re-run claimInviteForContext, or location.reload()
     - onDismiss: signOut() or close panel

   - Styling notes:
     - Close (X) is hidden for INVITE_EMAIL_MISMATCH by design.
     - Cards are self-contained and safe in Shadow DOM.
*/