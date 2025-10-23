import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react"
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline"
import { saveInviteContext } from "~/utils/inviteContext"

interface EmailMismatchModalProps {
  open: boolean
  onClose: () => void
  workspaceName: string
  expectedEmail: string
  currentEmail: string
  inviteId: string
  workspaceId: string
  onSignOut: () => void
}

export default function EmailMismatchModal({
  open,
  onClose,
  workspaceName,
  expectedEmail,
  currentEmail,
  inviteId,
  workspaceId,
  onSignOut
}: EmailMismatchModalProps) {
  const handleSwitchAccount = async () => {
    // Store the pending invite context before signing out
    await saveInviteContext({ inviteId, workspaceId, email: expectedEmail, workspaceName })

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

    // Trigger soft logout (will preserve invite context)
    onSignOut()
    onClose()
  }

  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm transition-opacity duration-220" />

      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl transition-all duration-220">
          <div className="flex items-start gap-3 mb-4">
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
              <ExclamationTriangleIcon className="w-5 h-5 text-amber-600" />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-lg font-semibold text-slate-900 mb-1">
                Wrong Account
              </DialogTitle>
              <p className="text-sm text-slate-600">
                This invite to <span className="font-semibold text-slate-900">{workspaceName}</span> was sent to a different email address.
              </p>
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 mb-6 space-y-2">
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Current account
            </div>
            <div className="text-sm font-medium text-slate-700">
              {currentEmail}
            </div>

            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide mt-3">
              Required account
            </div>
            <div className="text-sm font-semibold text-indigo-600">
              {expectedEmail}
            </div>
          </div>

          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-400 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSwitchAccount}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-400 transition-colors"
            >
              Sign in with {expectedEmail}
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  )
}
