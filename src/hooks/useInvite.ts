// src/hooks/useInvite.ts
// @ts-nocheck
import { useCallback, useState } from "react"
import { createInviteInDb } from "~/utils/db"

type PerInviteResult = {
  email: string
  ok: boolean
  inviteId?: string
  inviteUrl?: string
  emailId?: string | null
  error?: string
}

export type InviteResult = {
  ok: boolean
  sent: number
  role: string
  results: PerInviteResult[]
  workspaceId?: string
  failed: number
  error?: string // only used for a global "something failed" message
}

export function useInvite() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<InviteResult | null>(null)

  const sendInvites = useCallback(
    async ({
      workspaceId,
      workspaceName = null,
      inviterName = null,
      inviterEmail = null,
      role,
      items,
    }: {
      workspaceId: string
      workspaceName?: string | null
      inviterName?: string | null
      inviterEmail?: string | null
      role: "member" | "admin" | string
      items: string[]
    }): Promise<InviteResult> => {
      console.log("[useInvite] ⚡ sendInvites START", {
        workspaceId,
        workspaceName,
        inviterName,
        inviterEmail,
        role,
        itemCount: items.length,
      })

      setLoading(true)
      setError(null)
      setResult(null)

      try {
        const results: PerInviteResult[] = []

        for (const email of items) {
          console.log(`[useInvite] 📧 Processing invite for: ${email}`)
          try {
            // 1) Create invite in DB
            console.log("[useInvite] → Creating invite doc in Firestore…")
            const inviteId = await createInviteInDb({
              workspaceId,
              workspaceName,
              inviterName,
              inviterEmail,
              email,
              role,
            })
            console.log("[useInvite] ✔ Invite created:", inviteId)

            // 2) Ask background to send email
            console.log("[useInvite] → Sending SEND_EMAIL message to background", {
              inviteId,
              email,
            })
            
            const resp = await chrome.runtime.sendMessage({
              type: "SEND_EMAIL",
              payload: {
                inviteId,
                workspaceId,
                workspaceName,
                inviterName,
                inviterEmail,
                role,
                email,
              },
            })

            console.log("[useInvite] ← Background response:", resp)

            if (resp?.ok) {
              results.push({
                email,
                ok: true,
                inviteId,
                emailId: resp?.emailId ?? null,
                inviteUrl: `https://mail.google.com/mail/u/0/#polartask?inviteId=${inviteId}&workspaceId=${workspaceId}`,
              })
              console.log(`[useInvite] ✅ Invite success for ${email}`)
            } else {
              results.push({
                email,
                ok: false,
                inviteId,
                inviteUrl: `https://mail.google.com/mail/u/0/#polartask?inviteId=${inviteId}&workspaceId=${workspaceId}`,
                error: resp?.error || "Failed to send invite email.",
              })
              console.warn(`[useInvite] ❌ Invite failed for ${email}`, resp?.error)
            }
          } catch (e: any) {
            console.error("[useInvite] ✖ Error during invite processing:", {
              email,
              error: e?.message || e,
            })
            results.push({
              email,
              ok: false,
              error: e?.message || "Failed to create invite.",
            })
          }
        }

        const sent = results.filter(r => r.ok).length
        const failed = results.filter(r => !r.ok).length

        const summary: InviteResult = {
          ok: sent > 0 && failed === 0,
          sent,
          role,
          results,
          workspaceId,
          failed,
          error: failed > 0 ? "Some invites failed." : undefined,
        }

        console.log("[useInvite] 📝 Summary:", summary)

        setResult(summary)
        setError(summary.error ?? null)
        return summary
      } catch (e: any) {
        console.error("[useInvite] 💥 Fatal error in sendInvites:", e)
        const fail: InviteResult = {
          ok: false,
          sent: 0,
          role,
          results: [],
          workspaceId,
          failed: 0,
          error: e?.message || "Unexpected error.",
        }
        setResult(fail)
        setError(fail.error!)
        return fail
      } finally {
        setLoading(false)
        console.log("[useInvite] ⏹ Finished. Loading=false")
      }
    },
    []
  )

  return { sendInvites, loading, error, result }
}