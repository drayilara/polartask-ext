import { useEffect, useRef, ReactNode } from "react"
import { createPortal } from "react-dom"
import { usePortal } from "~/context/PortalContext"

type PortalProps = {
  children: ReactNode
}

/**
 * Portal component renders children into the portal root container,
 * bypassing any CSS stacking context issues.
 */
export default function Portal({ children }: PortalProps) {
  const { portalRoot } = usePortal()
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (portalRoot && !containerRef.current) {
      const div = document.createElement("div")
      div.style.cssText = "pointer-events: auto; position: absolute;"
      containerRef.current = div
      portalRoot.appendChild(div)
    }

    return () => {
      if (containerRef.current && portalRoot) {
        portalRoot.removeChild(containerRef.current)
        containerRef.current = null
      }
    }
  }, [portalRoot])

  if (!containerRef.current) {
    return null
  }

  return createPortal(children, containerRef.current)
}
