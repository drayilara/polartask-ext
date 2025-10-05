import { collection, query, where, getDocs, Timestamp, doc, updateDoc } from "firebase/firestore"
import { db } from "./firebase"
import { shouldSendEmailNotification } from "./taskNotifications"
import type { TaskDoc } from "./db"
import { sendMail } from "~/utils/sendMail"
import { taskDueSoonEmailHtml, taskOverdueEmailHtml } from "~/utils/taskAssignmentEmailHtml"

/**
 * Email payload for rate-limited sending
 */
interface EmailPayload {
  to: string
  subject: string
  html: string
  taskTitle: string
}

/**
 * Send emails with rate limiting (max 2 per second for Resend)
 * Sends emails sequentially with 500ms delay between each
 */
async function sendEmailsWithRateLimit(emails: EmailPayload[]): Promise<void> {
  for (let i = 0; i < emails.length; i++) {
    const email = emails[i]

    try {
      const result = await sendMail({
        to: email.to,
        subject: email.subject,
        html: email.html
      })

      console.log(`[dueDateChecker] Sent email ${i + 1}/${emails.length} for task "${email.taskTitle}" to ${email.to}`, result)
    } catch (error) {
      console.error(`[dueDateChecker] Failed to send email ${i + 1}/${emails.length} to ${email.to}:`, error)
    }

    // Wait 500ms before next email (2 requests/second max)
    if (i < emails.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 500))
    }
  }
}

/**
 * Combine endDate and endTime to get actual due timestamp
 * If endTime is null, returns endDate (midnight)
 */
function getActualDueTimestamp(endDate: Timestamp, endTime: string | null): Timestamp {
  const dueDate = endDate.toDate()

  if (endTime) {
    // Parse time string like "17:00" or "9:30"
    const [hours, minutes] = endTime.split(':').map(Number)
    dueDate.setHours(hours, minutes, 0, 0)
  }
  // else: keep as midnight

  return Timestamp.fromDate(dueDate)
}

/**
 * Check for tasks due soon (within next 24 hours) and send notifications
 */
