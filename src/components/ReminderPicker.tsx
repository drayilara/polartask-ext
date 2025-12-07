import React, { useState, useCallback } from "react"
import { colors, spacing, radius, motion, elevation } from "~/utils/designTokens"
import { DEFAULT_REMINDER_HOUR, DEFAULT_REMINDER_MINUTE, type ReminderPreset } from "~/types/reminders"

interface ReminderPickerProps {
  timezone: string
  onAddReminder: (fireAt: Date) => Promise<void>
  disabled?: boolean
  maxRemindersReached?: boolean
}

/**
 * Calculate the fire date for a preset reminder
 * All presets fire at 8:00 AM in user's local timezone
 */
function calculatePresetDate(preset: ReminderPreset, timezone: string): Date {
  const now = new Date()

  // Create a date in the user's timezone
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })

  // Get current date parts in user's timezone
  const parts = formatter.formatToParts(now)
  const year = parseInt(parts.find((p) => p.type === "year")?.value || "2025")
  const month = parseInt(parts.find((p) => p.type === "month")?.value || "1") - 1
  const day = parseInt(parts.find((p) => p.type === "day")?.value || "1")

  // Calculate days to add based on preset
  let daysToAdd = 1 // tomorrow
  if (preset === "in_2_days") daysToAdd = 2
  if (preset === "next_week") daysToAdd = 7

  // Create target date at 8:00 AM in user's timezone
  // We need to construct the date string and parse it in the user's timezone
  const targetDate = new Date(year, month, day + daysToAdd)
  const targetDateStr = targetDate.toLocaleDateString("en-CA") // YYYY-MM-DD format

  // Create a date string with time in user's timezone, then convert to Date
  const timeStr = `${String(DEFAULT_REMINDER_HOUR).padStart(2, "0")}:${String(DEFAULT_REMINDER_MINUTE).padStart(2, "0")}:00`
  const dateTimeStr = `${targetDateStr}T${timeStr}`

  // Parse in user's timezone by creating Date and adjusting for timezone offset
  const localDate = new Date(dateTimeStr)

  // Get the timezone offset difference
  const utcDate = new Date(
    localDate.toLocaleString("en-US", { timeZone: "UTC" })
  )
  const tzDate = new Date(
    localDate.toLocaleString("en-US", { timeZone: timezone })
  )
  const offset = utcDate.getTime() - tzDate.getTime()

  return new Date(localDate.getTime() + offset)
}

/**
 * Convert custom date and time inputs to a Date in user's timezone
 */
function parseCustomDateTime(dateStr: string, timeStr: string, timezone: string): Date {
  const dateTimeStr = `${dateStr}T${timeStr}:00`
  const localDate = new Date(dateTimeStr)

  // Get the timezone offset difference
  const utcDate = new Date(
    localDate.toLocaleString("en-US", { timeZone: "UTC" })
  )
  const tzDate = new Date(
    localDate.toLocaleString("en-US", { timeZone: timezone })
  )
  const offset = utcDate.getTime() - tzDate.getTime()

  return new Date(localDate.getTime() + offset)
}

/**
 * Get minimum date (today) in YYYY-MM-DD format
 */
function getMinDate(): string {
  return new Date().toISOString().split("T")[0]
}

/**
 * Get current time in HH:MM format
 */
function getCurrentTime(): string {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
}

