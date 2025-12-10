import { Trash2, CheckCircle2, Circle, MessageSquare, AtSign, Edit3, Clock, Bell } from "lucide-react"
import { formatDistanceToNow } from "date-fns"
import type { NotificationDoc } from "~/types/notifications"
import { motion } from "~/utils/designTokens"

type NotificationItemProps = {
  notification: NotificationDoc
  onMarkAsRead: (id: string) => void
  onDelete: (id: string) => void
  onClick: (notification: NotificationDoc) => void
}

// Helper function to format field names to human-readable labels
function formatFieldName(field: string): string {
  const fieldMap: Record<string, string> = {
    endDate: "due date",
    startDate: "start date",
    startTime: "start time",
    endTime: "due time",
    createdBy: "creator",
    assignees: "assignees",
    subtasks: "subtasks",
    mailAttachments: "attachments"
  }

  return fieldMap[field] || field.replace(/([A-Z])/g, ' $1').toLowerCase().trim()
}

// Helper function to check if notification is a due-date type
function isDueDateNotification(type: string): boolean {
  return type === "task_due_soon" || type === "task_due_today" || type === "task_overdue"
}

// Helper function to get due-date notification styling
function getDueDateStyles(type: string): { badge: string; badgeText: string; rowBg: string; label: string; message: string } | null {
  switch (type) {
    case "task_overdue":
      return {
        badge: "bg-rose-50 text-rose-600",
        badgeText: "PAST DUE",
        rowBg: "bg-rose-50/40",
        label: "Reminder",
        message: "is past due"
      }
    case "task_due_today":
      return {
        badge: "bg-indigo-50 text-indigo-600",
        badgeText: "DUE TODAY",
        rowBg: "bg-indigo-50/40",
        label: "Reminder",
        message: "is due today"
      }
    case "task_due_soon":
      return {
        badge: "bg-amber-50 text-amber-600",
        badgeText: "DUE SOON",
        rowBg: "bg-amber-50/40",
        label: "Reminder",
        message: "is due tomorrow"
      }
    default:
      return null
  }
}

