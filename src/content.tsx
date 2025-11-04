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
import EmailCaptureModal from "~/components/EmailCaptureModal"
import type { EmailData } from "~/utils/gmailParser"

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
  const { isAuthenticated } = useAuth()

  const handleCaptureEmail = useCallback((emailData: EmailData) => {
    setCapturedEmail(emailData)
    setCaptureModalOpen(true)
  }, [])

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
        <PolarHashCanvas />
        <EmailCaptureModal
          email={capturedEmail}
          open={captureModalOpen}
          onClose={handleCloseModal}
        />
      </AppProvider>
    )
  }
  return null
}