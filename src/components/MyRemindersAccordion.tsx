import { useState } from "react"
import { Bell, ChevronDown, Trash2 } from "lucide-react"
import { Timestamp } from "firebase/firestore"
import ConfirmDialog from "./ConfirmDialog"
import type { Reminder } from "~/types/reminders"

interface MyRemindersAccordionProps {
  reminders: Reminder[]
  isLoading?: boolean
  onDeleteReminder: (reminderId: string) => Promise<void>
  onReminderClick: (reminder: Reminder) => void
  timezone: string
}

/**
 * Format a Firestore Timestamp to a human-readable string
 * Shows relative time for near dates, absolute for far dates
 */
function formatReminderTime(fireAt: Timestamp, timezone: string): string {
  const date = fireAt.toDate()
  const now = new Date()

  // Get dates in user's timezone for comparison
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })

  const nowParts = formatter.formatToParts(now)
  const dateParts = formatter.formatToParts(date)

  const nowYear = parseInt(nowParts.find((p) => p.type === "year")?.value || "0")
  const nowMonth = parseInt(nowParts.find((p) => p.type === "month")?.value || "0")
  const nowDay = parseInt(nowParts.find((p) => p.type === "day")?.value || "0")

  const dateYear = parseInt(dateParts.find((p) => p.type === "year")?.value || "0")
  const dateMonth = parseInt(dateParts.find((p) => p.type === "month")?.value || "0")
  const dateDay = parseInt(dateParts.find((p) => p.type === "day")?.value || "0")

  // Calculate days difference
  const nowDate = new Date(nowYear, nowMonth - 1, nowDay)
  const targetDate = new Date(dateYear, dateMonth - 1, dateDay)
  const diffDays = Math.round((targetDate.getTime() - nowDate.getTime()) / (1000 * 60 * 60 * 24))

  // Format time
  const timeFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
  const timeStr = timeFormatter.format(date)

  // Return relative or absolute format
  if (diffDays === 0) {
    return `Today at ${timeStr}`
  } else if (diffDays === 1) {
    return `Tomorrow at ${timeStr}`
  } else if (diffDays === 2) {
    return `In 2 days`
  } else if (diffDays > 0 && diffDays <= 7) {
    return `In ${diffDays} days`
  } else {
    // Full date for dates more than a week away
    const dateFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      month: "short",
      day: "numeric",
      year: nowYear !== dateYear ? "numeric" : undefined,
    })
    return dateFormatter.format(date)
  }
}

// Group reminders by taskId
type GroupedReminders = {
  taskId: string
  taskTitle: string
  projectName: string
  reminders: Reminder[]
}

function groupRemindersByTask(reminders: Reminder[]): GroupedReminders[] {
  const grouped = new Map<string, GroupedReminders>()

  for (const reminder of reminders) {
    const existing = grouped.get(reminder.taskId)
    if (existing) {
      existing.reminders.push(reminder)
    } else {
      grouped.set(reminder.taskId, {
        taskId: reminder.taskId,
        taskTitle: reminder.taskTitle,
        projectName: reminder.projectName,
        reminders: [reminder],
      })
    }
  }

  // Sort reminders within each group by fireAt
  for (const group of grouped.values()) {
    group.reminders.sort((a, b) => a.fireAt.toMillis() - b.fireAt.toMillis())
  }

  // Sort groups by earliest reminder
  return Array.from(grouped.values()).sort(
    (a, b) => a.reminders[0].fireAt.toMillis() - b.reminders[0].fireAt.toMillis()
  )
}

export function MyRemindersAccordion({
  reminders,
  isLoading = false,
  onDeleteReminder,
  onReminderClick,
  timezone,
}: MyRemindersAccordionProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [reminderToDelete, setReminderToDelete] = useState<Reminder | null>(null)

  // Group reminders by task
  const groupedReminders = groupRemindersByTask(reminders)

  // Don't render if no reminders and not loading
  if (!isLoading && reminders.length === 0) {
    return null
  }

  const handleDeleteClick = (e: React.MouseEvent, reminder: Reminder) => {
    e.stopPropagation() // Prevent triggering reminder click
    setReminderToDelete(reminder)
  }

  const handleConfirmDelete = async () => {
    if (!reminderToDelete) return

    setDeletingId(reminderToDelete.id)
    try {
      await onDeleteReminder(reminderToDelete.id)
    } finally {
      setDeletingId(null)
      setReminderToDelete(null)
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Accordion Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-3 hover:bg-slate-50 transition-colors duration-[120ms]"
      >
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            My Reminders
          </h3>
          <span className="text-xs text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-full">
            {reminders.length}
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-500 transition-transform duration-[180ms] ${
            isExpanded ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Accordion Content */}
      <div
        className={`transition-all duration-[220ms] ease-out ${
          isExpanded ? "max-h-[200px] opacity-100 overflow-y-auto" : "max-h-0 opacity-0 overflow-hidden"
        }`}
      >
        {isLoading ? (
          <div className="px-3 pb-3 text-sm text-slate-500">
            Loading reminders...
          </div>
        ) : (
          <div className="px-3 pb-3 space-y-2">
            {groupedReminders.map((group) => (
              <div
                key={group.taskId}
                className="rounded-xl bg-indigo-50/50 border border-indigo-100 overflow-hidden"
              >
                {/* Task Header - clickable to open task */}
                <div
                  onClick={() => onReminderClick(group.reminders[0])}
                  className="flex items-start gap-2 p-2.5 cursor-pointer hover:bg-indigo-50 transition-colors duration-[120ms]"
                >
                  <Bell className="w-3.5 h-3.5 text-indigo-500 mt-0.5 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {group.taskTitle}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {group.projectName}
                    </p>
                  </div>
                </div>

                {/* Individual Reminders */}
                <div className="border-t border-indigo-100">
                  {group.reminders.map((reminder, idx) => (
                    <div
                      key={reminder.id}
                      className={`group relative flex items-center justify-between px-2.5 py-1.5 hover:bg-indigo-50/80 transition-colors duration-[120ms] ${
                        idx > 0 ? "border-t border-indigo-50" : ""
                      }`}
                    >
                      <span className="text-xs text-slate-600 pl-5">
                        {formatReminderTime(reminder.fireAt, timezone)}
                      </span>
                      <button
                        onClick={(e) => handleDeleteClick(e, reminder)}
                        disabled={deletingId === reminder.id}
                        className={`p-1 rounded opacity-0 group-hover:opacity-100 transition-all duration-[120ms] ${
                          deletingId === reminder.id
                            ? "cursor-not-allowed opacity-50"
                            : "hover:bg-rose-100 text-rose-400 hover:text-rose-600"
                        }`}
                        title="Delete reminder"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={!!reminderToDelete}
        onClose={() => setReminderToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete reminder"
        entityName={reminderToDelete?.taskTitle}
        description="Are you sure you want to delete this reminder? You won't be notified about this task."
        confirmText="Delete"
      />
    </section>
  )
}