export async function checkDueSoonTasks(): Promise<void> {
  try {
    const now = Timestamp.now()
    const yesterday = Timestamp.fromMillis(now.toMillis() - 24 * 60 * 60 * 1000)
    const next24Hours = Timestamp.fromMillis(now.toMillis() + 24 * 60 * 60 * 1000)
    const next48Hours = Timestamp.fromMillis(now.toMillis() + 48 * 60 * 60 * 1000)

    const emailsToSend: EmailPayload[] = []

    // Query all workspaces - we'll filter by workspace membership in the loop
    const workspacesSnapshot = await getDocs(collection(db, "workspaces"))
    console.log(`[dueDateChecker] Found ${workspacesSnapshot.docs.length} workspaces`)

    for (const workspaceDoc of workspacesSnapshot.docs) {
      const workspaceId = workspaceDoc.id

      // Get all projects in this workspace
      const projectsSnapshot = await getDocs(
        collection(db, `workspaces/${workspaceId}/projects`)
      )
      console.log(`[dueDateChecker] Workspace ${workspaceId}: Found ${projectsSnapshot.docs.length} projects`)

      for (const projectDoc of projectsSnapshot.docs) {
        const projectId = projectDoc.id

        // Query tasks with broader range to catch tasks with endTime
        // endDate could be yesterday (midnight) but endTime makes it due today/tomorrow
        const tasksRef = collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`)
        const q = query(
          tasksRef,
          where("endDate", ">=", yesterday),
          where("endDate", "<=", next48Hours),
          where("status", "in", ["not_started", "in_progress"])
        )

        const tasksSnapshot = await getDocs(q)
        console.log(`[dueDateChecker] Project ${projectId}: Found ${tasksSnapshot.docs.length} tasks in date range`)

        for (const taskDoc of tasksSnapshot.docs) {
          const task = taskDoc.data() as TaskDoc
          console.log(`[dueDateChecker] Checking task "${task.title}" (${task.id})`)

          // Get actual due time combining endDate + endTime
          const actualDueTime = getActualDueTimestamp(task.endDate, task.endTime)
          console.log(`[dueDateChecker] Task "${task.title}": actualDueTime=${actualDueTime.toDate()}, now=${now.toDate()}, next24h=${next24Hours.toDate()}`)

          // Filter: only tasks due within next 24 hours
          if (actualDueTime.toMillis() < now.toMillis()) {
            console.log(`[dueDateChecker] Task "${task.title}" filtered: actualDueTime < now (already due)`)
            continue
          }
          if (actualDueTime.toMillis() > next24Hours.toMillis()) {
            console.log(`[dueDateChecker] Task "${task.title}" filtered: actualDueTime > next24Hours (too far in future)`)
            continue
          }
          console.log(`[dueDateChecker] Task "${task.title}" PASSED time filter, checking spam prevention...`)

          // Skip if notification sent in last 12 hours (prevent spam)
          if (task.lastDueSoonNotificationAt) {
            const lastNotified = task.lastDueSoonNotificationAt as Timestamp
            const twelveHoursAgo = now.toMillis() - 12 * 60 * 60 * 1000
            if (lastNotified.toMillis() > twelveHoursAgo) {
              console.log(`[dueDateChecker] Task "${task.title}" skipped: notification sent within last 12h (at ${lastNotified.toDate()})`)
              continue
            }
          }
          console.log(`[dueDateChecker] Task "${task.title}" PASSED spam prevention`)

          // Collect emails for this task's recipients
          const recipientIds = new Set([...task.assignees, task.createdBy])
          console.log(`[dueDateChecker] Task "${task.title}": ${recipientIds.size} recipients to notify`)

          for (const userId of recipientIds) {
            try {
              console.log(`[dueDateChecker] Processing recipient: ${userId}`)

              // Check user preference
              const shouldNotify = await shouldSendEmailNotification(userId, "onTaskDueSoon")
              if (!shouldNotify) {
                console.log(`[dueDateChecker] User ${userId} has onTaskDueSoon disabled, skipping`)
                continue
              }
              console.log(`[dueDateChecker] User ${userId} has onTaskDueSoon enabled`)

              // Get user details
              const userDoc = await getDocs(
                query(collection(db, "users"), where("__name__", "==", userId))
              )
              if (userDoc.empty) {
                console.warn(`[dueDateChecker] User ${userId} not found`)
                continue
              }

              const userData = userDoc.docs[0].data()
              const recipientEmail = userData?.email

              if (!recipientEmail) {
                console.warn(`[dueDateChecker] User ${userId} has no email`)
                continue
              }
              console.log(`[dueDateChecker] User ${userId} email: ${recipientEmail}`)

              // Format due date for email using actual due time
              const dueDate = actualDueTime
                ? `${actualDueTime.toDate().toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric"
                  })}${task.endTime ? ` at ${task.endTime}` : ""}`
                : null

              // Collect email payload
              const subject = `Task due soon: "${task.title}"`
              const html = taskDueSoonEmailHtml({
                taskTitle: task.title,
                taskDescription: task.description,
                priority: task.priority,
                dueDate,
              })

              emailsToSend.push({
                to: recipientEmail,
                subject,
                html,
                taskTitle: task.title
              })

              console.log(`[dueDateChecker] Queued email for task "${task.title}" to ${recipientEmail}`)
            } catch (error) {
              console.error(`[dueDateChecker] Failed to process recipient ${userId}:`, error)
            }
          }

          // Update task with notification timestamp
          try {
            const taskRef = doc(
              db,
              `workspaces/${workspaceId}/projects/${projectId}/tasks/${task.id}`
            )
            await updateDoc(taskRef, {
              lastDueSoonNotificationAt: Timestamp.now(),
            })
          } catch (error) {
            console.error(`[dueDateChecker] Failed to update task ${task.id} with notification timestamp:`, error)
          }
        }
      }
    }

    // Send all collected emails with rate limiting
    console.log(`[dueDateChecker] Sending ${emailsToSend.length} due soon emails with rate limiting...`)
    await sendEmailsWithRateLimit(emailsToSend)

    console.log("[dueDateChecker] Due soon check completed")
  } catch (error) {
    console.error("[dueDateChecker] Error checking due soon tasks:", error)
  }
}

/**
 * Check for overdue tasks and send notifications
 */
export async function checkOverdueTasks(): Promise<void> {
  try {
    const now = Timestamp.now()
    const twoDaysAgo = Timestamp.fromMillis(now.toMillis() - 2 * 24 * 60 * 60 * 1000)
    const tomorrow = Timestamp.fromMillis(now.toMillis() + 24 * 60 * 60 * 1000)

    const emailsToSend: EmailPayload[] = []

    // Query all workspaces
    const workspacesSnapshot = await getDocs(collection(db, "workspaces"))

    for (const workspaceDoc of workspacesSnapshot.docs) {
      const workspaceId = workspaceDoc.id

      // Get all projects in this workspace
      const projectsSnapshot = await getDocs(
        collection(db, `workspaces/${workspaceId}/projects`)
      )

      for (const projectDoc of projectsSnapshot.docs) {
        const projectId = projectDoc.id

        // Query tasks with broader range to catch tasks with endTime
        // We'll filter in-memory based on actual due timestamp
        const tasksRef = collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`)
        const q = query(
          tasksRef,
          where("endDate", ">=", twoDaysAgo),
          where("endDate", "<", tomorrow),
          where("status", "in", ["not_started", "in_progress"])
        )

        const tasksSnapshot = await getDocs(q)

        for (const taskDoc of tasksSnapshot.docs) {
          const task = taskDoc.data() as TaskDoc

          // Get actual due time combining endDate + endTime
          const actualDueTime = getActualDueTimestamp(task.endDate, task.endTime)

          // Filter: only tasks that are actually overdue
          if (actualDueTime.toMillis() >= now.toMillis()) {
            continue
          }

          // Skip if notification sent in last 24 hours (prevent spam)
          if (task.lastOverdueNotificationAt) {
            const lastNotified = task.lastOverdueNotificationAt as Timestamp
            const twentyFourHoursAgo = now.toMillis() - 24 * 60 * 60 * 1000
            if (lastNotified.toMillis() > twentyFourHoursAgo) {
              continue
            }
          }

          // Collect emails for this task's recipients
          const recipientIds = new Set([...task.assignees, task.createdBy])

          for (const userId of recipientIds) {
            try {
              // Check user preference
              const shouldNotify = await shouldSendEmailNotification(userId, "onTaskOverdue")
              if (!shouldNotify) {
                console.log(`[dueDateChecker] User ${userId} has onTaskOverdue disabled, skipping`)
                continue
              }

              // Get user details
              const userDoc = await getDocs(
                query(collection(db, "users"), where("__name__", "==", userId))
              )
              if (userDoc.empty) {
                console.warn(`[dueDateChecker] User ${userId} not found`)
                continue
              }

              const userData = userDoc.docs[0].data()
              const recipientEmail = userData?.email

              if (!recipientEmail) {
                console.warn(`[dueDateChecker] User ${userId} has no email`)
                continue
              }

              // Calculate how long overdue based on actual due time
              const overdueMs = now.toMillis() - actualDueTime.toMillis()
              const overdueDays = Math.floor(overdueMs / (24 * 60 * 60 * 1000))
              const overdueHours = Math.floor((overdueMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000))

              let overdueText = ""
              if (overdueDays > 0) {
                overdueText = `${overdueDays} day${overdueDays > 1 ? "s" : ""}`
                if (overdueHours > 0) {
                  overdueText += ` and ${overdueHours} hour${overdueHours > 1 ? "s" : ""}`
                }
              } else if (overdueHours > 0) {
                overdueText = `${overdueHours} hour${overdueHours > 1 ? "s" : ""}`
              } else {
                overdueText = "less than an hour"
              }

              const dueDateFormatted = actualDueTime
                ? `${actualDueTime.toDate().toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric"
                  })}${task.endTime ? ` at ${task.endTime}` : ""}`
                : null

              // Collect email payload
              const subject = `Task overdue: "${task.title}"`
              const html = taskOverdueEmailHtml({
                taskTitle: task.title,
                taskDescription: task.description,
                priority: task.priority,
                dueDate: dueDateFormatted,
                overdueBy: overdueText,
              })

              emailsToSend.push({
                to: recipientEmail,
                subject,
                html,
                taskTitle: task.title
              })

              console.log(`[dueDateChecker] Queued overdue email for task "${task.title}" to ${recipientEmail}`)
            } catch (error) {
              console.error(`[dueDateChecker] Failed to process recipient ${userId}:`, error)
            }
          }

          // Update task with notification timestamp
          try {
            const taskRef = doc(
              db,
              `workspaces/${workspaceId}/projects/${projectId}/tasks/${task.id}`
            )
            await updateDoc(taskRef, {
              lastOverdueNotificationAt: Timestamp.now(),
            })
          } catch (error) {
            console.error(`[dueDateChecker] Failed to update task ${task.id} with notification timestamp:`, error)
          }
        }
      }
    }

    // Send all collected emails with rate limiting
    console.log(`[dueDateChecker] Sending ${emailsToSend.length} overdue emails with rate limiting...`)
    await sendEmailsWithRateLimit(emailsToSend)

    console.log("[dueDateChecker] Overdue check completed")
  } catch (error) {
    console.error("[dueDateChecker] Error checking overdue tasks:", error)
  }
}
