// src/contents/gmail-content.tsx
import { FEATURE_HASH_ROUTING } from "~/constants/routes"
import { useHashRoute } from "~/hooks/useHashRoute"
import { useGmailMount } from "~/hooks/useGmailMount"
import Canvas from "~/components/Canvas"
import { useLeftNav } from "~/hooks/useLeftNav"
import { useRef, useCallback, useState } from "react"
import cssText from "data-text:~style.css"
import { useDynamicTitle } from "~/hooks/useDynamicTitle"
import { useCaptureInvite } from "~/hooks/useInviteCapture"
import { useGmailCapture } from "~/hooks/useGmailCapture"
import { useAuth } from "~/hooks/useAuth"
import { useFirstTimeInstallRedirect } from "~/hooks/useFirstTimeInstallRedirect"
import { useInviteRedirect } from "~/hooks/useInviteRedirect"
import { AppProvider } from "~/context/AppContext"
import { ToastProvider } from "~/context/ToastContext"
import ToastContainer from "~/components/Toast"
import { ErrorBoundary } from "~/components/ErrorBoundary"
import EmailCaptureDrawer from "~/components/EmailCaptureDrawer"
import FreeReadOnlyModal from "~/components/FreeReadOnlyModal"
import type { EmailData } from "~/utils/gmailParser"
import { useUser } from "~/hooks/useUser"
import { useWorkspace } from "~/hooks/useWorkspace"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useCurrentUserRole } from "~/hooks/useCurrentUserRole"
import { isReadOnlyMode } from "~/utils/planLimits"

export const getStyle = () => {
  const style = document.createElement("style")
  style.textContent = cssText
  return style
}

export const config = {
  matches: ["https://mail.google.com/*"],
  run_at: "document_idle" as const,
  all_frames: false
}

function PolarHashCanvas() {
  const active = useHashRoute()
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const render = useCallback(() => {
    return (
      <ToastProvider>
        <ErrorBoundary>
          <Canvas canvasRef={canvasRef} />
        </ErrorBoundary>
        <ToastContainer />
      </ToastProvider>
    )
  }, [])
  useGmailMount(active, render)
  return null
}


export default function Main() {
  const [captureModalOpen, setCaptureModalOpen] = useState(false)
  const [capturedEmail, setCapturedEmail] = useState<EmailData | null>(null)
  const [showReadOnlyModal, setShowReadOnlyModal] = useState(false)
  const { isAuthenticated } = useAuth()
  const { userDoc } = useUser()
  const { workspace } = useWorkspace(userDoc?.activeWorkspaceId)
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { role } = useCurrentUserRole(userDoc?.activeWorkspaceId, userDoc?.uid)

  // Check if user is in read-only mode
  const inReadOnlyMode = workspace && isReadOnlyMode(workspace, members.length)

  const handleCaptureEmail = useCallback((emailData: EmailData) => {
    // Check if in read-only mode before opening drawer
    if (inReadOnlyMode) {
      setShowReadOnlyModal(true)
      return
    }
    setCapturedEmail(emailData)
    setCaptureModalOpen(true)
  }, [inReadOnlyMode])

  const handleCloseModal = useCallback(() => {
    setCaptureModalOpen(false)
    setCapturedEmail(null)
  }, [])

  // Call all hooks unconditionally (React Rules of Hooks)
  useLeftNav()
  useDynamicTitle()
  useCaptureInvite()
  useGmailCapture(handleCaptureEmail, isAuthenticated)
  useFirstTimeInstallRedirect()
  useInviteRedirect()

  if (FEATURE_HASH_ROUTING) {
    return (
      <AppProvider>
        <ToastProvider>
          <PolarHashCanvas />
          <EmailCaptureDrawer
            email={capturedEmail}
            open={captureModalOpen}
            onClose={handleCloseModal}
          />
          <FreeReadOnlyModal
            open={showReadOnlyModal}
            onClose={() => setShowReadOnlyModal(false)}
            workspace={workspace}
            userId={userDoc?.uid}
            memberCount={members.length}
            userEmail={userDoc?.email}
            userRole={role}
          />
          <ToastContainer />
        </ToastProvider>
      </AppProvider>
    )
  }
  return null
}