import { inviteEmailHtml } from "~/utils/inviteEmailHtml"
import { taskAssignmentEmailHtml, taskCompletionEmailHtml, taskUpdateEmailHtml } from "~/utils/taskAssignmentEmailHtml"
import { sendMail, sendBatchMail } from "~/utils/sendMail"
import { checkDueSoonTasks, checkOverdueTasks } from "~/utils/dueDateChecker"

/**
 * Format Slack message with blocks for better readability
 */
function formatSlackMessage(type: "support" | "feedback", data: any): any {
  const isAnonymous = data.metadata.user.uid === "anonymous"
  const userDisplay = isAnonymous
    ? `Anonymous User${data.metadata.user.email ? ` (${data.metadata.user.email})` : " (from auth screen)"}`
    : `${data.metadata.user.displayName || "Unknown"} (${data.metadata.user.email || "No email"})`

  if (type === "support") {
    const categoryLabels: Record<string, string> = {
      bug_report: "🐛 Bug Report",
      feature_request: "✨ Feature Request",
      general_question: "❓ General Question",
      account_issue: "👤 Account Issue",
      technical_support: "🔧 Technical Support",
    }

    const categoryLabel = categoryLabels[data.category] || data.category

    const blocks: any[] = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `New Support Request: ${categoryLabel}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*User:* ${userDisplay}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Message:*\n${data.message}`,
        },
      },
    ]

    // Add workspace info if not anonymous
    if (!isAnonymous && data.metadata.workspace.name) {
      blocks.push({
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*Workspace:*\n${data.metadata.workspace.name}`,
          },
          {
            type: "mrkdwn",
            text: `*Role:*\n${data.metadata.workspace.role || "N/A"}`,
          },
        ],
      })
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Workspace ID:* ${data.metadata.workspace.id || "N/A"}`,
        },
      })
    }

    // Technical details
    blocks.push({
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Extension Version:*\n${data.metadata.extension.version}`,
        },
        {
          type: "mrkdwn",
          text: `*Platform:*\n${data.metadata.system.platform}`,
        },
      ],
    })

    blocks.push({
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Browser:*\n${data.metadata.browser.language}`,
        },
        {
          type: "mrkdwn",
          text: `*Screen:*\n${data.metadata.browser.screenResolution}`,
        },
      ],
    })

    blocks.push({
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Timezone:*\n${data.metadata.system.timezone}`,
        },
        {
          type: "mrkdwn",
          text: `*URL:*\n${data.metadata.context.currentURL.substring(0, 50)}${data.metadata.context.currentURL.length > 50 ? '...' : ''}`,
        },
      ],
    })

    // User agent (truncated)
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*User Agent:*\n\`${data.metadata.browser.userAgent.substring(0, 100)}${data.metadata.browser.userAgent.length > 100 ? '...' : ''}\``,
      },
    })

    blocks.push({
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `Request ID: ${data.requestId} | User ID: ${data.metadata.user.uid}`,
        },
      ],
    })

    return { blocks }
  } else {
    // Feedback
    const blocks: any[] = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "💬 New Feedback",
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*User:* ${userDisplay}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Feedback:*\n${data.message}`,
        },
      },
    ]

    // Add workspace info if not anonymous
    if (!isAnonymous && data.metadata.workspace.name) {
      blocks.push({
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*Workspace:*\n${data.metadata.workspace.name}`,
          },
          {
            type: "mrkdwn",
            text: `*Role:*\n${data.metadata.workspace.role || "N/A"}`,
          },
        ],
      })
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Workspace ID:* ${data.metadata.workspace.id || "N/A"}`,
        },
      })
    }

    // Technical details
    blocks.push({
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Extension Version:*\n${data.metadata.extension.version}`,
        },
        {
          type: "mrkdwn",
          text: `*Platform:*\n${data.metadata.system.platform}`,
        },
      ],
    })

    blocks.push({
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Browser:*\n${data.metadata.browser.language}`,
        },
        {
          type: "mrkdwn",
          text: `*Screen:*\n${data.metadata.browser.screenResolution}`,
        },
      ],
    })

    blocks.push({
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Timezone:*\n${data.metadata.system.timezone}`,
        },
        {
          type: "mrkdwn",
          text: `*URL:*\n${data.metadata.context.currentURL.substring(0, 50)}${data.metadata.context.currentURL.length > 50 ? '...' : ''}`,
        },
      ],
    })

    // User agent (truncated)
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*User Agent:*\n\`${data.metadata.browser.userAgent.substring(0, 100)}${data.metadata.browser.userAgent.length > 100 ? '...' : ''}\``,
      },
    })

    blocks.push({
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `Feedback ID: ${data.feedbackId} | User ID: ${data.metadata.user.uid}`,
        },
      ],
    })

    return { blocks }
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  switch (msg?.type) {
    case "PT_GOOGLE_OAUTH":
      (async () => {
        try {
          const redirectUri = chrome.identity.getRedirectURL()
          console.log("[PT AUTH] redirectUri:", redirectUri)

          const clientId = (chrome.runtime.getManifest() as any)?.oauth2?.client_id as string
          const params = new URLSearchParams({
            client_id: clientId,
            response_type: "token id_token",
            redirect_uri: redirectUri,
            scope: "openid email profile",
            prompt: "consent",
            include_granted_scopes: "true",
            nonce: crypto.getRandomValues(new Uint32Array(4)).join(""),
            state: crypto.getRandomValues(new Uint32Array(4)).join("")
          })
          const url = `https://accounts.google.com/o/oauth2/v2/auth?${params}`

          console.log("[PT AUTH] auth URL:", url)

          const redirected = await chrome.identity.launchWebAuthFlow({ url, interactive: true })
          console.log("[PT AUTH] redirected URL:", redirected)

          const hash = new URL(redirected).hash.slice(1)
          const data = Object.fromEntries(new URLSearchParams(hash))
          const accessToken = data["access_token"]
          const idToken = data["id_token"]
          const error = data["error"] || data["error_description"]

          console.log("[PT AUTH] parsed:", { hasAccess: !!accessToken, hasId: !!idToken, error })
          if (error) throw new Error(String(error))
          if (!accessToken && !idToken) throw new Error("No tokens returned from Google")

          sendResponse({ ok: true, accessToken, idToken })
        } catch (e: any) {
          console.error("[PT AUTH] ERROR:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || String(e) })
        }
      })()
      return true

    case "SEND_EMAIL":
      console.log("[BG] SEND_EMAIL message received:", msg.payload)

      ;(async () => {
        try {
          const { inviteId, workspaceId, workspaceName, inviterName, inviterEmail, email } = msg.payload

          const subject = `You've been invited to PolarTask ${workspaceName ? ` – ${workspaceName}` : ""}`
          const url = `https://mail.google.com/mail/u/#polartask?inviteId=${inviteId}&workspaceId=${workspaceId}`
          const html = inviteEmailHtml({ inviterName, inviterEmail, workspaceName, url })

          console.log("[BG] About to send email:", { to: email, subject })

          const data = await sendMail({ to: email, subject, html })

          console.log("[BG] Resend success:", data)
          sendResponse({ ok: true, emailId: data?.id ?? null })
        } catch (e: any) {
          console.error("[BG] SEND_EMAIL failed:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || "Failed to send" })
        }
      })()
      return true

    case "SEND_BATCH_EMAIL":
      console.log("[BG] SEND_BATCH_EMAIL message received:", msg.payload)

      ;(async () => {
        try {
          const { invites } = msg.payload

          if (!invites || invites.length === 0) {
            sendResponse({ ok: false, error: "No invites provided" })
            return
          }

          console.log(`[BG] Sending batch of ${invites.length} invites`)

          // Prepare batch emails
          const emails = invites.map((invite: any) => {
            const subject = `You've been invited to PolarTask ${invite.workspaceName ? ` – ${invite.workspaceName}` : ""}`
            const url = `https://mail.google.com/mail/u/#polartask?inviteId=${invite.inviteId}&workspaceId=${invite.workspaceId}`
            const html = inviteEmailHtml({
              inviterName: invite.inviterName,
              inviterEmail: invite.inviterEmail,
              workspaceName: invite.workspaceName,
              url,
            })

            return {
              to: invite.email,
              subject,
              html,
            }
          })

          const result = await sendBatchMail(emails)

          console.log("[BG] Batch send success:", result)
          sendResponse({
            ok: true,
            data: result.data,
            errors: result.errors,
            sent: result.data?.length ?? 0,
            failed: result.errors?.length ?? 0,
          })
        } catch (e: any) {
          console.error("[BG] SEND_BATCH_EMAIL failed:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || "Failed to send batch" })
        }
      })()
      return true

    case "SEND_TASK_NOTIFICATION":
      console.log("[BG] SEND_TASK_NOTIFICATION message received:", msg.payload)

      ;(async () => {
        try {
          const { recipientEmail, assignerName, taskTitle, taskDescription, priority, dueDate, notificationType } = msg.payload

          const isAssigned = notificationType === "assigned"
          const subject = isAssigned
            ? `You've been assigned to "${taskTitle}"`
            : `You've been removed from "${taskTitle}"`

          const html = taskAssignmentEmailHtml({
            assignerName,
            taskTitle,
            taskDescription,
            priority,
            dueDate,
            notificationType,
          })

          console.log("[BG] About to send task notification:", { to: recipientEmail, subject, notificationType })

          const data = await sendMail({ to: recipientEmail, subject, html })

          console.log("[BG] Task notification sent successfully:", data)
          sendResponse({ ok: true, emailId: data?.id ?? null })
        } catch (e: any) {
          console.error("[BG] SEND_TASK_NOTIFICATION failed:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || "Failed to send task notification" })
        }
      })()
      return true

    case "SEND_TASK_COMPLETION_NOTIFICATION":
      console.log("[BG] SEND_TASK_COMPLETION_NOTIFICATION message received:", msg.payload)

      ;(async () => {
        try {
          const { recipientEmail, completerName, taskTitle, taskDescription, priority, recipientType } = msg.payload

          const subject = `Task completed: "${taskTitle}"`

          const html = taskCompletionEmailHtml({
            completerName,
            taskTitle,
            taskDescription,
            priority,
            recipientType,
          })

          console.log("[BG] About to send completion notification:", { to: recipientEmail, subject, recipientType })

          const data = await sendMail({ to: recipientEmail, subject, html })

          console.log("[BG] Completion notification sent successfully:", data)
          sendResponse({ ok: true, emailId: data?.id ?? null })
        } catch (e: any) {
          console.error("[BG] SEND_TASK_COMPLETION_NOTIFICATION failed:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || "Failed to send completion notification" })
        }
      })()
      return true

    case "SEND_TASK_UPDATE_NOTIFICATION":
      console.log("[BG] SEND_TASK_UPDATE_NOTIFICATION message received:", msg.payload)

      ;(async () => {
        try {
          const { recipientEmail, updaterName, taskTitle, changes } = msg.payload

          const subject = `Task updated: "${taskTitle}"`

          const html = taskUpdateEmailHtml({
            updaterName,
            taskTitle,
            changes,
          })

          console.log("[BG] About to send update notification:", { to: recipientEmail, subject, changesCount: changes.length })

          const data = await sendMail({ to: recipientEmail, subject, html })

          console.log("[BG] Update notification sent successfully:", data)
          sendResponse({ ok: true, emailId: data?.id ?? null })
        } catch (e: any) {
          console.error("[BG] SEND_TASK_UPDATE_NOTIFICATION failed:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || "Failed to send update notification" })
        }
      })()
      return true

    case "SEND_SLACK_NOTIFICATION":
      console.log("[BG] SEND_SLACK_NOTIFICATION message received:", msg.payload)

      ;(async () => {
        try {
          const { type, data } = msg.payload

          // Get webhook URL from environment
          const webhookUrl = type === "support"
            ? process.env.PLASMO_PUBLIC_SLACK_SUPPORT_URL
            : process.env.PLASMO_PUBLIC_SLACK_FEEDBACK_URL

          if (!webhookUrl) {
            console.error("[BG] Slack webhook URL not configured for type:", type)
            sendResponse({ ok: false, error: "Slack webhook not configured" })
            return
          }

          // Format Slack message
          const slackMessage = formatSlackMessage(type, data)

          console.log("[BG] Sending to Slack:", { type, webhookUrl: webhookUrl.substring(0, 30) + "..." })

          const response = await fetch(webhookUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(slackMessage),
          })

          if (!response.ok) {
            const text = await response.text().catch(() => "")
            console.error("[BG] Slack webhook failed:", { status: response.status, text })
            throw new Error(`Slack webhook failed: ${response.status}`)
          }

          console.log("[BG] Slack notification sent successfully")
          sendResponse({ ok: true })
        } catch (e: any) {
          console.error("[BG] SEND_SLACK_NOTIFICATION failed:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || "Failed to send Slack notification" })
        }
      })()
      return true

    default:
      return false
  }
})

// Chrome alarms for due date notifications
chrome.alarms.onAlarm.addListener((alarm) => {
  console.log("[BG] Alarm fired:", alarm.name)

  if (alarm.name === "check-due-dates") {
    console.log("[BG] Running due date checks...")

    // Run both checks in parallel
    Promise.all([
      checkDueSoonTasks(),
      checkOverdueTasks()
    ])
      .then(() => {
        console.log("[BG] Due date checks completed")
      })
      .catch((error) => {
        console.error("[BG] Error running due date checks:", error)
      })
  }
})

// Create alarm on extension install/update
chrome.runtime.onInstalled.addListener(() => {
  console.log("[BG] Extension installed/updated, creating due date check alarm")

  // Create alarm to check every hour
  chrome.alarms.create("check-due-dates", {
    delayInMinutes: 1, // First check after 1 minute
    periodInMinutes: 60 // Then every hour
  })

  console.log("[BG] Due date check alarm created")
})

// Also create alarm on startup (in case extension was disabled/enabled)
chrome.runtime.onStartup.addListener(() => {
  console.log("[BG] Extension startup, ensuring due date check alarm exists")

  chrome.alarms.get("check-due-dates", (alarm) => {
    if (!alarm) {
      chrome.alarms.create("check-due-dates", {
        delayInMinutes: 1,
        periodInMinutes: 60
      })
      console.log("[BG] Due date check alarm created on startup")
    } else {
      console.log("[BG] Due date check alarm already exists")
    }
  })
})
