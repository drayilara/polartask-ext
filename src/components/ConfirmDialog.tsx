import { useState, useEffect, useRef } from "react"
import Portal from "~/components/Portal"

type ConfirmDialogProps = {
  open: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  title: string
  entityName?: string // Name of the item being deleted (e.g., "Project Alpha")
  description: React.ReactNode
  confirmText?: string
  requireTyping?: string // Email/name to type for confirmation
  danger?: boolean // Red styling for destructive actions (default true)
}

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  entityName,
  description,
  confirmText = "Delete",
  requireTyping,
  danger = true
}: ConfirmDialogProps) {
  const [typedText, setTypedText] = useState("")
  const [loading, setLoading] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)

  const isValid = requireTyping ? typedText === requireTyping : true

  // Focus cancel button by default (safe action)
  useEffect(() => {
    if (open) {
      cancelRef.current?.focus()
    }
  }, [open])

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape to cancel
      if (e.key === "Escape") {
        e.preventDefault()
        handleClose()
      }
      // Enter to confirm (only if valid and no typing required, or input is focused)
      if (e.key === "Enter" && isValid && !loading) {
        e.preventDefault()
        handleConfirm()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, isValid, loading])

  const handleConfirm = async () => {
    if (!isValid || loading) return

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

  if (!open) return null

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[10000] flex items-center justify-center"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-desc"
      >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]"
      />

      {/* Modal Panel */}
      <div className="absolute inset-0 grid place-items-center p-4">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.10)] animate-[scale-in_var(--motion-d3)_var(--ease-standard)_both]">
          <div className="p-5">
            <div className="flex items-start gap-3">
              {/* Icon */}
              <div
                className={`shrink-0 grid place-items-center size-9 rounded-xl ring-1 animate-[pulse-in_var(--motion-d2)_ease-out] ${
                  danger
                    ? "bg-rose-50 text-rose-600 ring-rose-200"
                    : "bg-indigo-50 text-indigo-600 ring-indigo-200"
                }`}
                aria-hidden="true"
              >
                {danger ? <TrashIcon /> : <InfoIcon />}
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1">
                <h2 id="confirm-title" className="text-base font-semibold text-slate-900">
                  {title}
                </h2>
                {entityName && (
                  <p className="text-sm text-slate-700 mt-0.5 truncate">{entityName}</p>
                )}
                <div id="confirm-desc" className="text-sm text-slate-600 mt-2">
                  {description}
                </div>
              </div>
            </div>

            {/* Type-to-confirm input */}
            {requireTyping && (
              <div className="mt-4">
                <label
                  htmlFor="confirm-input"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Type <strong className="text-slate-900">{requireTyping}</strong> to confirm:
                </label>
                <input
                  id="confirm-input"
                  type="text"
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder={requireTyping}
                  disabled={loading}
                  className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400 transition-all duration-[120ms] disabled:opacity-50 disabled:cursor-not-allowed"
                  autoFocus={!!requireTyping}
                />
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                ref={cancelRef}
                onClick={handleClose}
                disabled={loading}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirm}
                disabled={!isValid || loading}
                className={`rounded-xl px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-[120ms] ${
                  danger
                    ? isValid && !loading
                      ? "bg-rose-600 text-white hover:bg-rose-500 focus:ring-rose-400 active:scale-[0.98]"
                      : "bg-slate-200 text-slate-500 cursor-not-allowed"
                    : isValid && !loading
                    ? "bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-400 active:scale-[0.98]"
                    : "bg-slate-200 text-slate-500 cursor-not-allowed"
                }`}
              >
                {loading ? "Processing…" : confirmText}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    </Portal>
  )
}

/* ====== Icons ====== */
function TrashIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M3 6h18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M8 6v-1a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M19 6l-1 13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function InfoIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M12 8v4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle
        cx="12"
        cy="16"
        r="1"
        fill="currentColor"
      />
    </svg>
  )
}
