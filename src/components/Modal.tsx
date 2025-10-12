// Modal.tsx
import React from "react"

type ModalProps = {
  open: boolean
  onClose?: () => void
  ariaLabel?: string
  children: React.ReactNode
}

export default function Modal({ open, onClose, ariaLabel, children }: ModalProps) {
  if (!open) return null

  return (
    <div
      role="dialog"
      aria-label={ariaLabel}
      aria-modal="true"
      className="fixed inset-0 z-[9999] flex items-center justify-center"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]"
      />

      {/* Panel */}
      <div className="absolute inset-0 grid place-items-center p-4">
        <div className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.10)] animate-[scale-in_var(--motion-d3)_var(--ease-standard)_both] max-h-[90vh] overflow-y-auto">
          <div className="p-6">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}