import React, { useState } from "react"
import { Timestamp } from "firebase/firestore"
import { colors, spacing, radius, motion } from "~/utils/designTokens"
import type { Reminder } from "~/types/reminders"

interface ReminderListProps {
  reminders: Reminder[]
  onDeleteReminder: (reminderId: string) => Promise<void>
  timezone: string
  isLoading?: boolean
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
    return `In 2 days at ${timeStr}`
  } else if (diffDays > 0 && diffDays <= 7) {
    return `In ${diffDays} days at ${timeStr}`
  } else {
    // Full date for dates more than a week away
    const dateFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      month: "short",
      day: "numeric",
      year: nowYear !== dateYear ? "numeric" : undefined,
    })
    return `${dateFormatter.format(date)} at ${timeStr}`
  }
}

export function ReminderList({
  reminders,
  onDeleteReminder,
  timezone,
  isLoading = false,
}: ReminderListProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleDelete = async (reminderId: string) => {
    setDeletingId(reminderId)
    try {
      await onDeleteReminder(reminderId)
    } finally {
      setDeletingId(null)
    }
  }

  if (isLoading) {
    return (
      <div
        style={{
          padding: spacing.md,
          color: colors.text.secondary,
          fontSize: "13px",
        }}
      >
        Loading reminders...
      </div>
    )
  }

  if (reminders.length === 0) {
    return null // Don't show anything if no reminders
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: spacing.sm }}>
      <p
        style={{
          fontSize: "12px",
          fontWeight: 600,
          color: colors.text.secondary,
          margin: 0,
          textTransform: "uppercase",
          letterSpacing: "0.5px",
        }}
      >
        Your Reminders
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: spacing.xs }}>
        {reminders.map((reminder) => (
          <div
            key={reminder.id}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: `${spacing.sm} ${spacing.md}`,
              backgroundColor: colors.surface.subtle,
              borderRadius: radius.sm,
              border: `1px solid ${colors.border.default}`,
              transition: `all ${motion.duration.d1} ${motion.easing.standard}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: spacing.sm }}>
              <span style={{ fontSize: "14px" }}>🔔</span>
              <span
                style={{
                  fontSize: "13px",
                  color: colors.text.primary,
                }}
              >
                {formatReminderTime(reminder.fireAt, timezone)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleDelete(reminder.id)}
              disabled={deletingId === reminder.id}
              style={{
                padding: spacing.xs,
                backgroundColor: "transparent",
                border: "none",
                borderRadius: radius.sm,
                cursor: deletingId === reminder.id ? "not-allowed" : "pointer",
                opacity: deletingId === reminder.id ? 0.5 : 1,
                color: colors.text.secondary,
                fontSize: "14px",
                lineHeight: 1,
                transition: `all ${motion.duration.d1} ${motion.easing.standard}`,
              }}
              onMouseEnter={(e) => {
                if (deletingId !== reminder.id) {
                  e.currentTarget.style.backgroundColor = colors.semantic.danger.bg
                  e.currentTarget.style.color = colors.semantic.danger.main
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "transparent"
                e.currentTarget.style.color = colors.text.secondary
              }}
              title="Delete reminder"
            >
              {deletingId === reminder.id ? "..." : "×"}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
