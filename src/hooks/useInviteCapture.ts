// src/hooks/useCaptureInvite.ts
// Mount once in your content entry. Captures #polartask?inviteId=... immediately
// and on future hash changes, then stashes it in storage.

import { useEffect } from "react"
import { readPolarParamsFromLocation } from "~/utils/readPolarUrl"
import { saveInviteContext } from "~/utils/inviteContext"

export function useCaptureInvite() {
  useEffect(() => {
    const capture = () => {
      const ctx = readPolarParamsFromLocation()
      if (ctx.inviteId || ctx.workspaceId || ctx.email || ctx.workspaceName) {
        void saveInviteContext(ctx)
      }
    }

    capture() // on initial load
    window.addEventListener("hashchange", capture)
    return () => window.removeEventListener("hashchange", capture)
  }, [])
}