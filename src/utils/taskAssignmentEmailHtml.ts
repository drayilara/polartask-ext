export type ChangeDetail = {
  field: string
  oldValue: string
  newValue: string
  type: "changed" | "added" | "removed"
}

export function taskAssignmentEmailHtml({
  assignerName,
  taskTitle,
  taskDescription,
  priority,
  dueDate,
  notificationType,
}: {
  assignerName: string
  taskTitle: string
  taskDescription?: string | null
  priority?: string | null
  dueDate?: string | null
  notificationType: "assigned" | "removed"
}) {
  const isAssigned = notificationType === "assigned"
  const actionText = isAssigned ? "assigned you to" : "removed you from"
  const headerColor = isAssigned ? "#2563eb" : "#dc2626"
  const headerTitle = isAssigned ? "You've been assigned to a task" : "You've been removed from a task"

  const priorityColors: Record<string, string> = {
    low: "#10b981",
    normal: "#3b82f6",
    high: "#f59e0b",
    urgent: "#ef4444"
  }

  const priorityColor = priority ? priorityColors[priority.toLowerCase()] || "#6b7280" : "#6b7280"
  const priorityLabel = priority ? priority.charAt(0).toUpperCase() + priority.slice(1) : "Normal"

  return `
  <div style="font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#111;background:#f9fafb;padding:20px">
    <div style="max-width:600px;margin:0 auto;background:white;border-radius:12px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.08)">
      <div style="padding:24px 28px;border-bottom:1px solid #eee;background:${headerColor};color:white">
        <h2 style="margin:0;font-size:20px;font-weight:600">${headerTitle}</h2>
      </div>
      <div style="padding:28px">
        <p style="margin:0 0 20px 0;font-size:15px;color:#333">
          <strong>${assignerName}</strong> ${actionText} a task.
        </p>

        <div style="background:#f9fafb;border-left:4px solid ${headerColor};padding:16px;border-radius:6px;margin-bottom:20px">
          <h3 style="margin:0 0 12px 0;font-size:16px;font-weight:600;color:#111">${taskTitle}</h3>

          ${taskDescription ? `
          <p style="margin:0 0 12px 0;font-size:14px;color:#555;line-height:1.6">
            ${taskDescription}
          </p>
          ` : ""}

          <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:12px">
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:12px;font-weight:500;color:#6b7280">Priority:</span>
              <span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:500;background-color:${priorityColor}20;color:${priorityColor}">
                ${priorityLabel}
              </span>
            </div>

            ${dueDate ? `
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:12px;font-weight:500;color:#6b7280">Due:</span>
              <span style="font-size:12px;color:#111">${dueDate}</span>
            </div>
            ` : ""}
          </div>
        </div>

        ${isAssigned ? `
        <p style="font-size:14px;color:#555;margin:0">
          Open PolarTask in Gmail to view and work on this task.
        </p>
        ` : `
        <p style="font-size:14px;color:#555;margin:0">
          You are no longer assigned to this task.
        </p>
        `}
      </div>
      <div style="padding:16px 20px;font-size:12px;color:#777;border-top:1px solid #eee;text-align:center">
        This is an automated notification from PolarTask.
      </div>
    </div>
  </div>
`
}

export function taskCompletionEmailHtml({
  completerName,
  taskTitle,
  taskDescription,
  priority,
  recipientType,
}: {
  completerName: string
  taskTitle: string
  taskDescription?: string | null
  priority?: string | null
  recipientType: "creator" | "assignee"
}) {
  const isCreator = recipientType === "creator"
  const headerColor = "#10b981"
  const headerTitle = isCreator
    ? "Your task has been completed"
    : "A task you're assigned to has been completed"
  const messageText = isCreator
    ? `<strong>${completerName}</strong> completed a task you created.`
    : `<strong>${completerName}</strong> completed a task you're assigned to.`

  const priorityColors: Record<string, string> = {
    low: "#10b981",
    normal: "#3b82f6",
    high: "#f59e0b",
    urgent: "#ef4444"
  }

  const priorityColor = priority ? priorityColors[priority.toLowerCase()] || "#6b7280" : "#6b7280"
  const priorityLabel = priority ? priority.charAt(0).toUpperCase() + priority.slice(1) : "Normal"

  return `
  <div style="font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#111;background:#f9fafb;padding:20px">
    <div style="max-width:600px;margin:0 auto;background:white;border-radius:12px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.08)">
      <div style="padding:24px 28px;border-bottom:1px solid #eee;background:${headerColor};color:white">
        <h2 style="margin:0;font-size:20px;font-weight:600">${headerTitle}</h2>
      </div>
      <div style="padding:28px">
        <p style="margin:0 0 20px 0;font-size:15px;color:#333">
          ${messageText}
        </p>

        <div style="background:#f0fdf4;border-left:4px solid ${headerColor};padding:16px;border-radius:6px;margin-bottom:20px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <svg style="width:20px;height:20px;color:#10b981" fill="currentColor" viewBox="0 0 20 20">
              <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/>
            </svg>
            <h3 style="margin:0;font-size:16px;font-weight:600;color:#111">${taskTitle}</h3>
          </div>

          ${taskDescription ? `
          <p style="margin:0 0 12px 0;font-size:14px;color:#555;line-height:1.6">
            ${taskDescription}
          </p>
          ` : ""}

          <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:12px">
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:12px;font-weight:500;color:#6b7280">Priority:</span>
              <span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:500;background-color:${priorityColor}20;color:${priorityColor}">
                ${priorityLabel}
              </span>
            </div>
          </div>
        </div>

        <p style="font-size:14px;color:#555;margin:0">
          Open PolarTask in Gmail to view completed tasks.
        </p>
      </div>
      <div style="padding:16px 20px;font-size:12px;color:#777;border-top:1px solid #eee;text-align:center">
        This is an automated notification from PolarTask.
      </div>
    </div>
  </div>
`
}

