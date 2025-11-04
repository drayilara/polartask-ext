// src/hooks/useInvite.ts
// @ts-nocheck
import { useCallback, useState } from "react"
import { createInviteInDb } from "~/utils/db"
import { track } from "~/utils/analytics"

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
      inviterUserId,
      activeProjectId = null,
      role,
      items,
    }: {
      workspaceId: string
      workspaceName?: string | null
      inviterName?: string | null
      inviterEmail?: string | null
      inviterUserId: string
      activeProjectId?: string | null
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
        const invitesToSend: any[] = []

        // Step 1: Create all invite docs in Firestore
        console.log(`[useInvite] Creating ${items.length} invite docs in Firestore...`)
        for (let i = 0; i < items.length; i++) {
          const email = items[i]
          console.log(`[useInvite] 📧 Processing invite ${i + 1}/${items.length} for: ${email}`)

          try {
            const inviteId = await createInviteInDb({
              workspaceId,
              workspaceName,
              inviterName,
              inviterEmail,
              inviterUserId,
              activeProjectId,
              email,
              role,
            })
            console.log(`[useInvite] ✔ Invite created: ${inviteId}`)

            // Queue for batch sending
            invitesToSend.push({
              email,
              inviteId,
              workspaceId,
              workspaceName,
              inviterName,
              inviterEmail,
              activeProjectId,
              role,
            })
          } catch (e: any) {
            console.error("[useInvite] ✖ Error creating invite:", {
              email,
              error: e?.message || e,
            })

            // Extract user-friendly error message from validation errors
            let errorMessage = e?.message || "Failed to create invite."

            // Parse structured error messages
            if (errorMessage.includes("PERMISSION_DENIED:")) {
              errorMessage = errorMessage.split("PERMISSION_DENIED:")[1].trim()
            } else if (errorMessage.includes("SELF_INVITE:")) {
              errorMessage = errorMessage.split("SELF_INVITE:")[1].trim()
            } else if (errorMessage.includes("ALREADY_MEMBER:")) {
              errorMessage = errorMessage.split("ALREADY_MEMBER:")[1].trim()
            } else if (errorMessage.includes("DUPLICATE_INVITE:")) {
              errorMessage = errorMessage.split("DUPLICATE_INVITE:")[1].trim()
            } else if (errorMessage.includes("INVITER_NOT_MEMBER:")) {
              errorMessage = errorMessage.split("INVITER_NOT_MEMBER:")[1].trim()
            }

            results.push({
              email,
              ok: false,
              error: errorMessage,
            })
          }
        }

        // Step 2: Send all emails in a single batch request
        if (invitesToSend.length > 0) {
          console.log(`[useInvite] → Sending batch of ${invitesToSend.length} emails to background`)

          try {
            const resp = await chrome.runtime.sendMessage({
              type: "SEND_BATCH_EMAIL",
              payload: {
                invites: invitesToSend,
              },
            })

            console.log("[useInvite] ← Batch response:", resp)

            if (resp?.ok) {
              // Match results to invites
              invitesToSend.forEach((invite, idx) => {
                const emailId = resp.data?.[idx]?.id ?? null
                const error = resp.errors?.find((e: any) => e.index === idx)

                if (error) {
                  results.push({
                    email: invite.email,
                    ok: false,
                    inviteId: invite.inviteId,
                    inviteUrl: `https://mail.google.com/mail/u/#polartask?inviteId=${invite.inviteId}&workspaceId=${workspaceId}&projectId=${invite.activeProjectId || ''}`,
                    error: error.message || "Failed to send invite email.",
                  })
                  console.warn(`[useInvite] ❌ Invite failed for ${invite.email}`, error.message)
                } else {
                  results.push({
                    email: invite.email,
                    ok: true,
                    inviteId: invite.inviteId,
                    emailId,
                    inviteUrl: `https://mail.google.com/mail/u/#polartask?inviteId=${invite.inviteId}&workspaceId=${workspaceId}&projectId=${invite.activeProjectId || ''}`,
                  })
                  console.log(`[useInvite] ✅ Invite success for ${invite.email}`)
                }
              })
            } else {
              // All failed
              invitesToSend.forEach((invite) => {
                results.push({
                  email: invite.email,
                  ok: false,
                  inviteId: invite.inviteId,
                  inviteUrl: `https://mail.google.com/mail/u/#polartask?inviteId=${invite.inviteId}&workspaceId=${workspaceId}&projectId=${invite.activeProjectId || ''}`,
                  error: resp?.error || "Failed to send batch.",
                })
              })
            }
          } catch (e: any) {
            console.error("[useInvite] ✖ Batch send failed:", e?.message || e)
            // Mark all as failed
            invitesToSend.forEach((invite) => {
              results.push({
                email: invite.email,
                ok: false,
                inviteId: invite.inviteId,
                inviteUrl: `https://mail.google.com/mail/u/#polartask?inviteId=${invite.inviteId}&workspaceId=${workspaceId}&projectId=${invite.activeProjectId || ''}`,
                error: e?.message || "Failed to send batch.",
              })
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

        // Track invite sent analytics
        if (items.length > 0) {
          track.inviteSent(
            items.length,
            role as 'member' | 'admin',
            workspaceId,
            sent,
            failed
          )
        }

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