import { useState, useEffect, useMemo, useId } from "react"
import { doc, setDoc, serverTimestamp, collection, query, where, getDocs, writeBatch } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { useUser } from "~/hooks/useUser"
import { useToast } from "~/hooks/useToast"

type EmailNotificationPreferences = {
  enabled: boolean
  onAssignedToTask: boolean
  onRemovedFromTask: boolean
  onCreatedTaskCompleted: boolean
  onAssignedTaskCompleted: boolean
  onAssignedTaskUpdated: boolean
  onCommentAdded: boolean
  onMentionInComment: boolean
}

export default function NotificationsSection() {
  const { userDoc } = useUser()
  const { showToast } = useToast()

  const [emailPreferences, setEmailPreferences] = useState<EmailNotificationPreferences>({
    enabled: true,
    onAssignedToTask: true,
    onRemovedFromTask: true,
    onCreatedTaskCompleted: true,
    onAssignedTaskCompleted: false,
    onAssignedTaskUpdated: false,
    onCommentAdded: true,
    onMentionInComment: true
  })

  const [saving, setSaving] = useState<string | null>(null)

  // Load preferences from user doc
  useEffect(() => {
    if (userDoc?.notifications?.email) {
      // Merge with defaults to handle backwards compatibility
      setEmailPreferences({
        enabled: true,
        onAssignedToTask: true,
        onRemovedFromTask: true,
        onCreatedTaskCompleted: true,
        onAssignedTaskCompleted: false,
        onAssignedTaskUpdated: false,
        onCommentAdded: true,
        onMentionInComment: true,
        ...userDoc.notifications.email  // Override with saved preferences
      })
    }
  }, [userDoc])

  // Debounced save function
  const saveTimeout = useMemo(() => {
    let timeout: NodeJS.Timeout | null = null
    return (key: string, value: boolean) => {
      if (timeout) clearTimeout(timeout)
      setSaving(`email.${key}`)

      timeout = setTimeout(async () => {
        if (!userDoc?.uid) return

        try {
          const updates: any = {
            notifications: {
              email: {
                ...userDoc.notifications?.email,
                [key]: value
              }
            },
            updatedAt: serverTimestamp()
          }

          await setDoc(
            doc(db, "users", userDoc.uid),
            updates,
            { merge: true }
          )

          // If toggling the master "enabled" switch, also update all flat memberships
          // This allows the cron job to check emailEnabled without extra queries
          if (key === 'enabled') {
            const membershipsQuery = query(
              collection(db, "memberships"),
              where("userId", "==", userDoc.uid)
            )
            const membershipsSnap = await getDocs(membershipsQuery)

            if (membershipsSnap.docs.length > 0) {
              const batch = writeBatch(db)
              membershipsSnap.docs.forEach(membershipDoc => {
                batch.update(membershipDoc.ref, { emailEnabled: value })
              })
              await batch.commit()
            }
          }

          setSaving(null)
        } catch (error) {
          console.error("Failed to save notification preference:", error)
          setEmailPreferences((prev) => ({ ...prev, [key]: !value }))
          showToast({
            type: "error",
            message: "Failed to save settings. Try again."
          })
          setSaving(null)
        }
      }, 500)
    }
  }, [userDoc?.uid, userDoc?.notifications, showToast])

  const handleEmailToggle = (key: keyof EmailNotificationPreferences, value: boolean) => {
    setEmailPreferences((prev) => ({ ...prev, [key]: value }))
    saveTimeout(key, value)
  }

  const notificationGroups = [
    {
      title: "Task Assignment",
      items: [
        {
          key: "onAssignedToTask" as const,
          label: "Assigned to a task",
          description: "When someone assigns you to a task"
        },
        {
          key: "onRemovedFromTask" as const,
          label: "Removed from a task",
          description: "When someone removes you from a task"
        }
      ]
    },
    {
      title: "Task Completion",
      items: [
        {
          key: "onCreatedTaskCompleted" as const,
          label: "Tasks I created are completed",
          description: "When someone completes a task you created"
        },
        {
          key: "onAssignedTaskCompleted" as const,
          label: "Tasks I'm assigned are completed",
          description: "When someone completes a task you're assigned to"
        }
      ]
    },
    {
      title: "Task Updates",
      items: [
        {
          key: "onAssignedTaskUpdated" as const,
          label: "Assigned task is updated",
          description: "When details of a task you're assigned to are changed"
        }
      ]
    },
    {
      title: "Comments",
      items: [
        {
          key: "onCommentAdded" as const,
          label: "New comments on tasks I follow",
          description: "When someone comments on a task you're involved in"
        }
      ]
    },
    {
      title: "Mentions",
      items: [
        {
          key: "onMentionInComment" as const,
          label: "When I'm mentioned in a comment",
          description: "When someone @mentions you in a task comment"
        }
      ]
    }
  ]

  return (
    <div className="space-y-6">
      {/* Email Notifications Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        {/* Header */}
        <h4 className="text-sm font-semibold text-slate-900 mb-1">Email Notifications</h4>
        <p className="text-xs text-slate-500 mb-4">Choose which events trigger email notifications</p>

        {/* Single unified list with dividers */}
        <ul className="divide-y divide-slate-100">
          {/* Global Toggle as first item - highlighted with indigo background */}
          <li className="flex items-center justify-between py-3 bg-indigo-50 rounded-lg mb-3 px-3">
            <div className="min-w-0">
              <label className="text-sm font-medium text-indigo-900 cursor-pointer">
                Enable all email notifications
              </label>
              <p className="text-xs text-indigo-700">
                {emailPreferences.enabled ? "Email notifications are enabled" : "All email notifications are disabled"}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {saving === "email.enabled" && (
                <svg
                  className="animate-spin h-4 w-4 text-indigo-600"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
              )}
              <ToggleSwitch
                checked={emailPreferences.enabled}
                onChange={(v) => handleEmailToggle("enabled", v)}
              />
            </div>
          </li>

          {/* All individual toggles */}
          {notificationGroups.map((group) =>
            group.items.map((item) => (
              <ToggleRow
                key={item.key}
                label={item.label}
                description={item.description}
                checked={emailPreferences[item.key]}
                onChange={(v) => handleEmailToggle(item.key, v)}
                disabled={!emailPreferences.enabled}
                saving={saving === `email.${item.key}`}
              />
            ))
          )}
        </ul>
      </div>
    </div>
  )
}

