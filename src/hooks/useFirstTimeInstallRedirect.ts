// useFirstTimeInstallRedirect.ts
import { useEffect } from "react"

/**
 * Detects first-time install query parameter and navigates to #polartask
 * after Gmail has finished loading.
 *
 * Gmail strips hash during initialization, so we use query param
 * and programmatically set hash after Gmail is ready.
 */
export function useFirstTimeInstallRedirect() {
  useEffect(() => {
    // Check if URL has polartask_install query parameter
    const urlParams = new URLSearchParams(window.location.search)
    const isFirstInstall = urlParams.get("polartask_install") === "true"

    if (!isFirstInstall) return

    console.log("[PolarTask] First-time install detected, waiting for Gmail to load...")

    // Wait for Gmail to finish loading by checking for the container
    const checkGmailReady = setInterval(() => {
      const gmailContainer = document.querySelector(".nH.bkK")

      if (gmailContainer) {
        console.log("[PolarTask] Gmail loaded, navigating to #polartask")
        clearInterval(checkGmailReady)

        // Navigate to #polartask
        window.location.hash = "polartask"

        // Clean up the query parameter from URL
        const newUrl = new URL(window.location.href)
        newUrl.searchParams.delete("polartask_install")
        window.history.replaceState({}, "", newUrl.toString())

        console.log("[PolarTask] Navigation complete, query param cleaned up")
      }
    }, 100) // Check every 100ms

    // Safety timeout: stop checking after 10 seconds
    const timeout = setTimeout(() => {
      clearInterval(checkGmailReady)
      console.warn("[PolarTask] Gmail container not found after 10s, giving up")
    }, 10000)

    // Cleanup on unmount
    return () => {
      clearInterval(checkGmailReady)
      clearTimeout(timeout)
    }
  }, [])
}
