// GiveFeedbackModal.tsx
import { useState, useEffect, useRef } from "react"
import { submitFeedback } from "~/utils/feedbackSupport"
import { useUser } from "~/hooks/useUser"
import { useToast } from "~/hooks/useToast"
import { track } from "~/utils/analytics"

type GiveFeedbackModalProps = {
  open: boolean
  onClose: () => void
}

export default function GiveFeedbackModal({ open, onClose }: GiveFeedbackModalProps) {
  const { userDoc } = useUser()
  const { showToast } = useToast()

  const [message, setMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const maxLength = 1000
  const minLength = 10
  const canSubmit = !isSubmitting && message.trim().length >= minLength

  // Focus textarea on mount
  useEffect(() => {
    if (open) {
      textareaRef.current?.focus()
    }
  }, [open])

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl+Enter to submit
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault()
        if (canSubmit) handleSubmit()
      }
      // Esc to close
      if (e.key === "Escape") {
        e.preventDefault()
        handleClose()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, canSubmit, message, isSubmitting])

  const handleSubmit = async () => {
    setError(null)

    if (message.trim().length < minLength) {
      setError(`Please provide at least ${minLength} characters`)
      return
    }

    setIsSubmitting(true)
    try {
      const result = await submitFeedback(message, userDoc)

      if (result.success) {
        // Track feedback submitted
        track.feedbackSubmitted(userDoc?.activeWorkspaceId)

        showToast({
          type: "success",
          message: "Thank you for your feedback! We appreciate you helping us improve.",
          duration: 5000,
        })
        setMessage("")
        onClose()
      } else {
        setError(result.error || "Failed to submit feedback")
      }
    } catch (err: any) {
      setError(err?.message || "An unexpected error occurred")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    if (!isSubmitting) {
      setMessage("")
      setError(null)
      onClose()
    }
  }

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (e.target.value.length <= maxLength) {
      setMessage(e.target.value)
      setError(null)
    }
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Give Feedback"
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]"
      />

      {/* Modal Panel */}
      <div className="absolute inset-0 grid place-items-center p-4">
        <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.10)] animate-[scale-in_var(--motion-d3)_var(--ease-standard)_both]">
          {/* Header */}
          <div className="p-5 pb-4 flex items-start justify-between border-b border-slate-200">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold text-slate-900">Give Feedback</h2>
              <p className="text-sm text-slate-600 mt-1">
                We'd love to hear your thoughts. Your feedback helps us make PolarTask better.
              </p>
            </div>
            <button
              className="grid place-items-center size-9 rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms]"
              aria-label="Close"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              <XIcon />
            </button>
          </div>

          {/* Body */}
          <div className="px-5 py-4">
            <label htmlFor="feedback-textarea" className="text-sm font-medium text-slate-900">
              Your feedback <span className="text-rose-500">*</span>
            </label>
            <div className="mt-2">
              <textarea
                id="feedback-textarea"
                ref={textareaRef}
                value={message}
                onChange={handleTextChange}
                placeholder="Tell us what works, what doesn't, or what you'd love to see…"
                rows={7}
                disabled={isSubmitting}
                className="w-full min-h-[180px] rounded-2xl border border-slate-300 bg-white p-3 text-[15px] text-slate-900 placeholder:text-slate-400 shadow-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400 resize-none transition-all duration-[120ms] disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <p>This will be sent to our team along with your account information</p>
                <span className={message.length >= maxLength ? "text-rose-600" : ""}>
                  {message.length}/{maxLength}
                </span>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl animate-[item-in_var(--motion-d2)_var(--ease-standard)_both]">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-5 pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
            <button
              onClick={handleClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className={`rounded-xl px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-[120ms] ${
                canSubmit
                  ? "bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-400 active:scale-[0.98]"
                  : "bg-slate-200 text-slate-500 cursor-not-allowed"
              }`}
            >
              {isSubmitting ? "Submitting…" : "Submit Feedback"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ====== Icons ====== */
function XIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