export function NotificationItem({
  notification,
  onMarkAsRead,
  onDelete,
  onClick
}: NotificationItemProps) {
  const getNotificationMessage = () => {
    const actor = notification.actorName || "Someone"

    switch (notification.type) {
      case "task_assigned":
        return (
          <>
            <span className="font-medium text-slate-900">{actor}</span>
            {" assigned you to "}
            <span className="font-medium text-slate-900">{notification.taskTitle}</span>
          </>
        )
      case "task_removed":
        return (
          <>
            <span className="font-medium text-slate-900">{actor}</span>
            {" removed you from "}
            <span className="font-medium text-slate-900">{notification.taskTitle}</span>
          </>
        )
      case "task_completed":
        return (
          <>
            <span className="font-medium text-slate-900">{actor}</span>
            {" completed "}
            <span className="font-medium text-slate-900">{notification.taskTitle}</span>
          </>
        )
      case "task_updated":
        const changes = notification.changes || []
        const changeCount = changes.length

        if (changeCount === 0) {
          // Fallback if no changes tracked
          return (
            <>
              <span className="font-medium text-slate-900">{actor}</span>
              {" updated "}
              <span className="font-medium text-slate-900">{notification.taskTitle}</span>
            </>
          )
        }

        if (changeCount === 1) {
          // Single change: "updated the <attribute> of <task> to <new value>"
          const change = changes[0]
          const fieldName = formatFieldName(change.field)
          return (
            <>
              <span className="font-medium text-slate-900">{actor}</span>
              {` updated the ${fieldName} of `}
              <span className="font-medium text-slate-900">{notification.taskTitle}</span>
              {change.newValue && ` to ${change.newValue}`}
            </>
          )
        }

        if (changeCount <= 3) {
          // 2-3 changes: "made X changes to <task>: <attr1>, <attr2>, and <attr3>"
          const fieldNames = changes.map(c => formatFieldName(c.field))
          const fieldList = fieldNames.length === 2
            ? `${fieldNames[0]} and ${fieldNames[1]}`
            : `${fieldNames.slice(0, -1).join(", ")}, and ${fieldNames[fieldNames.length - 1]}`

          return (
            <>
              <span className="font-medium text-slate-900">{actor}</span>
              {` made ${changeCount} changes to `}
              <span className="font-medium text-slate-900">{notification.taskTitle}</span>
              {`: ${fieldList}`}
            </>
          )
        }

        // 4+ changes: "made multiple updates to <task>"
        return (
          <>
            <span className="font-medium text-slate-900">{actor}</span>
            {" made multiple updates to "}
            <span className="font-medium text-slate-900">{notification.taskTitle}</span>
          </>
        )
      case "task_due_soon":
      case "task_due_today":
      case "task_overdue": {
        const styles = getDueDateStyles(notification.type)
        if (!styles) return notification.taskTitle || "New notification"
        return (
          <>
            <span className="block text-[10px] uppercase tracking-wide text-slate-500 mb-0.5">
              {styles.label}
            </span>
            <span className="font-medium text-slate-900">{notification.taskTitle}</span>
            {` ${styles.message} `}
            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${styles.badge}`}>
              <Clock className="w-3 h-3" />
              {styles.badgeText}
            </span>
          </>
        )
      }
      case "task_reminder":
        return (
          <>
            <span className="block text-[10px] uppercase tracking-wide text-slate-500 mb-0.5">
              Reminder
            </span>
            <Bell className="inline w-3.5 h-3.5 text-indigo-600 mr-1 -mt-0.5" />
            <span className="font-medium text-slate-900">{notification.taskTitle}</span>
            {notification.projectName && (
              <span className="text-slate-500"> in {notification.projectName}</span>
            )}
          </>
        )
      case "task_comment_added":
        const commentCount = notification.metadata?.commentCount || 1
        const commentText = commentCount > 1
          ? `left ${commentCount} comments on`
          : "commented on"
        return (
          <>
            <MessageSquare className="inline w-3.5 h-3.5 text-slate-600 mr-1 -mt-0.5" />
            <span className="font-medium text-slate-900">{actor}</span>
            {` ${commentText} `}
            <span className="font-medium text-slate-900">{notification.taskTitle}</span>
          </>
        )
      case "task_comment_mentioned":
        return (
          <>
            <AtSign className="inline w-3.5 h-3.5 text-indigo-600 mr-1 -mt-0.5" />
            <span className="font-medium text-slate-900">{actor}</span>
            {" mentioned you in "}
            <span className="font-medium text-slate-900">{notification.taskTitle}</span>
          </>
        )
      case "task_description_mentioned":
        return (
          <>
            <AtSign className="inline w-3.5 h-3.5 text-indigo-600 mr-1 -mt-0.5" />
            <span className="font-medium text-slate-900">{actor}</span>
            {" mentioned you in the description of "}
            <span className="font-medium text-slate-900">{notification.taskTitle}</span>
          </>
        )
      case "task_comment_edited":
        return (
          <>
            <Edit3 className="inline w-3.5 h-3.5 text-slate-500 mr-1 -mt-0.5" />
            <span className="font-medium text-slate-900">{actor}</span>
            {" edited a comment on "}
            <span className="font-medium text-slate-900">{notification.taskTitle}</span>
          </>
        )
      case "task_comment_deleted":
        return (
          <>
            <Trash2 className="inline w-3.5 h-3.5 text-slate-500 mr-1 -mt-0.5" />
            <span className="font-medium text-slate-900">{actor}</span>
            {" deleted a comment on "}
            <span className="font-medium text-slate-900">{notification.taskTitle}</span>
          </>
        )
      default:
        return notification.taskTitle || "New notification"
    }
  }

  const getTimeAgo = () => {
    try {
      const date = notification.createdAt.toDate()
      return formatDistanceToNow(date, { addSuffix: true })
    } catch {
      return ""
    }
  }

  const handleClick = (e: React.MouseEvent) => {
    // Don't trigger onClick if clicking on action buttons
    if ((e.target as HTMLElement).closest('button')) {
      return
    }
    onClick(notification)
  }

  const handleMarkAsRead = (e: React.MouseEvent) => {
    e.stopPropagation()
    onMarkAsRead(notification.id)
  }

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation()
    onDelete(notification.id)
  }

  // Get row background based on notification type
  const getRowBackground = () => {
    const dueDateStyles = getDueDateStyles(notification.type)
    if (dueDateStyles) {
      return dueDateStyles.rowBg
    }
    // Custom reminder notifications get a subtle indigo tint
    if (notification.type === "task_reminder") {
      return 'bg-indigo-50/40'
    }
    return !notification.read ? 'bg-indigo-50/30' : ''
  }

  return (
    <div
      className={`group relative px-4 py-3 hover:bg-slate-50 cursor-pointer transition-colors ${getRowBackground()}`}
      style={{ transition: `background-color ${motion.duration.d1} ${motion.easing.standard}` }}
      onClick={handleClick}
    >
      <div className="flex items-start gap-3">
        {/* Unread indicator */}
        {!notification.read && (
          <div className="flex-shrink-0 mt-1.5">
            <div className="w-2 h-2 rounded-full bg-indigo-600" />
          </div>
        )}

        {/* Content */}
        <div className={`flex-1 min-w-0 ${notification.read ? 'ml-5' : ''}`}>
          <p className="text-sm text-slate-700 leading-relaxed">
            {getNotificationMessage()}
          </p>

          {/* Changes detail for task_updated */}
          {notification.type === "task_updated" && notification.changes && notification.changes.length > 0 && (
            <div className="mt-1 text-xs text-slate-500 leading-relaxed">
              {notification.changes.slice(0, 3).map((change, idx) => {
                const fieldName = formatFieldName(change.field)
                const changeText = change.newValue
                  ? `${fieldName} → ${change.newValue}`
                  : fieldName

                // Truncate long values to keep line under ~80 chars
                const maxLength = 40
                const truncatedText = changeText.length > maxLength
                  ? `${changeText.substring(0, maxLength)}...`
                  : changeText

                return (
                  <span key={idx}>
                    {truncatedText}
                    {idx < Math.min(notification.changes!.length - 1, 2) && " | "}
                  </span>
                )
              })}
              {notification.changes.length > 3 && ` +${notification.changes.length - 3} more`}
            </div>
          )}

          {/* Comment preview for comment notifications */}
          {(notification.type === "task_comment_added" ||
            notification.type === "task_comment_mentioned" ||
            notification.type === "task_comment_edited" ||
            notification.type === "task_comment_deleted") &&
           notification.metadata?.commentPreview && (
            <div className={`mt-1.5 px-2 py-1 rounded text-xs italic border-l-2 ${
              notification.type === "task_comment_mentioned"
                ? "bg-indigo-50/50 border-indigo-400 text-indigo-700"
                : "bg-slate-50 border-slate-300 text-slate-600"
            }`}>
              "{notification.metadata.commentPreview}"
            </div>
          )}

          <p className="mt-1 text-xs text-slate-500">{getTimeAgo()}</p>
        </div>

        {/* Actions */}
        <div className="flex-shrink-0 flex items-center gap-1 opacity-0 group-hover:opacity-100"
          style={{ transition: `opacity ${motion.duration.d1} ${motion.easing.standard}` }}
        >
          {!notification.read && (
            <button
              onClick={handleMarkAsRead}
              className="p-1.5 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-700"
              aria-label="Mark as read"
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={handleDelete}
            className="p-1.5 rounded hover:bg-rose-100 text-slate-500 hover:text-rose-600"
            aria-label="Delete notification"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
