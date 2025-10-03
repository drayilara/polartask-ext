import { inviteEmailHtml } from "~/utils/inviteEmailHtml"
import { sendMail } from "~/utils/sendMail"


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
          const url = `https://mail.google.com/mail/u/0/#polartask?inviteId=${inviteId}&workspaceId=${workspaceId}`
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

    default:
      return false
  }
})
