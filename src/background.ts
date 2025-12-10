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

    case "SEND_COMMENT_NOTIFICATION":
      console.log("[BG] SEND_COMMENT_NOTIFICATION message received:", msg.payload)

      ;(async () => {
        try {
          const response = await fetch(`${API_BASE_URL}/api/emails/send-comment-notification`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg.payload)
          })

          const data = await response.json()

          if (!response.ok) {
            console.error("[BG] API error:", data)
            sendResponse({ ok: false, error: data?.error || 'Failed to send comment notification' })
            return
          }

          console.log("[BG] Comment notification sent successfully:", data)
          sendResponse(data)
        } catch (e: any) {
          console.error("[BG] SEND_COMMENT_NOTIFICATION failed:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || "Failed to send comment notification" })
        }
      })()
      return true

    case "SEND_MENTION_NOTIFICATION":
      console.log("[BG] SEND_MENTION_NOTIFICATION message received:", msg.payload)

      ;(async () => {
        try {
          const response = await fetch(`${API_BASE_URL}/api/emails/send-mention-notification`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg.payload)
          })

          const data = await response.json()

          if (!response.ok) {
            console.error("[BG] API error:", data)
            sendResponse({ ok: false, error: data?.error || 'Failed to send mention notification' })
            return
          }

          console.log("[BG] Mention notification sent successfully:", data)
          sendResponse(data)
        } catch (e: any) {
          console.error("[BG] SEND_MENTION_NOTIFICATION failed:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || "Failed to send mention notification" })
        }
      })()
      return true

    case "SEND_DESCRIPTION_MENTION_NOTIFICATION":
      console.log("[BG] SEND_DESCRIPTION_MENTION_NOTIFICATION message received:", msg.payload)

      ;(async () => {
        try {
          const response = await fetch(`${API_BASE_URL}/api/emails/send-description-mention-notification`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg.payload)
          })

          const data = await response.json()

          if (!response.ok) {
            console.error("[BG] API error:", data)
            sendResponse({ ok: false, error: data?.error || 'Failed to send description mention notification' })
            return
          }

          console.log("[BG] Description mention notification sent successfully:", data)
          sendResponse(data)
        } catch (e: any) {
          console.error("[BG] SEND_DESCRIPTION_MENTION_NOTIFICATION failed:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || "Failed to send description mention notification" })
        }
      })()
      return true

    case "SYNC_SUBSCRIPTION_QUANTITY":
      console.log("[BG] SYNC_SUBSCRIPTION_QUANTITY message received:", msg.payload)

      ;(async () => {
        try {
          const response = await fetch(`${API_BASE_URL}/api/billing/sync-subscription-quantity`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg.payload)
          })

          const data = await response.json()

          if (!response.ok) {
            console.error("[BG] API error:", data)
            sendResponse({ ok: false, error: data?.error || 'Failed to sync subscription quantity' })
            return
          }

          console.log("[BG] Subscription quantity synced successfully:", data)
          sendResponse(data)
        } catch (e: any) {
          console.error("[BG] SYNC_SUBSCRIPTION_QUANTITY failed:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || "Failed to sync subscription quantity" })
        }
      })()
      return true

    case "CHECK_TRIAL":
      ;(async () => {
        try {
          const response = await fetch(
            `${API_BASE_URL}/api/workspace/check-trial?workspaceId=${msg.payload.workspaceId}`
          )
          const data = await response.json()
          sendResponse({ ok: response.ok, ...data })
        } catch (e: any) {
          sendResponse({ ok: false, error: e?.message })
        }
      })()
      return true

    case "UPDATE_UNINSTALL_URL":
      ;(async () => {
        try {
          const { uid, email, displayName, workspaceId, workspaceName, role } = msg.payload
          const params = new URLSearchParams()
          if (uid) params.set('uid', uid)
          if (email) params.set('email', email)
          if (displayName) params.set('name', displayName)
          if (workspaceId) params.set('wsId', workspaceId)
          if (workspaceName) params.set('wsName', workspaceName)
          if (role) params.set('role', role)

          // Uses API_BASE_URL which is environment-aware (localhost:3000 or polartask.cc)
          const uninstallUrl = `${API_BASE_URL}/uninstall?${params.toString()}`
          await chrome.runtime.setUninstallURL(uninstallUrl)
          console.log("[BG] Uninstall URL updated:", uninstallUrl)
          sendResponse({ ok: true })
        } catch (e: any) {
          console.error("[BG] UPDATE_UNINSTALL_URL failed:", e?.message)
          sendResponse({ ok: false, error: e?.message })
        }
      })()
      return true

    case "REPORT_SETUP_FAILURE":
      console.log("[BG] REPORT_SETUP_FAILURE message received:", msg.payload)

      ;(async () => {
        try {
          const response = await fetch(`${API_BASE_URL}/api/setup-failure`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...msg.payload,
              timestamp: msg.payload.timestamp || new Date().toISOString()
            })
          })

          const data = await response.json()

          if (!response.ok) {
            console.error("[BG] API error:", data)
            sendResponse({ ok: false, error: data?.error || 'Failed to report setup failure' })
            return
          }

          console.log("[BG] Setup failure reported successfully")
          sendResponse({ ok: true })
        } catch (e: any) {
          console.error("[BG] REPORT_SETUP_FAILURE failed:", e?.message || e)
          sendResponse({ ok: false, error: e?.message || "Failed to report setup failure" })
        }
      })()
      return true

    default:
      return false
  }
})

// Handle extension install
chrome.runtime.onInstalled.addListener((details) => {
  // On first install, open Gmail with PolarTask
  if (details.reason === "install") {
    console.log("[BG] First-time install detected, opening PolarTask in Gmail")

    // Note: We don't set firstTimeInstallSeen flag here. The modal sets it to true
    // when the user dismisses it, ensuring it only shows once per installation.

    // Open Gmail with query param (Gmail strips hash during init, so we use query param
    // and let content script navigate to #polartask after Gmail loads)
    chrome.tabs.create({
      url: "https://mail.google.com/mail/u/0/?polartask_install=true"
    })
  }
})
