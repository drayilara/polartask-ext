// src/contents/gmail-content.tsx
import { FEATURE_HASH_ROUTING } from "~/constants/routes"
import { useHashRoute } from "~/hooks/useHashRoute"
import { useGmailMount } from "~/hooks/useGmailMount"
import Canvas from "~/components/Canvas"
import { useLeftNav } from "~/hooks/useLeftNav"
import { useRef, useCallback } from "react"
import cssText from "data-text:~style.css"
import { useDynamicTitle } from "~/hooks/useDynamicTitle"
import { useCaptureInvite } from "~/hooks/useInviteCapture"
import { AppProvider } from "~/context/AppContext"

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
  const render = useCallback(() => <Canvas canvasRef={canvasRef} />, [])
  useGmailMount(active, render)
  return null
}


export default function Main() {
  if (FEATURE_HASH_ROUTING) {
    useLeftNav()
    useDynamicTitle()
    useCaptureInvite()
    return (
      <AppProvider>
        <PolarHashCanvas />
      </AppProvider>
    )
  }
  return null
}