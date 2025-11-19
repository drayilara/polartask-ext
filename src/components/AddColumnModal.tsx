// AddColumnModal.tsx
import { useState, useRef, useEffect } from "react"
import { X } from "lucide-react"

type AddColumnModalProps = {
  isOpen: boolean
  onClose: () => void
  onAdd: (label: string, isCompletionState: boolean) => Promise<void>
}

export default function AddColumnModal({
  isOpen,
  onClose,
  onAdd
}: AddColumnModalProps) {
  const [label, setLabel] = useState("")
  const [isCompletionState, setIsCompletionState] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isOpen])

  // Keyboard shortcuts
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape to close
      if (e.key === "Escape") {
        e.preventDefault()
        handleClose()
      }
      // Cmd/Ctrl+Enter to submit
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault()
        const trimmedLabel = label.trim()
        if (trimmedLabel && !loading) {
          handleSubmit(e as any)
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, label, loading])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedLabel = label.trim()
    if (!trimmedLabel) {
      setError("Status name is required")
      return
    }

    setLoading(true)
    setError(null)

    try {
      await onAdd(trimmedLabel, isCompletionState)
      // Reset form
      setLabel("")
      setIsCompletionState(false)
      onClose()
    } catch (err: any) {
      setError(err.message || "Failed to add status")
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (!loading) {
      setLabel("")
      setIsCompletionState(false)
      setError(null)
      onClose()
    }
  }

  if (!isOpen) return null

  const canSubmit = label.trim().length > 0 && !loading

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Add Column"
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]"
      />

      {/* Modal Panel */}
      <div className="absolute inset-0 grid place-items-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.10)] animate-[scale-in_var(--motion-d3)_var(--ease-standard)_both]">
          <form onSubmit={handleSubmit}>
            {/* Header */}
            <div className="p-5 pb-4 flex items-start justify-between border-b border-slate-200">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Add Column</h2>
                <p className="text-sm text-slate-600 mt-1">Create a new status column for your tasks</p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="grid place-items-center size-9 rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms] disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="px-5 py-4 space-y-4">
              {/* Status Name Input */}
              <div>
                <label htmlFor="status-name" className="block text-sm font-medium text-slate-700 mb-2">
                  Status Name
                </label>
                <input
                  ref={inputRef}
                  id="status-name"
                  type="text"
                  value={label}
                  onChange={(e) => {
                    setLabel(e.target.value)
                    setError(null)
                  }}
                  placeholder="e.g. In Review"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition-shadow"
                  disabled={loading}
                />
              </div>

              {/* Completion State Checkbox */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCompletionState}
                    onChange={(e) => setIsCompletionState(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-2 focus:ring-indigo-400"
                    disabled={loading}
                  />
                  <div className="flex-1">
                    <span className="text-sm font-medium text-slate-900 block">Mark this column as Done</span>
                    <p className="text-xs text-slate-600 mt-1">
                      Tasks that enter this column are considered completed and will notify assignees and task creators.
                    </p>
                  </div>
                </label>
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl">
                  <p className="text-sm text-rose-700">{error}</p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-5 pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canSubmit}
                className={`rounded-xl px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-[120ms] ${
                  canSubmit
                    ? "bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-400 active:scale-[0.98]"
                    : "bg-slate-200 text-slate-500 cursor-not-allowed"
                }`}
              >
                {loading ? "Adding..." : "Add Column"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
