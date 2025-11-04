// useInviteRedirect.ts
import { useEffect } from "react"
import { getInviteContext, hasRedirectCompleted, setRedirectCompleted } from "~/utils/inviteContext"

/**
 * Restores the #polartask hash with invite parameters after Gmail strips the URL.
 *
 * When users click invite links (e.g., #polartask?inviteId=...&workspaceId=...),
 * Gmail strips the hash back to #inbox during initialization. This hook detects
 * when there's invite context in storage but the user isn't on #polartask,
 * then restores the hash to land them directly on the PolarTask UI.
 *
 * Handles two scenarios:
 * 1. User clicks invite link → lands on #polartask → Gmail strips to #inbox → we redirect back
 * 2. User has stored invite context → lands on #inbox → we redirect to #polartask
 */
export function useInviteRedirect() {
  useEffect(() => {
    console.log("[PolarTask] useInviteRedirect: Hook mounted")

    let checkGmailReady: NodeJS.Timeout | null = null
    let timeout: NodeJS.Timeout | null = null
    let isRedirecting = false

    const attemptRedirect = async (source: string) => {
      const currentHash = window.location.hash.toLowerCase()
      console.log(`[PolarTask] useInviteRedirect: attemptRedirect called from ${source}, current hash:`, window.location.hash)

      // Don't redirect if already on #polartask (to avoid loops)
      if (currentHash.startsWith("#polartask")) {
        console.log("[PolarTask] useInviteRedirect: Already on #polartask, no redirect needed")
        return
      }

      // Don't redirect if we're already in the process of redirecting
      if (isRedirecting) {
        console.log("[PolarTask] useInviteRedirect: Redirect already in progress, skipping")
        return
      }

      // Check if redirect has already been completed (one-time redirect only)
      const redirectCompleted = await hasRedirectCompleted()
      if (redirectCompleted) {
        console.log("[PolarTask] useInviteRedirect: Redirect already completed, allowing user to navigate freely")
        return
      }

      // Check if we have stored invite context
      console.log("[PolarTask] useInviteRedirect: Checking for stored invite context...")
      const inviteContext = await getInviteContext()

      // No invite context means this isn't an invite flow
      if (!inviteContext || (!inviteContext.inviteId && !inviteContext.workspaceId)) {
        console.log("[PolarTask] useInviteRedirect: No invite context found, not an invite flow")
        return
      }

      console.log("[PolarTask] useInviteRedirect: Invite context found, will redirect to #polartask", inviteContext)
      isRedirecting = true

      // Wait for Gmail to finish loading by checking for the container
      let checkCount = 0
      checkGmailReady = setInterval(() => {
        checkCount++
        const gmailContainer = document.querySelector(".nH.bkK")
        console.log(`[PolarTask] useInviteRedirect: Check #${checkCount} - Gmail container ${gmailContainer ? "FOUND" : "not found"}`)

        if (gmailContainer) {
          console.log("[PolarTask] useInviteRedirect: Gmail loaded, restoring #polartask with invite params")
          if (checkGmailReady) clearInterval(checkGmailReady)
          if (timeout) clearTimeout(timeout)

          // Build query string from stored invite context
          const params = new URLSearchParams()
          if (inviteContext.inviteId) params.set("inviteId", inviteContext.inviteId)
          if (inviteContext.workspaceId) params.set("workspaceId", inviteContext.workspaceId)
          if (inviteContext.email) params.set("email", inviteContext.email)
          if (inviteContext.workspaceName) params.set("workspaceName", inviteContext.workspaceName)

          const newHash = `polartask?${params.toString()}`
          console.log("[PolarTask] useInviteRedirect: Setting window.location.hash to:", newHash)

          // Restore the #polartask hash with invite parameters
          window.location.hash = newHash

          // Mark redirect as completed so it only happens once
          void setRedirectCompleted()

          console.log("[PolarTask] useInviteRedirect: Hash set successfully, redirect marked as completed")
          isRedirecting = false
        }
      }, 100) // Check every 100ms

      // Safety timeout: stop checking after 15 seconds
      timeout = setTimeout(() => {
        if (checkGmailReady) clearInterval(checkGmailReady)
        console.warn("[PolarTask] useInviteRedirect: Gmail container not found after 15s, giving up on invite redirect")
        isRedirecting = false
      }, 15000)
    }

    // Listen for hash changes (Gmail strips the hash after initial load)
    const handleHashChange = () => {
      console.log("[PolarTask] useInviteRedirect: hashchange event detected, new hash:", window.location.hash)
      void attemptRedirect("hashchange")
    }

    // Try redirect on initial mount (with small delay to let Gmail initialize)
    const initialTimeout = setTimeout(() => {
      void attemptRedirect("initial-mount")
    }, 500)

    // Listen for hashchange events
    window.addEventListener("hashchange", handleHashChange)

    // Cleanup on unmount
    return () => {
      console.log("[PolarTask] useInviteRedirect: Cleaning up listeners, intervals, and timeouts")
      window.removeEventListener("hashchange", handleHashChange)
      clearTimeout(initialTimeout)
      if (checkGmailReady) clearInterval(checkGmailReady)
      if (timeout) clearTimeout(timeout)
    }
  }, [])
}
