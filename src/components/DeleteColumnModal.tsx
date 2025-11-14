// DeleteColumnModal.tsx
import { useState, useEffect } from "react"
import { X, AlertTriangle } from "lucide-react"
import type { StatusDefinition, TaskStatus } from "~/utils/db"

type DeleteColumnModalProps = {
  isOpen: boolean
  onClose: () => void
  onConfirm: (migrateToStatusId: TaskStatus, deleteAllTasks: boolean) => Promise<void>
  columnToDelete: StatusDefinition | null
  availableColumns: StatusDefinition[]
  taskCount: number
}

export default function DeleteColumnModal({
  isOpen,
  onClose,
  onConfirm,
  columnToDelete,
  availableColumns,
  taskCount
}: DeleteColumnModalProps) {
  const [step, setStep] = useState<1 | 2>(1) // Step 1: Select migration, Step 2: Confirm with typing
  const [migrateToStatusId, setMigrateToStatusId] = useState<TaskStatus>("")
  const [deleteAllTasks, setDeleteAllTasks] = useState(false)
  const [typedName, setTypedName] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      // Auto-select first available column (always required by backend)
      if (availableColumns.length > 0) {
        setMigrateToStatusId(availableColumns[0].id)
      }

      // If no tasks, skip migration step and go directly to confirmation
      if (taskCount === 0) {
        setStep(2)
      } else {
        setStep(1)
      }

      setDeleteAllTasks(false)
      setTypedName("")
      setError(null)
    }
  }, [isOpen, availableColumns, taskCount])

  // Keyboard shortcuts
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        handleClose()
      }
      // Cmd/Ctrl+Enter to proceed/submit
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault()
        if (step === 1 && (taskCount === 0 || migrateToStatusId)) {
          handleProceedToConfirmation()
        } else if (step === 2 && canConfirm) {
          handleFinalConfirm()
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, step, migrateToStatusId, typedName, loading])

  const handleClose = () => {
    if (!loading) {
      onClose()
    }
  }

  const handleProceedToConfirmation = () => {
    // Only validate migration selection if there are tasks and user wants to migrate (not delete)
    if (taskCount > 0 && !deleteAllTasks && !migrateToStatusId) {
      setError("Please select a column to move tasks to")
      return
    }
    setStep(2)
    setError(null)
  }

  const handleFinalConfirm = async () => {
    if (!canConfirm) return

    setLoading(true)
    setError(null)

    try {
      await onConfirm(migrateToStatusId, deleteAllTasks)
      onClose()
    } catch (err: any) {
      setError(err.message || "Failed to delete column")
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen || !columnToDelete) return null

  const canConfirm = typedName.trim() === columnToDelete.label

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Delete Column"
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]"
      />

      {/* Modal Panel */}
      <div className="absolute inset-0 grid place-items-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.10)] animate-[scale-in_var(--motion-d3)_var(--ease-standard)_both]">
          {/* Header */}
          <div className="p-5 pb-4 flex items-start justify-between border-b border-slate-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Delete Column</h2>
                <p className="text-sm text-slate-600 mt-1">
                  {step === 1
                    ? "Choose where to move tasks"
                    : taskCount > 0
                    ? "Confirm deletion and migration"
                    : "Confirm deletion"
                  }
                </p>
              </div>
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
            {/* Column being deleted */}
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
              <p className="text-sm text-slate-700">
                Deleting column: <span className="font-semibold text-slate-900">{columnToDelete.label}</span>
              </p>
              {taskCount > 0 && (
                <p className="text-xs text-slate-600 mt-1">
                  {taskCount} {taskCount === 1 ? "task" : "tasks"} will be {deleteAllTasks ? "deleted" : "moved"}
                </p>
              )}
            </div>

            {step === 1 && (
              <>
                {/* Delete All Tasks Option */}
                {taskCount > 0 && (
                  <label className="flex items-start gap-3 p-3 rounded-xl border border-rose-200 bg-rose-50 cursor-pointer hover:bg-rose-100 transition-colors">
                    <input
                      type="checkbox"
                      checked={deleteAllTasks}
                      onChange={(e) => setDeleteAllTasks(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-rose-300 text-rose-600 focus:ring-2 focus:ring-rose-400"
                      disabled={loading}
                    />
                    <div className="flex-1">
                      <span className="text-sm font-medium text-rose-900 block">Delete all tasks in this column</span>
                      <p className="text-xs text-rose-700 mt-1">
                        Warning: All {taskCount} {taskCount === 1 ? "task" : "tasks"} will be permanently deleted. This action cannot be undone.
                      </p>
                    </div>
                  </label>
                )}

                {/* Migration Selection - Only show if not deleting all tasks */}
                {!deleteAllTasks && (
                  <div>
                    <label htmlFor="migrate-to" className="block text-sm font-medium text-slate-700 mb-2">
                      Move tasks to
                    </label>
                    <select
                      id="migrate-to"
                      value={migrateToStatusId}
                      onChange={(e) => {
                        setMigrateToStatusId(e.target.value as TaskStatus)
                        setError(null)
                      }}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition-shadow"
                      disabled={loading}
                    >
                      {availableColumns.map((status) => (
                        <option key={status.id} value={status.id}>
                          {status.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-slate-500 mt-1.5">
                      All tasks from "{columnToDelete.label}" will be moved to this column
                    </p>
                  </div>
                )}
              </>
            )}

            {step === 2 && (
              <>
                {/* Type to Confirm */}
                <div>
                  <label htmlFor="confirm-name" className="block text-sm font-medium text-slate-700 mb-2">
                    Type <strong>{columnToDelete.label}</strong> to confirm
                  </label>
                  <input
                    id="confirm-name"
                    type="text"
                    value={typedName}
                    onChange={(e) => {
                      setTypedName(e.target.value)
                      setError(null)
                    }}
                    placeholder={columnToDelete.label}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-shadow"
                    disabled={loading}
                    autoFocus
                  />
                </div>

                {/* Warning */}
                <div className="bg-rose-50 rounded-xl p-3 border border-rose-200">
                  <p className="text-xs text-rose-700">
                    <strong>Warning:</strong> This action cannot be undone.{" "}
                    {taskCount > 0
                      ? deleteAllTasks
                        ? `All ${taskCount} ${taskCount === 1 ? "task" : "tasks"} will be permanently deleted.`
                        : `All tasks will be moved to "${availableColumns.find(s => s.id === migrateToStatusId)?.label}".`
                      : "The column will be permanently deleted."
                    }
                  </p>
                </div>
              </>
            )}

            {/* Error Message */}
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl">
                <p className="text-sm text-rose-700">{error}</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-5 pt-3 flex items-center justify-between border-t border-slate-200">
            {step === 2 && taskCount > 0 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                disabled={loading}
                className="text-sm text-slate-600 hover:text-slate-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ← Back
              </button>
            )}
            <div className={`flex items-center gap-2 ${step === 1 ? 'ml-auto' : ''}`}>
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              {step === 1 ? (
                <button
                  type="button"
                  onClick={handleProceedToConfirmation}
                  disabled={!migrateToStatusId || loading}
                  className={`rounded-xl px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-[120ms] ${
                    migrateToStatusId && !loading
                      ? "bg-rose-600 text-white hover:bg-rose-500 focus:ring-rose-400 active:scale-[0.98]"
                      : "bg-slate-200 text-slate-500 cursor-not-allowed"
                  }`}
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinalConfirm}
                  disabled={!canConfirm || loading}
                  className={`rounded-xl px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-[120ms] ${
                    canConfirm && !loading
                      ? "bg-rose-600 text-white hover:bg-rose-500 focus:ring-rose-400 active:scale-[0.98]"
                      : "bg-slate-200 text-slate-500 cursor-not-allowed"
                  }`}
                >
                  {loading ? "Deleting..." : "Delete Column"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
