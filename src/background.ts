import { checkDueSoonTasks, checkOverdueTasks } from "~/utils/dueDateChecker"

const API_BASE_URL = process.env.PLASMO_PUBLIC_API_BASE_URL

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
          const response = await fetch(`${API_BASE_URL}/api/emails/send-invite`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg.payload)
          })

          const data = await response.json()

          if (!response.ok) {
            console.error("[BG] API error:", data)
            sendResponse({ ok: false, error: data?.error || 'Failed to send email' })
            return
          }

          console.log("[BG] Email sent successfully:", data)
          sendResponse(data)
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
          const response = await fetch(`${API_BASE_URL}/api/emails/send-batch-invite`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg.payload)
          })

          const data = await response.json()

          if (!response.ok) {
            console.error("[BG] API error:", data)
            sendResponse({ ok: false, error: data?.error || 'Failed to send batch email' })
            return
          }

          console.log("[BG] Batch email sent successfully:", data)
          sendResponse(data)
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
          const response = await fetch(`${API_BASE_URL}/api/emails/send-task-notification`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg.payload)
          })

          const data = await response.json()

          if (!response.ok) {
            console.error("[BG] API error:", data)
            sendResponse({ ok: false, error: data?.error || 'Failed to send task notification' })
            return
          }

          console.log("[BG] Task notification sent successfully:", data)
          sendResponse(data)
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
          const response = await fetch(`${API_BASE_URL}/api/emails/send-task-completion`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg.payload)
          })

          const data = await response.json()

          if (!response.ok) {
            console.error("[BG] API error:", data)
            sendResponse({ ok: false, error: data?.error || 'Failed to send completion notification' })
            return
          }

          console.log("[BG] Completion notification sent successfully:", data)
          sendResponse(data)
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
          const response = await fetch(`${API_BASE_URL}/api/emails/send-task-update`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg.payload)
          })

          const data = await response.json()

          if (!response.ok) {
            console.error("[BG] API error:", data)
            sendResponse({ ok: false, error: data?.error || 'Failed to send update notification' })
            return
          }

          console.log("[BG] Update notification sent successfully:", data)
          sendResponse(data)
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
          const response = await fetch(`${API_BASE_URL}/api/slack/send-notification`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg.payload)
          })

          const data = await response.json()

          if (!response.ok) {
            console.error("[BG] API error:", data)
            sendResponse({ ok: false, error: data?.error || 'Failed to send Slack notification' })
            return
          }

          console.log("[BG] Slack notification sent successfully:", data)
          sendResponse(data)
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
chrome.runtime.onInstalled.addListener((details) => {
  console.log("[BG] Extension installed/updated, creating due date check alarm")

  // Create alarm to check every hour
  chrome.alarms.create("check-due-dates", {
    delayInMinutes: 1, // First check after 1 minute
    periodInMinutes: 60 // Then every hour
  })

  console.log("[BG] Due date check alarm created")

  // On first install, open Gmail with PolarTask and set flag
  if (details.reason === "install") {
    console.log("[BG] First-time install detected, opening PolarTask in Gmail")

    // Set flag for first-time user modal
    chrome.storage.local.set({ firstTimeInstall: true })

    // Open Gmail with query param (Gmail strips hash during init, so we use query param
    // and let content script navigate to #polartask after Gmail loads)
    chrome.tabs.create({
      url: "https://mail.google.com/mail/u/0/?polartask_install=true"
    })
  }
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
