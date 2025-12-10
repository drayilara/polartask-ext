/**
 * Uninstall Tracking Utility
 *
 * Updates the Chrome extension's uninstall URL with current user info.
 * When the extension is uninstalled, Chrome opens this URL, allowing
 * the server to capture user info and send to Slack for follow-up.
 */

/**
 * Updates the uninstall URL with current user info.
 * Called when user logs in or workspace changes.
 */
export function updateUninstallTracking(
  user: { uid: string; email?: string | null; displayName?: string | null } | null,
  workspace: { id: string; name?: string } | null,
  role: string | null
): void {
  try {
    chrome.runtime.sendMessage({
      type: "UPDATE_UNINSTALL_URL",
      payload: {
        uid: user?.uid,
        email: user?.email,
        displayName: user?.displayName,
        workspaceId: workspace?.id,
        workspaceName: workspace?.name,
        role: role
      }
    })
  } catch (error) {
    console.warn("[UninstallTracking] Failed to update uninstall URL:", error)
  }
}

/**
 * Clears the uninstall URL (for logout)
 */
export function clearUninstallTracking(): void {
  try {
    chrome.runtime.sendMessage({
      type: "UPDATE_UNINSTALL_URL",
      payload: {}
    })
  } catch (error) {
    console.warn("[UninstallTracking] Failed to clear uninstall URL:", error)
  }
}
