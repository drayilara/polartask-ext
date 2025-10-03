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
        className="absolute inset-0 bg-black/50 transition-opacity duration-300 ease-out"
      />

      {/* Panel */}
      <div
        className="
          relative z-10 w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl
          transform transition-all duration-300 ease-out
          scale-95 opacity-0
          data-[open=true]:scale-100 data-[open=true]:opacity-100
        "
        data-open={open}
      >
        {children}
      </div>
    </div>
  )
}