/* ---------- ToggleRow Component ---------- */
type ToggleRowProps = {
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  saving?: boolean
}

function ToggleRow({ label, description, checked, onChange, disabled = false, saving = false }: ToggleRowProps) {
  const id = useId()
  return (
    <li className={`flex items-center justify-between py-3 ${disabled ? "opacity-50" : ""}`}>
      <div className="min-w-0">
        <label
          htmlFor={id}
          className={`text-sm text-slate-900 ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
        >
          {label}
        </label>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {saving && (
          <svg
            className="animate-spin h-4 w-4 text-indigo-600"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
          <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        )}
        <ToggleSwitch id={id} checked={checked} onChange={onChange} disabled={disabled} />
      </div>
    </li>
  )
}

/* ---------- ToggleSwitch Component ---------- */
type ToggleSwitchProps = {
  id?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

function ToggleSwitch({ id, checked, onChange, disabled = false }: ToggleSwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
      className={`relative inline-flex h-6 w-10 items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:cursor-not-allowed ${
        checked ? "bg-indigo-600 border-indigo-600" : "bg-slate-200 border-slate-300"
      }`}
      style={{
        transitionDuration: "var(--motion-d1)",
        transitionTimingFunction: "var(--ease-standard)"
      }}
    >
      <span
        className={`absolute left-0.5 top-1/2 -translate-y-1/2 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-4" : "translate-x-0"
        }`}
        style={{
          transitionDuration: "var(--motion-d3)",
          transitionTimingFunction: "var(--ease-springy)"
        }}
      />
    </button>
  )
}
