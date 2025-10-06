import React, { createContext, useState, useCallback, type ReactNode } from "react"

export type ToastType = "success" | "error" | "info" | "undo"

export type Toast = {
  id: string
  type: ToastType
  message: string
  action?: {
    label: string
    onClick: () => void
  }
  duration?: number
}

type ToastContextType = {
  toasts: Toast[]
  showToast: (toast: Omit<Toast, "id">) => void
  removeToast: (id: string) => void
}

export const ToastContext = createContext<ToastContextType | undefined>(undefined)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const showToast = useCallback((toast: Omit<Toast, "id">) => {
    const id = crypto.randomUUID()
    const duration = toast.duration ?? 5000

    setToasts((prev) => [...prev, { ...toast, id }])

    // Auto-remove after duration
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, duration)
    }
  }, [])

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast }}>
      {children}
    </ToastContext.Provider>
  )
}
