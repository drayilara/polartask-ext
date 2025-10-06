import { useState, useEffect, useMemo } from "react"
import { Disclosure } from "@headlessui/react"
import { Switch } from "@headlessui/react"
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

export default function NotificationsSection() {
  const { userDoc } = useUser()
  const { showToast } = useToast()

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

  // Debounced save function
  const saveTimeout = useMemo(() => {
    let timeout: NodeJS.Timeout | null = null
    return (key: string, value: boolean) => {
      if (timeout) clearTimeout(timeout)
      setSaving(key)

      timeout = setTimeout(async () => {
        if (!userDoc?.uid) return

        try {
          // Use nested object structure instead of template literal for proper Firestore path
          const updates: any = {
            notifications: {
              email: {
                [key]: value
              }
            },
            updatedAt: serverTimestamp()
          }

          // Preserve other notification.email fields by merging with existing values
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

          // Revert the change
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
    // Optimistic update
    setPreferences((prev) => ({ ...prev, [key]: value }))

    // Debounced save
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
    <Disclosure>
      {({ open }) => (
        <div className="border border-gray-200 rounded-lg">
          <Disclosure.Button className="flex justify-between items-center w-full px-4 py-3 text-left hover:bg-gray-50">
            <span className="text-sm font-medium text-gray-700">Notifications</span>
            <svg
              className={`w-5 h-5 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </Disclosure.Button>
          <Disclosure.Panel className="px-4 pb-4 space-y-6">
            {/* Global Email Toggle */}
            <div className="flex items-center justify-between py-3 border-b border-gray-200">
              <div>
                <h4 className="text-base font-semibold text-gray-900">Email Notifications</h4>
                <p className="text-sm text-gray-600 mt-1">
                  {preferences.enabled
                    ? "Choose which events trigger email notifications"
                    : "All email notifications are currently disabled"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {saving === "enabled" && (
                  <svg
                    className="animate-spin h-4 w-4 text-purple-600"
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
                <Switch
                  checked={preferences.enabled}
                  onChange={(value) => handleToggle("enabled", value)}
                  className={`${
                    preferences.enabled ? "bg-purple-600" : "bg-gray-300"
                  } relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2`}
                >
                  <span
                    className={`${
                      preferences.enabled ? "translate-x-6" : "translate-x-1"
                    } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                  />
                </Switch>
              </div>
            </div>

            {/* Individual Notification Settings */}
            <div className="space-y-6">
              {notificationGroups.map((group) => (
                <div key={group.title}>
                  <h5 className="text-xs font-medium text-gray-600 mb-3">{group.title}</h5>
                  <div className="space-y-3">
                    {group.items.map((item) => (
                      <div
                        key={item.key}
                        className={`flex items-start justify-between py-2 ${
                          !preferences.enabled ? "opacity-50" : ""
                        }`}
                      >
                        <div className="flex-1 pr-4">
                          <label
                            htmlFor={item.key}
                            className={`text-sm font-medium ${
                              preferences.enabled ? "text-gray-900 cursor-pointer" : "text-gray-500"
                            }`}
                          >
                            {item.label}
                          </label>
                          <p className="text-xs text-gray-600 mt-0.5">{item.description}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {saving === item.key && (
                            <svg
                              className="animate-spin h-4 w-4 text-purple-600"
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
                          <Switch
                            id={item.key}
                            checked={preferences[item.key]}
                            onChange={(value) => handleToggle(item.key, value)}
                            disabled={!preferences.enabled}
                            className={`${
                              preferences[item.key] && preferences.enabled
                                ? "bg-purple-600"
                                : "bg-gray-300"
                            } relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`}
                            title={!preferences.enabled ? "Enable email notifications first" : ""}
                          >
                            <span
                              className={`${
                                preferences[item.key] ? "translate-x-6" : "translate-x-1"
                              } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                            />
                          </Switch>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Disclosure.Panel>
        </div>
      )}
    </Disclosure>
  )
}