export function taskUpdateEmailHtml({
  updaterName,
  taskTitle,
  changes,
}: {
  updaterName: string
  taskTitle: string
  changes: ChangeDetail[]
}) {
  const headerColor = "#8b5cf6"
  const headerTitle = "A task has been updated"

  // Format changes for display
  const formatChange = (change: ChangeDetail): string => {
    const fieldLabels: Record<string, string> = {
      title: "Title",
      description: "Description",
      priority: "Priority",
      startDate: "Start date",
      startTime: "Start time",
      endDate: "Due date",
      endTime: "End time",
      color: "Card color",
      tags: "Tags",
      subtasks: "Subtasks",
      links: "Links"
    }

    const label = fieldLabels[change.field] || change.field

    if (change.type === "added") {
      return `<strong>${label}</strong> added: ${change.newValue}`
    } else if (change.type === "removed") {
      return `<strong>${label}</strong> removed: ${change.oldValue}`
    } else {
      // changed
      if (change.field === "description") {
        return `<strong>${label}</strong> updated`
      }
      return `<strong>${label}</strong>: ${change.oldValue} → ${change.newValue}`
    }
  }

  const changesHtml = changes
    .map((change) => `<li style="margin-bottom:8px;color:#374151">${formatChange(change)}</li>`)
    .join("")

  return `
  <div style="font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#111;background:#f9fafb;padding:20px">
    <div style="max-width:600px;margin:0 auto;background:white;border-radius:12px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.08)">
      <div style="padding:24px 28px;border-bottom:1px solid #eee;background:${headerColor};color:white">
        <h2 style="margin:0;font-size:20px;font-weight:600">${headerTitle}</h2>
      </div>
      <div style="padding:28px">
        <p style="margin:0 0 20px 0;font-size:15px;color:#333">
          <strong>${updaterName}</strong> updated a task you're assigned to.
        </p>

        <div style="background:#faf5ff;border-left:4px solid ${headerColor};padding:16px;border-radius:6px;margin-bottom:20px">
          <h3 style="margin:0 0 16px 0;font-size:16px;font-weight:600;color:#111">${taskTitle}</h3>

          <div style="margin-top:12px">
            <p style="margin:0 0 8px 0;font-size:13px;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:0.5px">Changes:</p>
            <ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.8">
              ${changesHtml}
            </ul>
          </div>
        </div>

        <p style="font-size:14px;color:#555;margin:0">
          Open PolarTask in Gmail to view the updated task.
        </p>
      </div>
      <div style="padding:16px 20px;font-size:12px;color:#777;border-top:1px solid #eee;text-align:center">
        This is an automated notification from PolarTask.
      </div>
    </div>
  </div>
`
}

