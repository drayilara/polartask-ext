import { Dialog, Transition } from "@headlessui/react"
import { Fragment, useState } from "react"

type ConfirmDialogProps = {
  open: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  title: string
  description: string
  confirmText?: string
  requireTyping?: string // Email/name to type for confirmation
  danger?: boolean // Red styling for destructive actions
  icon?: "warning" | "info"
}

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = "Confirm",
  requireTyping,
  danger = false,
  icon = "warning"
}: ConfirmDialogProps) {
  const [typedText, setTypedText] = useState("")
  const [loading, setLoading] = useState(false)

  const isValid = requireTyping ? typedText === requireTyping : true

  const handleConfirm = async () => {
    if (!isValid) return

    setLoading(true)
    try {
      await onConfirm()
      setTypedText("")
      onClose()
    } catch (error) {
      console.error("Confirmation action failed:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (!loading) {
      setTypedText("")
      onClose()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && isValid && !loading) {
      handleConfirm()
    }
  }

  return (
    <Transition appear show={open} as={Fragment}>
      <Dialog as="div" className="relative z-[10000]" onClose={handleClose}>
        {/* Backdrop */}
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/50" />
        </Transition.Child>

        {/* Dialog Panel */}
        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white p-6 shadow-xl transition-all">
                {/* Icon and Title */}
                <div className="flex items-start gap-4 mb-4">
                  <div
                    className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center ${
                      danger ? "bg-red-100" : "bg-blue-100"
                    }`}
                  >
                    {icon === "warning" && (
                      <svg
                        className={`w-6 h-6 ${danger ? "text-red-600" : "text-blue-600"}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                        />
                      </svg>
                    )}
                    {icon === "info" && (
                      <svg
                        className={`w-6 h-6 ${danger ? "text-red-600" : "text-blue-600"}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                    )}
                  </div>
                  <div>
                    <Dialog.Title className="text-lg font-semibold text-gray-900">
                      {title}
                    </Dialog.Title>
                    <Dialog.Description className="mt-1 text-sm text-gray-600">
                      {description}
                    </Dialog.Description>
                  </div>
                </div>

                {/* Type-to-confirm input */}
                {requireTyping && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Type <strong>{requireTyping}</strong> to confirm:
                    </label>
                    <input
                      type="text"
                      value={typedText}
                      onChange={(e) => setTypedText(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={requireTyping}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      autoFocus
                      disabled={loading}
                    />
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-3 justify-end mt-6">
                  <button
                    onClick={handleClose}
                    disabled={loading}
                    className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirm}
                    disabled={!isValid || loading}
                    className={`
                      px-4 py-2 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed
                      ${
                        danger
                          ? "bg-red-600 text-white hover:bg-red-700"
                          : "bg-purple-600 text-white hover:bg-purple-700"
                      }
                    `}
                  >
                    {loading ? "Processing..." : confirmText}
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
