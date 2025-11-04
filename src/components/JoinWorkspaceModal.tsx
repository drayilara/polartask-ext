import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react"
import { useState } from "react"
import { db } from "~/utils/firebase"
import { claimInviteForContext } from "~/utils/db"
import type { User } from "firebase/auth/web-extension"
import { clearInviteContext } from "~/utils/inviteContext"

interface JoinWorkspaceModalProps {
  open: boolean
  onClose: () => void
  workspaceName: string
  inviteId: string
  workspaceId: string
  userEmail: string
  user: User
  onSuccess: (workspaceId: string) => void
  onError: (error: { code: string; message: string }) => void
}

export default function JoinWorkspaceModal({
  open,
  onClose,
  workspaceName,
  inviteId,
  workspaceId,
  userEmail,
  user,
  onSuccess,
  onError
}: JoinWorkspaceModalProps) {
  const [isJoining, setIsJoining] = useState(false)

  const handleJoin = async () => {
    setIsJoining(true)
    try {
      const result = await claimInviteForContext(db, user, { inviteId, workspaceId })

      if (result.ok) {
        // Clear Chrome storage first
        await clearInviteContext()

        // Clear hash parameters (params are in hash, not query string)
        const hash = window.location.hash || ""
        const qIndex = hash.indexOf("?")
        if (qIndex >= 0) {
          const baseHash = hash.slice(0, qIndex)
          const queryString = hash.slice(qIndex + 1)
          const params = new URLSearchParams(queryString)
          params.delete("inviteId")
          params.delete("workspaceId")
          params.delete("email")
          params.delete("workspaceName")
          const newQuery = params.toString()
          window.location.hash = newQuery ? `${baseHash}?${newQuery}` : baseHash
        }

        // Wait for hash update to complete before reloading (prevents race condition)
        await new Promise(resolve => setTimeout(resolve, 100))

        // Notify parent of success
        onSuccess(result.workspaceId)
        onClose()
      } else {
        onError({
          code: result.code || "UNKNOWN_ERROR",
          message: result.message || "Failed to join workspace"
        })
        onClose()
      }
    } catch (err) {
      onError({
        code: "EXCEPTION",
        message: err instanceof Error ? err.message : "An unexpected error occurred"
      })
      onClose()
    } finally {
      setIsJoining(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm transition-opacity duration-220" />

      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl transition-all duration-220">
          <DialogTitle className="text-lg font-semibold text-slate-900 mb-2">
            Join Workspace
          </DialogTitle>

          <p className="text-sm text-slate-600 mb-1">
            You've been invited to join <span className="font-semibold text-slate-900">{workspaceName}</span>.
          </p>

          <p className="text-sm text-slate-500 mb-6">
            Joining as: <span className="font-medium text-slate-700">{userEmail}</span>
          </p>

          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isJoining}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleJoin}
              disabled={isJoining}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isJoining ? "Joining..." : "Join Workspace"}
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  )
}