export function taskDueSoonEmailHtml({
  taskTitle,
  taskDescription,
  priority,
  dueDate,
}: {
  taskTitle: string
  taskDescription?: string | null
  priority?: string | null
  dueDate?: string | null
}) {
  const headerColor = "#f59e0b"
  const headerTitle = "Task due soon"

  const priorityColors: Record<string, string> = {
    low: "#10b981",
    normal: "#3b82f6",
    high: "#f59e0b",
    urgent: "#ef4444"
  }

  const priorityColor = priority ? priorityColors[priority.toLowerCase()] || "#6b7280" : "#6b7280"
  const priorityLabel = priority ? priority.charAt(0).toUpperCase() + priority.slice(1) : "Normal"

  return `
  <div style="font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#111;background:#f9fafb;padding:20px">
    <div style="max-width:600px;margin:0 auto;background:white;border-radius:12px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.08)">
      <div style="padding:24px 28px;border-bottom:1px solid #eee;background:${headerColor};color:white">
        <h2 style="margin:0;font-size:20px;font-weight:600">${headerTitle}</h2>
      </div>
      <div style="padding:28px">
        <p style="margin:0 0 20px 0;font-size:15px;color:#333">
          A task you're working on is due within the next 24 hours.
        </p>

        <div style="background:#fffbeb;border-left:4px solid ${headerColor};padding:16px;border-radius:6px;margin-bottom:20px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <svg style="width:20px;height:20px;color:#f59e0b" fill="currentColor" viewBox="0 0 20 20">
              <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
            </svg>
            <h3 style="margin:0;font-size:16px;font-weight:600;color:#111">${taskTitle}</h3>
          </div>

          ${taskDescription ? `
          <p style="margin:0 0 12px 0;font-size:14px;color:#555;line-height:1.6">
            ${taskDescription}
          </p>
          ` : ""}

          <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:12px">
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:12px;font-weight:500;color:#6b7280">Priority:</span>
              <span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:500;background-color:${priorityColor}20;color:${priorityColor}">
                ${priorityLabel}
              </span>
            </div>

            ${dueDate ? `
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:12px;font-weight:500;color:#6b7280">Due:</span>
              <span style="font-size:12px;color:#111;font-weight:600">${dueDate}</span>
            </div>
            ` : ""}
          </div>
        </div>

        <p style="font-size:14px;color:#555;margin:0">
          Open PolarTask in Gmail to work on this task.
        </p>
      </div>
      <div style="padding:16px 20px;font-size:12px;color:#777;border-top:1px solid #eee;text-align:center">
        This is an automated notification from PolarTask.
      </div>
    </div>
  </div>
`
}

export function taskOverdueEmailHtml({
  taskTitle,
  taskDescription,
  priority,
  dueDate,
  overdueBy,
}: {
  taskTitle: string
  taskDescription?: string | null
  priority?: string | null
  dueDate?: string | null
  overdueBy?: string | null
}) {
  const headerColor = "#ef4444"
  const headerTitle = "Task overdue"

  const priorityColors: Record<string, string> = {
    low: "#10b981",
    normal: "#3b82f6",
    high: "#f59e0b",
    urgent: "#ef4444"
  }

  const priorityColor = priority ? priorityColors[priority.toLowerCase()] || "#6b7280" : "#6b7280"
  const priorityLabel = priority ? priority.charAt(0).toUpperCase() + priority.slice(1) : "Normal"

  return `
  <div style="font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#111;background:#f9fafb;padding:20px">
    <div style="max-width:600px;margin:0 auto;background:white;border-radius:12px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.08)">
      <div style="padding:24px 28px;border-bottom:1px solid #eee;background:${headerColor};color:white">
        <h2 style="margin:0;font-size:20px;font-weight:600">${headerTitle}</h2>
      </div>
      <div style="padding:28px">
        <p style="margin:0 0 20px 0;font-size:15px;color:#333">
          A task you're working on is overdue.
        </p>

        <div style="background:#fef2f2;border-left:4px solid ${headerColor};padding:16px;border-radius:6px;margin-bottom:20px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <svg style="width:20px;height:20px;color:#ef4444" fill="currentColor" viewBox="0 0 20 20">
              <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"/>
            </svg>
            <h3 style="margin:0;font-size:16px;font-weight:600;color:#111">${taskTitle}</h3>
          </div>

          ${taskDescription ? `
          <p style="margin:0 0 12px 0;font-size:14px;color:#555;line-height:1.6">
            ${taskDescription}
          </p>
          ` : ""}

          <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:12px">
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:12px;font-weight:500;color:#6b7280">Priority:</span>
              <span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:500;background-color:${priorityColor}20;color:${priorityColor}">
                ${priorityLabel}
              </span>
            </div>

            ${dueDate ? `
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:12px;font-weight:500;color:#6b7280">Was due:</span>
              <span style="font-size:12px;color:#111">${dueDate}</span>
            </div>
            ` : ""}

            ${overdueBy ? `
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:12px;font-weight:500;color:#6b7280">Overdue by:</span>
              <span style="font-size:12px;color:#ef4444;font-weight:600">${overdueBy}</span>
            </div>
            ` : ""}
          </div>
        </div>

        <p style="font-size:14px;color:#555;margin:0">
          Open PolarTask in Gmail to complete this task.
        </p>
      </div>
      <div style="padding:16px 20px;font-size:12px;color:#777;border-top:1px solid #eee;text-align:center">
        This is an automated notification from PolarTask.
      </div>
    </div>
  </div>
`
}
