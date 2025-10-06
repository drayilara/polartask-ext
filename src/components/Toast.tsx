import { useToast } from "~/hooks/useToast"
import { Transition } from "@headlessui/react"

export default function ToastContainer() {
  const { toasts, removeToast } = useToast()

  return (
    <div className="fixed bottom-4 right-4 z-[10000] flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <Transition
          key={toast.id}
          show={true}
          appear={true}
          enter="transition ease-out duration-300"
          enterFrom="opacity-0 translate-x-full"
          enterTo="opacity-100 translate-x-0"
          leave="transition ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0 translate-x-full"
        >
          <div
            className={`
              pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg max-w-md
              ${toast.type === "success" ? "bg-green-50 border border-green-200" : ""}
              ${toast.type === "error" ? "bg-red-50 border border-red-200" : ""}
              ${toast.type === "info" ? "bg-blue-50 border border-blue-200" : ""}
              ${toast.type === "undo" ? "bg-purple-50 border border-purple-200" : ""}
            `}
          >
            {/* Icon */}
            <div className="flex-shrink-0">
              {toast.type === "success" && (
                <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              )}
              {toast.type === "error" && (
                <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
              {toast.type === "info" && (
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
              {toast.type === "undo" && (
                <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                </svg>
              )}
            </div>

            {/* Message */}
            <p
              className={`
                flex-1 text-sm font-medium
                ${toast.type === "success" ? "text-green-800" : ""}
                ${toast.type === "error" ? "text-red-800" : ""}
                ${toast.type === "info" ? "text-blue-800" : ""}
                ${toast.type === "undo" ? "text-purple-800" : ""}
              `}
            >
              {toast.message}
            </p>

            {/* Action Button */}
            {toast.action && (
              <button
                onClick={() => {
                  toast.action?.onClick()
                  removeToast(toast.id)
                }}
                className={`
                  text-sm font-semibold hover:underline
                  ${toast.type === "success" ? "text-green-700" : ""}
                  ${toast.type === "error" ? "text-red-700" : ""}
                  ${toast.type === "info" ? "text-blue-700" : ""}
                  ${toast.type === "undo" ? "text-purple-700" : ""}
                `}
              >
                {toast.action.label}
              </button>
            )}

            {/* Close Button */}
            <button
              onClick={() => removeToast(toast.id)}
              className="flex-shrink-0 text-gray-400 hover:text-gray-600"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </Transition>
      ))}
    </div>
  )
}
