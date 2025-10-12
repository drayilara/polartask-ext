import { useState, useEffect, useMemo, useId, useRef } from "react"
import { Disclosure } from "@headlessui/react"
import { doc, setDoc, serverTimestamp } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { useUser } from "~/hooks/useUser"
import { useToast } from "~/hooks/useToast"

type EmailNotificationPreferences = {
  enabled: boolean
  onAssignedToTask: boolean
  onRemovedFromTask: boolean
  onCreatedTaskCompleted: boolean
  onAssignedTaskCompleted: boolean
  onTaskDueSoon: boolean
  onTaskOverdue: boolean
  onAssignedTaskUpdated: boolean
}

/* ---------- GlobalToggleSwitch Component (Distinct Design) ---------- */
type GlobalToggleSwitchProps = {
  checked: boolean
  onChange: (checked: boolean) => void
}

function GlobalToggleSwitch({ checked, onChange }: GlobalToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${
        checked ? "bg-indigo-600" : "bg-slate-300"
      }`}
      style={{
        transitionDuration: "var(--motion-d1)",
        transitionTimingFunction: "var(--ease-standard)"
      }}
    >
      <span
        className={`inline-block h-[22px] w-[22px] transform rounded-full bg-white shadow-md transition-transform ${
          checked ? "translate-x-[28px]" : "translate-x-1"
        }`}
        style={{
          transitionDuration: "var(--motion-d3)",
          transitionTimingFunction: "var(--ease-springy)"
        }}
      />
    </button>
  )
}

export default function NotificationsSection() {
  const { userDoc } = useUser()
  const { showToast } = useToast()
  const sectionRef = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)

  const [preferences, setPreferences] = useState<EmailNotificationPreferences>({
    enabled: true,
    onAssignedToTask: true,
    onRemovedFromTask: true,
    onCreatedTaskCompleted: true,
    onAssignedTaskCompleted: false,
    onTaskDueSoon: true,
    onTaskOverdue: true,
    onAssignedTaskUpdated: false
  })

  const [saving, setSaving] = useState<string | null>(null)

  // Load preferences from user doc
  useEffect(() => {
    if (userDoc?.notifications?.email) {
      setPreferences(userDoc.notifications.email)
    }
  }, [userDoc])

  // Scroll into view when accordion opens
  useEffect(() => {
    if (isOpen && sectionRef.current) {
      setTimeout(() => {
        sectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest"
        })
      }, 100)
    }
  }, [isOpen])

  // Debounced save function
  const saveTimeout = useMemo(() => {
    let timeout: NodeJS.Timeout | null = null
    return (key: string, value: boolean) => {
      if (timeout) clearTimeout(timeout)
      setSaving(key)

      timeout = setTimeout(async () => {
        if (!userDoc?.uid) return

        try {
          const updates: any = {
            notifications: {
              email: {
                [key]: value
              }
            },
            updatedAt: serverTimestamp()
          }

          if (userDoc.notifications?.email) {
            updates.notifications.email = {
              ...userDoc.notifications.email,
              [key]: value
            }
          }

          await setDoc(
            doc(db, "users", userDoc.uid),
            updates,
            { merge: true }
          )
          setSaving(null)
        } catch (error) {
          console.error("Failed to save notification preference:", error)
          setPreferences((prev) => ({ ...prev, [key]: !value }))
          showToast({
            type: "error",
            message: "Failed to save settings. Try again."
          })
          setSaving(null)
        }
      }, 500)
    }
  }, [userDoc?.uid, userDoc?.notifications?.email, showToast])

  const handleToggle = (key: keyof EmailNotificationPreferences, value: boolean) => {
    setPreferences((prev) => ({ ...prev, [key]: value }))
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
      title: "Task Reminders",
      items: [
        {
          key: "onTaskDueSoon" as const,
          label: "Task is due soon (24 hours)",
          description: "Reminds you when a task is due within 24 hours"
        },
        {
          key: "onTaskOverdue" as const,
          label: "Task is overdue",
          description: "Notifies you when a task becomes overdue"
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
    }
  ]

  return (
    <Disclosure defaultOpen={false}>
      {({ open }) => {
        // Sync open state
        if (open !== isOpen) {
          setIsOpen(open)
        }

        return (
          <div ref={sectionRef} className="border-b border-slate-200">
            <Disclosure.Button className="flex justify-between items-center w-full px-4 py-3 text-left">
              <span className="text-sm font-semibold text-slate-900">Notifications</span>
              <svg
                className={`w-4 h-4 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
                style={{
                  transitionDuration: "var(--motion-d1)",
                  transitionTimingFunction: "var(--ease-standard)"
                }}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </Disclosure.Button>

          <Disclosure.Panel className="p-4">
            {/* Simplified header */}
            <h4 className="text-sm font-semibold text-slate-900 mb-1">Email Notifications</h4>
            <p className="text-xs text-slate-500 mb-3">Choose which events trigger email notifications</p>

            {/* Single unified list with dividers */}
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {/* Global Toggle as first item */}
              <li className="flex items-center justify-between px-3 py-3 first:rounded-t-xl">
                <div className="min-w-0">
                  <label className="text-sm font-medium text-slate-900 cursor-pointer">
                    Enable all notifications
                  </label>
                  <p className="text-xs text-slate-500">
                    {preferences.enabled ? "Notifications are enabled" : "All notifications are disabled"}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {saving === "enabled" && (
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
                  <GlobalToggleSwitch
                    checked={preferences.enabled}
                    onChange={(v) => handleToggle("enabled", v)}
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
                    checked={preferences[item.key]}
                    onChange={(v) => handleToggle(item.key, v)}
                    disabled={!preferences.enabled}
                    saving={saving === item.key}
                  />
                ))
              )}
            </ul>
          </Disclosure.Panel>
          </div>
        )
      }}
    </Disclosure>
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
    <li className={`flex items-center justify-between px-3 py-3 last:rounded-b-xl ${disabled ? "opacity-50" : ""}`}>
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
        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-4" : "translate-x-0"
        }`}
        style={{
          transitionDuration: "var(--motion-d3)",
          transitionTimingFunction: "var(--ease-standard)"
        }}
      />
    </button>
  )
}