export function ReminderPicker({
  timezone,
  onAddReminder,
  disabled = false,
  maxRemindersReached = false,
}: ReminderPickerProps) {
  const [isCustomMode, setIsCustomMode] = useState(false)
  const [customDate, setCustomDate] = useState("")
  const [customTime, setCustomTime] = useState("08:00")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handlePresetClick = useCallback(
    async (preset: ReminderPreset) => {
      if (disabled || maxRemindersReached || isLoading) return

      setError(null)
      setIsLoading(true)

      try {
        const fireAt = calculatePresetDate(preset, timezone)
        await onAddReminder(fireAt)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to add reminder")
      } finally {
        setIsLoading(false)
      }
    },
    [timezone, onAddReminder, disabled, maxRemindersReached, isLoading]
  )

  const handleCustomSubmit = useCallback(async () => {
    if (disabled || maxRemindersReached || isLoading) return
    if (!customDate || !customTime) {
      setError("Please select both date and time")
      return
    }

    setError(null)
    setIsLoading(true)

    try {
      const fireAt = parseCustomDateTime(customDate, customTime, timezone)

      // Validate it's in the future
      if (fireAt <= new Date()) {
        setError("Reminder time must be in the future")
        setIsLoading(false)
        return
      }

      await onAddReminder(fireAt)
      // Reset custom inputs on success
      setCustomDate("")
      setCustomTime("08:00")
      setIsCustomMode(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add reminder")
    } finally {
      setIsLoading(false)
    }
  }, [customDate, customTime, timezone, onAddReminder, disabled, maxRemindersReached, isLoading])

  const presetButtonStyle: React.CSSProperties = {
    padding: `${spacing.sm} ${spacing.md}`,
    fontSize: "13px",
    fontWeight: 500,
    color: colors.text.secondary,
    backgroundColor: colors.surface.subtle,
    border: `1px solid ${colors.border.default}`,
    borderRadius: radius.sm,
    cursor: disabled || maxRemindersReached ? "not-allowed" : "pointer",
    opacity: disabled || maxRemindersReached ? 0.5 : 1,
    transition: `all ${motion.duration.d1} ${motion.easing.standard}`,
  }

  const activePresetStyle: React.CSSProperties = {
    ...presetButtonStyle,
    backgroundColor: colors.brand.light,
    borderColor: colors.brand.ring,
    color: colors.brand.primary,
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: spacing.md }}>
      {/* Preset buttons */}
      {!isCustomMode && (
        <div style={{ display: "flex", gap: spacing.sm, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => handlePresetClick("tomorrow")}
            disabled={disabled || maxRemindersReached || isLoading}
            style={presetButtonStyle}
            onMouseEnter={(e) => {
              if (!disabled && !maxRemindersReached) {
                e.currentTarget.style.backgroundColor = colors.brand.light
                e.currentTarget.style.borderColor = colors.brand.ring
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = colors.surface.subtle
              e.currentTarget.style.borderColor = colors.border.default
            }}
          >
            Tomorrow
          </button>
          <button
            type="button"
            onClick={() => handlePresetClick("in_2_days")}
            disabled={disabled || maxRemindersReached || isLoading}
            style={presetButtonStyle}
            onMouseEnter={(e) => {
              if (!disabled && !maxRemindersReached) {
                e.currentTarget.style.backgroundColor = colors.brand.light
                e.currentTarget.style.borderColor = colors.brand.ring
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = colors.surface.subtle
              e.currentTarget.style.borderColor = colors.border.default
            }}
          >
            In 2 days
          </button>
          <button
            type="button"
            onClick={() => handlePresetClick("next_week")}
            disabled={disabled || maxRemindersReached || isLoading}
            style={presetButtonStyle}
            onMouseEnter={(e) => {
              if (!disabled && !maxRemindersReached) {
                e.currentTarget.style.backgroundColor = colors.brand.light
                e.currentTarget.style.borderColor = colors.brand.ring
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = colors.surface.subtle
              e.currentTarget.style.borderColor = colors.border.default
            }}
          >
            Next week
          </button>
          <button
            type="button"
            onClick={() => setIsCustomMode(true)}
            disabled={disabled || maxRemindersReached}
            style={presetButtonStyle}
            onMouseEnter={(e) => {
              if (!disabled && !maxRemindersReached) {
                e.currentTarget.style.backgroundColor = colors.brand.light
                e.currentTarget.style.borderColor = colors.brand.ring
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = colors.surface.subtle
              e.currentTarget.style.borderColor = colors.border.default
            }}
          >
            Custom date
          </button>
        </div>
      )}

      {/* Custom date/time picker */}
      {isCustomMode && (
        <div style={{ display: "flex", flexDirection: "column", gap: spacing.sm }}>
          <div style={{ display: "flex", gap: spacing.sm, alignItems: "center" }}>
            <input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              min={getMinDate()}
              disabled={disabled || isLoading}
              style={{
                padding: `${spacing.sm} ${spacing.md}`,
                fontSize: "13px",
                border: `1px solid ${colors.border.default}`,
                borderRadius: radius.sm,
                backgroundColor: colors.surface.white,
                color: colors.text.primary,
                outline: "none",
                width: "140px",
                minWidth: "140px",
              }}
            />
            <input
              type="time"
              value={customTime}
              onChange={(e) => setCustomTime(e.target.value)}
              disabled={disabled || isLoading}
              style={{
                padding: `${spacing.sm} ${spacing.md}`,
                fontSize: "13px",
                border: `1px solid ${colors.border.default}`,
                borderRadius: radius.sm,
                backgroundColor: colors.surface.white,
                color: colors.text.primary,
                outline: "none",
                width: "120px",
                minWidth: "120px",
              }}
            />
          </div>
          <div style={{ display: "flex", gap: spacing.sm }}>
            <button
              type="button"
              onClick={handleCustomSubmit}
              disabled={disabled || isLoading || !customDate}
              style={{
                padding: `${spacing.sm} ${spacing.md}`,
                fontSize: "13px",
                fontWeight: 500,
                color: colors.surface.white,
                backgroundColor: colors.brand.primary,
                border: "none",
                borderRadius: radius.sm,
                cursor: disabled || isLoading || !customDate ? "not-allowed" : "pointer",
                opacity: disabled || isLoading || !customDate ? 0.5 : 1,
                transition: `all ${motion.duration.d1} ${motion.easing.standard}`,
              }}
            >
              {isLoading ? "Adding..." : "Add Reminder"}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCustomMode(false)
                setCustomDate("")
                setCustomTime("08:00")
                setError(null)
              }}
              disabled={isLoading}
              style={presetButtonStyle}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <p
          style={{
            fontSize: "12px",
            color: colors.semantic.danger.main,
            margin: 0,
          }}
        >
          {error}
        </p>
      )}

      {/* Max reminders warning */}
      {maxRemindersReached && (
        <p
          style={{
            fontSize: "12px",
            color: colors.semantic.warning.main,
            margin: 0,
          }}
        >
          Maximum of 5 reminders per task reached
        </p>
      )}

      {/* Privacy note */}
      <p
        style={{
          fontSize: "11px",
          color: colors.text.secondary,
          margin: 0,
          opacity: 0.7,
        }}
      >
        Reminders are for you, others will not be notified
      </p>
    </div>
  )
}
