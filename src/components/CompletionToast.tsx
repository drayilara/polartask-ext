// CompletionToast.tsx
// Toast notification with undo functionality for task completion

type CompletionToastProps = {
  taskTitle: string
  onUndo: () => void
  remindersDeleted?: number
}

export default function CompletionToast({ taskTitle, onUndo, remindersDeleted }: CompletionToastProps) {
  return (
    <div className="fixed left-4 bottom-4 z-40">
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg animate-toast-in">
        {/* Check icon */}
        <span className="grid place-items-center size-6 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        </span>

        {/* Message */}
        <div className="text-slate-800">
          Marked <span className="font-medium">{taskTitle}</span> as done
          {remindersDeleted && remindersDeleted > 0 && (
            <span className="text-slate-500">
              {" "}({remindersDeleted} {remindersDeleted === 1 ? "reminder" : "reminders"} cleared)
            </span>
          )}
        </div>

        {/* Undo button */}
        <button
          onClick={onUndo}
          className="ml-2 text-indigo-700 hover:underline underline-offset-2 focus:outline-none focus:ring-2 focus:ring-indigo-400 rounded"
        >
          Undo
        </button>
      </div>
    </div>
  )
}
