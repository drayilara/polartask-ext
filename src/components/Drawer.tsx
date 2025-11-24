import type { ReactNode } from "react"

type DrawerProps = {
  isOpen: boolean
  isVisible?: boolean  // Controls visual visibility when mounted
  onClose: () => void
  title: string | ReactNode
  onCancel?: () => void
  onSubmit?: () => void
  submitLabel?: string
  submitDisabled?: boolean
  isSubmitting?: boolean
  hideCancelButton?: boolean  // Hide the cancel button in header
  customHeader?: boolean  // If true, title will be rendered as custom JSX
  children: ReactNode
}

export function Drawer({
  isOpen,
  isVisible = true,  // Default to visible for backwards compatibility
  onClose,
  title,
  onCancel,
  onSubmit,
  submitLabel = "Save",
  submitDisabled = false,
  isSubmitting = false,
  hideCancelButton = false,
  customHeader = false,
  children
}: DrawerProps) {
  const handleCancel = () => {
    if (onCancel) {
      onCancel()
    } else {
      onClose()
    }
  }

  const handleSubmit = () => {
    if (onSubmit && !submitDisabled && !isSubmitting) {
      onSubmit()
    }
  }

  // Determine actual visibility (must be both open and visible)
  const shouldShow = isOpen && isVisible

  return (
    <>
      {/* Overlay - only render when open */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 backdrop-blur-sm transition-opacity duration-300"
          style={{
            zIndex: 9999,
            opacity: shouldShow ? 1 : 0,
            pointerEvents: shouldShow ? 'auto' : 'none'
          }}
          onClick={onClose}
        />
      )}

      {/* Drawer Panel - always mounted, visibility controlled by CSS */}
      <div
        className={`fixed top-0 right-0 h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col transform transition-transform duration-300 ease-in-out ${
          shouldShow ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{
          width: "min(720px, 80vw)",
          minWidth: "420px",
          zIndex: 10000
        }}
      >
        {/* Header */}
        {customHeader ? (
          <>{title}</>
        ) : (
          <div className="flex justify-between items-center border-b border-slate-100 px-6 py-4 bg-white/70 backdrop-blur supports-[backdrop-filter]:bg-white/60">
            <h2 className="text-xl font-semibold text-slate-800">{title as string}</h2>
            <div className="flex gap-2">
              {!hideCancelButton && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
              )}
              {onSubmit && (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitDisabled || isSubmitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors"
                >
                  {isSubmitting ? "Saving..." : submitLabel}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 pt-6">{children}</div>
      </div>
    </>
  )
}
