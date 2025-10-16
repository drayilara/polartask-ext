// GetHelpModal.tsx
import { useState, useEffect, useRef } from "react"
import { submitSupportRequest, getCategoryLabel, type SupportCategory } from "~/utils/feedbackSupport"
import { useUser } from "~/hooks/useUser"
import { useToast } from "~/hooks/useToast"
import { track } from "~/utils/analytics"

type GetHelpModalProps = {
  open: boolean
  onClose: () => void
}

const SUPPORT_CATEGORIES: SupportCategory[] = [
  "bug_report",
  "feature_request",
  "general_question",
  "account_issue",
  "technical_support",
]

export default function GetHelpModal({ open, onClose }: GetHelpModalProps) {
  const { userDoc } = useUser()
  const { showToast } = useToast()

  const isAuthenticated = !!userDoc?.uid
  const [category, setCategory] = useState<SupportCategory>("general_question")
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const maxLength = 1000
  const minLength = 10

  // Validate email format
  const isValidEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  const canSubmit = !isSubmitting &&
    message.trim().length >= minLength &&
    (isAuthenticated || (email.trim() && isValidEmail(email.trim())))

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

    if (!isAuthenticated && !isValidEmail(email.trim())) {
      setError("Please provide a valid email address")
      return
    }

    setIsSubmitting(true)
    try {
      const result = await submitSupportRequest(
        category,
        message,
        userDoc,
        isAuthenticated ? undefined : email.trim()
      )

      if (result.success) {
        // Track support request sent
        track.supportRequestSent(category, userDoc?.activeWorkspaceId)

        showToast({
          type: "success",
          message: "Your support request has been sent. We'll get back to you soon!",
          duration: 5000,
        })
        setMessage("")
        setEmail("")
        setCategory("general_question")
        onClose()
      } else {
        setError(result.error || "Failed to submit request")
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
      setEmail("")
      setCategory("general_question")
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
      aria-label="Get Help"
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
              <h2 className="text-xl font-semibold text-slate-900">Get Help</h2>
              <p className="text-sm text-slate-600 mt-1">
                Need assistance? Submit a support request and we'll help you out.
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
          <div className="px-5 py-4 space-y-4">
            {/* Category Selector */}
            <div>
              <label htmlFor="help-category" className="text-sm font-medium text-slate-900">
                What can we help you with? <span className="text-rose-500">*</span>
              </label>
              <div className="mt-2 relative">
                <select
                  id="help-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportCategory)}
                  disabled={isSubmitting}
                  className="appearance-none w-full rounded-2xl border border-slate-300 bg-white pr-10 pl-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400 hover:bg-slate-50 transition-colors duration-[120ms] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {SUPPORT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {getCategoryLabel(cat)}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 transition-transform duration-[120ms]">
                  <CaretDownIcon />
                </span>
              </div>
            </div>

            {/* Email field (only for anonymous users) */}
            {!isAuthenticated && (
              <div>
                <label htmlFor="help-email" className="text-sm font-medium text-slate-900">
                  Your email <span className="text-rose-500">*</span>
                </label>
                <div className="mt-2">
                  <input
                    id="help-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      setError(null)
                    }}
                    placeholder="your.email@example.com"
                    disabled={isSubmitting}
                    className="w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400 transition-all duration-[120ms] disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    We'll use this to respond to your request
                  </p>
                </div>
              </div>
            )}

            {/* Message */}
            <div>
              <label htmlFor="help-message" className="text-sm font-medium text-slate-900">
                Tell us more <span className="text-rose-500">*</span>
              </label>
              <div className="mt-2">
                <textarea
                  id="help-message"
                  ref={textareaRef}
                  value={message}
                  onChange={handleTextChange}
                  placeholder="Please describe your issue or question in detail..."
                  rows={6}
                  disabled={isSubmitting}
                  className="w-full min-h-[150px] rounded-2xl border border-slate-300 bg-white p-3 text-[15px] text-slate-900 placeholder:text-slate-400 shadow-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400 resize-none transition-all duration-[120ms] disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <p>
                    {isAuthenticated
                      ? "This will be sent to our support team along with your account information"
                      : "We'll respond via email"}
                  </p>
                  <span className={message.length >= maxLength ? "text-rose-600" : ""}>
                    {message.length}/{maxLength}
                  </span>
                </div>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl animate-[item-in_var(--motion-d2)_var(--ease-standard)_both]">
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
              {isSubmitting ? "Submitting…" : "Submit Request"}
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

function CaretDownIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M6 9l6 6 6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
