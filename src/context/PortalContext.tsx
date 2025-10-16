import React, { createContext, useContext, useRef, useEffect, useState } from "react"

type PortalContextType = {
  portalRoot: HTMLElement | null
}

const PortalContext = createContext<PortalContextType>({ portalRoot: null })

export function usePortal() {
  return useContext(PortalContext)
}

type PortalProviderProps = {
  children: React.ReactNode
}

export function PortalProvider({ children }: PortalProviderProps) {
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null)
  const portalRootRef = useRef<HTMLDivElement | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return

    // Create portal root element
    const div = document.createElement("div")
    div.id = "portal-root"
    div.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 10000;"

    // Find the shadow root by traversing up from our container element
    const root = containerRef.current.getRootNode()

    if (root instanceof ShadowRoot) {
      // We're inside a Shadow DOM - append to shadow root so styles work
      root.appendChild(div)
    } else {
      // Fallback: append to document body (for non-shadow DOM environments)
      document.body.appendChild(div)
    }

    portalRootRef.current = div
    setPortalRoot(div)

    return () => {
      if (portalRootRef.current) {
        portalRootRef.current.remove()
      }
    }
  }, [])

  return (
    <PortalContext.Provider value={{ portalRoot }}>
      <div ref={containerRef} style={{ display: 'contents' }}>
        {children}
      </div>
    </PortalContext.Provider>
  )
}
