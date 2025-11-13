import { Bell } from "lucide-react"
import { useNotifications } from "~/hooks/useNotifications"
import { useUser } from "~/hooks/useUser"
import { motion } from "~/utils/designTokens"

type NotificationIconProps = {
  onClick: () => void
}

export function NotificationIcon({ onClick }: NotificationIconProps) {
  const { userDoc } = useUser()
  const { unreadCount, hasUnread } = useNotifications(userDoc?.uid, userDoc?.activeWorkspaceId)

  return (
    <button
      onClick={onClick}
      className="relative p-2 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors"
      style={{ transition: `all ${motion.duration.d1} ${motion.easing.standard}` }}
      aria-label={`Notifications${hasUnread ? ` (${unreadCount} unread)` : ''}`}
    >
      <Bell className="w-5 h-5" />

      {hasUnread && (
        <span className="absolute top-0 right-0 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-semibold text-white bg-rose-500 rounded-full ring-2 ring-white">
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </button>
  )
}
