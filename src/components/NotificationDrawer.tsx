import { useMemo } from "react"
import { Drawer } from "./Drawer"
import { NotificationItem } from "./NotificationItem"
import { useNotifications } from "~/hooks/useNotifications"
import { useUser } from "~/hooks/useUser"
import type { NotificationDoc, NotificationGroup } from "~/types/notifications"
import { formatDistanceToNow, isToday, isYesterday, isThisWeek } from "date-fns"

type NotificationDrawerProps = {
  isOpen: boolean
  onClose: () => void
  onNotificationClick: (notification: NotificationDoc) => void
}

export function NotificationDrawer({
  isOpen,
  onClose,
  onNotificationClick
}: NotificationDrawerProps) {
  const { userDoc } = useUser()
  const {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    deleteNotification
  } = useNotifications(userDoc?.uid, userDoc?.activeWorkspaceId)

  // Group notifications by date
  const groupedNotifications = useMemo((): NotificationGroup[] => {
    const today: NotificationDoc[] = []
    const yesterday: NotificationDoc[] = []
    const thisWeek: NotificationDoc[] = []
    const older: NotificationDoc[] = []

    notifications.forEach((notif) => {
      try {
        const date = notif.createdAt.toDate()
        if (isToday(date)) {
          today.push(notif)
        } else if (isYesterday(date)) {
          yesterday.push(notif)
        } else if (isThisWeek(date, { weekStartsOn: 0 })) {
          thisWeek.push(notif)
        } else {
          older.push(notif)
        }
      } catch {
        older.push(notif)
      }
    })

    const groups: NotificationGroup[] = []
    if (today.length > 0) groups.push({ label: "Today", notifications: today })
    if (yesterday.length > 0) groups.push({ label: "Yesterday", notifications: yesterday })
    if (thisWeek.length > 0) groups.push({ label: "This Week", notifications: thisWeek })
    if (older.length > 0) groups.push({ label: "Older", notifications: older })

    return groups
  }, [notifications])

  const handleMarkAllAsRead = async () => {
    await markAllAsRead()
  }

  const handleNotificationClick = (notification: NotificationDoc) => {
    // Mark as read
    if (!notification.read) {
      markAsRead(notification.id)
    }
    // Trigger navigation
    onNotificationClick(notification)
    // Close drawer
    onClose()
  }

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title="Notifications"
      onCancel={onClose}
      submitLabel={undefined}
    >
      {/* Header Actions */}
      {unreadCount > 0 && (
        <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-200">
          <p className="text-sm text-slate-600">
            {unreadCount} unread notification{unreadCount !== 1 ? 's' : ''}
          </p>
          <button
            onClick={handleMarkAllAsRead}
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700 transition-colors"
          >
            Mark all as read
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="text-slate-500">Loading notifications...</div>
        </div>
      )}

      {/* Empty State */}
      {!loading && notifications.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 mb-4 rounded-full bg-slate-100 flex items-center justify-center">
            <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-slate-900 mb-2">No notifications yet</h3>
          <p className="text-sm text-slate-500 max-w-sm">
            You'll see updates about task assignments, completions, and changes here
          </p>
        </div>
      )}

      {/* Notification List */}
      {!loading && groupedNotifications.length > 0 && (
        <div className="space-y-6">
          {groupedNotifications.map((group) => (
            <div key={group.label}>
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-4">
                {group.label}
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
                {group.notifications.map((notification) => (
                  <NotificationItem
                    key={notification.id}
                    notification={notification}
                    onMarkAsRead={markAsRead}
                    onDelete={deleteNotification}
                    onClick={handleNotificationClick}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Drawer>
  )
}
