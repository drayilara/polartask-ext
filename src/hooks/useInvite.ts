// src/hooks/useInvite.ts
import { useCallback, useState } from "react"
import { createInviteInDb } from "~/utils/db"
import { track } from "~/utils/analytics"

type InviteItem = {
  email: string
  role: "member" | "admin"
}

type PerInviteResult = {
  email: string
  ok: boolean
  inviteId?: string
  inviteUrl?: string
  emailId?: string | null
  error?: string
  role?: "member" | "admin"
}

export type InviteResult = {
  ok: boolean
  sent: number
  results: PerInviteResult[]
  workspaceId?: string
  failed: number
  error?: string
  inviteType?: "workspace" | "board"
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
      inviteItems,
      // New fields for board invites
      inviteType = "workspace",
      projectIds,
      projectNames,
    }: {
      workspaceId: string
      workspaceName?: string | null
      inviterName?: string | null
      inviterEmail?: string | null
      inviterUserId: string
      activeProjectId?: string | null
      inviteItems: InviteItem[]
      // New fields
      inviteType?: "workspace" | "board"
      projectIds?: string[]
      projectNames?: string[]
    }): Promise<InviteResult> => {
      console.log("[useInvite] ⚡ sendInvites START", {
        workspaceId,
        workspaceName,
        inviterName,
        inviterEmail,
        itemCount: inviteItems.length,
        inviteType,
        projectIds,
      })

      setLoading(true)
      setError(null)
      setResult(null)

      try {
        const results: PerInviteResult[] = []
        const invitesToSend: any[] = []

        // Step 1: Create all invite docs in Firestore
        console.log(`[useInvite] Creating ${inviteItems.length} invite docs in Firestore...`)
        for (let i = 0; i < inviteItems.length; i++) {
          const { email, role } = inviteItems[i]
          console.log(`[useInvite] 📧 Processing invite ${i + 1}/${inviteItems.length} for: ${email} (${role})`)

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
              // New fields for board invites
              inviteType,
              projectIds: inviteType === "board" ? projectIds : undefined,
              projectNames: inviteType === "board" ? projectNames : undefined,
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
              // Include board invite fields for email
              inviteType,
              projectIds: inviteType === "board" ? projectIds : undefined,
              projectNames: inviteType === "board" ? projectNames : undefined,
            })
          } catch (e: any) {
            console.error("[useInvite] ✖ Error creating invite:", {
              email,
              error: e?.message || e,
            })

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
              role,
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
              invitesToSend.forEach((invite, idx) => {
                const emailId = resp.data?.[idx]?.id ?? null
                const error = resp.errors?.find((e: any) => e.index === idx)

                // New web claiming URL format
                const inviteUrl = `https://polartask.cc/invite?inviteId=${invite.inviteId}`

                if (error) {
                  results.push({
                    email: invite.email,
                    ok: false,
                    inviteId: invite.inviteId,
                    inviteUrl,
                    role: invite.role,
                    error: error.message || "Failed to send invite email.",
                  })
                  console.warn(`[useInvite] ❌ Invite failed for ${invite.email}`, error.message)
                } else {
                  results.push({
                    email: invite.email,
                    ok: true,
                    inviteId: invite.inviteId,
                    emailId,
                    inviteUrl,
                    role: invite.role,
                  })
                  console.log(`[useInvite] ✅ Invite success for ${invite.email}`)
                }
              })
            } else {
              // All failed
              invitesToSend.forEach((invite) => {
                const inviteUrl = `https://polartask.cc/invite?inviteId=${invite.inviteId}`
                results.push({
                  email: invite.email,
                  ok: false,
                  inviteId: invite.inviteId,
                  inviteUrl,
                  role: invite.role,
                  error: resp?.error || "Failed to send batch.",
                })
              })
            }
          } catch (e: any) {
            console.error("[useInvite] ✖ Batch send failed:", e?.message || e)
            invitesToSend.forEach((invite) => {
              const inviteUrl = `https://polartask.cc/invite?inviteId=${invite.inviteId}`
              results.push({
                email: invite.email,
                ok: false,
                inviteId: invite.inviteId,
                inviteUrl,
                role: invite.role,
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
          results,
          workspaceId,
          failed,
          inviteType,
          error: failed > 0 ? "Some invites failed." : undefined,
        }

        console.log("[useInvite] 📝 Summary:", summary)

        // Track invite sent analytics - count by role
        if (inviteItems.length > 0) {
          const memberCount = inviteItems.filter(i => i.role === 'member').length
          const adminCount = inviteItems.filter(i => i.role === 'admin').length

          // Track members
          if (memberCount > 0) {
            track.inviteSent(
              memberCount,
              'member',
              workspaceId,
              results.filter(r => r.ok && r.role === 'member').length,
              results.filter(r => !r.ok && r.role === 'member').length
            )
          }

          // Track admins
          if (adminCount > 0) {
            track.inviteSent(
              adminCount,
              'admin',
              workspaceId,
              results.filter(r => r.ok && r.role === 'admin').length,
              results.filter(r => !r.ok && r.role === 'admin').length
            )
          }
        }

        setResult(summary)
        setError(summary.error ?? null)
        return summary
      } catch (e: any) {
        console.error("[useInvite] 💥 Fatal error in sendInvites:", e)
        const fail: InviteResult = {
          ok: false,
          sent: 0,
          results: [],
          workspaceId,
          failed: 0,
          inviteType,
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
