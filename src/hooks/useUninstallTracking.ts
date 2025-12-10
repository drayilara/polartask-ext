import { useEffect } from "react"
import { updateUninstallTracking, clearUninstallTracking } from "~/utils/uninstallTracking"
import type { UserDoc } from "./useUser"
import type { WorkspaceDoc } from "./useWorkspace"
import type { UserRole } from "./useCurrentUserRole"

/**
 * Hook to track user info for uninstall notifications.
 *
 * Updates the Chrome uninstall URL whenever user, workspace, or role changes.
 * When the extension is uninstalled, Chrome opens this URL with user info,
 * allowing the server to send a Slack notification for follow-up.
 */
export function useUninstallTracking(
  userDoc: UserDoc | null,
  workspace: WorkspaceDoc | null,
  role: UserRole
): void {
  useEffect(() => {
    if (userDoc && workspace) {
      updateUninstallTracking(
        { uid: userDoc.uid, email: userDoc.email, displayName: userDoc.displayName },
        { id: workspace.id, name: workspace.name },
        role
      )
    } else if (!userDoc) {
      // User logged out - clear the URL
      clearUninstallTracking()
    }
  }, [userDoc?.uid, userDoc?.email, userDoc?.displayName, workspace?.id, workspace?.name, role])
}
