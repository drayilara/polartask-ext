// src/hooks/useCaptureInvite.ts
// Mount once in your content entry. Captures #polartask?inviteId=... immediately
// and on future hash changes, then stashes it in storage.

import { useEffect } from "react"
import { readPolarParamsFromLocation } from "~/utils/readPolarUrl"
import { saveInviteContext, getInviteContext } from "~/utils/inviteContext"

export function useCaptureInvite() {
  useEffect(() => {
    const capture = async () => {
      console.log("[PolarTask] useCaptureInvite: Checking URL for invite params...", window.location.hash)
      const ctx = readPolarParamsFromLocation()
      console.log("[PolarTask] useCaptureInvite: Parsed context:", ctx)

      if (ctx.inviteId || ctx.workspaceId || ctx.email || ctx.workspaceName) {
        // Check if we already have context (idempotency check)
        const existing = await getInviteContext()

        // Only save if:
        // 1. No existing context, OR
        // 2. New inviteId is different (user clicked a different invite link)
        if (!existing || existing.inviteId !== ctx.inviteId) {
          console.log("[PolarTask] useCaptureInvite: Saving NEW invite context:", ctx)
          await saveInviteContext(ctx)
        } else {
          console.log("[PolarTask] useCaptureInvite: Context already captured, skipping to avoid overwrite")
        }
      } else {
        console.log("[PolarTask] useCaptureInvite: No invite params found in URL")
      }
    }

    console.log("[PolarTask] useCaptureInvite: Hook mounted, capturing initial URL")
    void capture() // on initial load
    window.addEventListener("hashchange", capture)
    return () => window.removeEventListener("hashchange", capture)
  }, [])
}