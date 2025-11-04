import { useEffect, useRef } from "react"
import ReactDOM from "react-dom/client"
import cssText from "data-text:~/style.css"
import { ShadowRootProvider } from "~/context/ShadowRootContext"

async function waitForElement(selector: string, timeoutMs = 8000): Promise<HTMLElement> {
  const hit = document.querySelector(selector) as HTMLElement | null
  if (hit) return hit
  return new Promise((resolve, reject) => {
    const mo = new MutationObserver(() => {
      const el = document.querySelector(selector) as HTMLElement | null
      if (el) { mo.disconnect(); resolve(el) }
    })
    mo.observe(document.documentElement, { childList: true, subtree: true })
    setTimeout(() => { mo.disconnect(); reject(new Error(`Timeout waiting for ${selector}`)) }, timeoutMs)
  })
}

const HOST_ID = "pt-gmail-host"
const CONTAINER_SEL = ".nH.bkK"
const HIDDEN_ATTR = "data-pt-hidden"

/**
 * Mounts/unmounts our React subtree inside a ShadowRoot attached to a host div
 * in Gmail’s center pane. This fully isolates CSS while keeping a clean DOM.
 */
export function useGmailMount(active: boolean, render: () => JSX.Element) {
  const rootRef = useRef<ReactDOM.Root | null>(null)
  const hostRef = useRef<HTMLElement | null>(null)
  const shadowRootRef = useRef<ShadowRoot | null>(null)
  const mountElRef = useRef<HTMLElement | null>(null)
  const containerRef = useRef<HTMLElement | null>(null)
  const moRef = useRef<MutationObserver | null>(null)

  useEffect(() => {
    let cancelled = false

    async function mount() {
      try {
        const container = (await waitForElement(CONTAINER_SEL)) as HTMLElement
        if (cancelled) return
        containerRef.current = container

        // Ensure host element exists as first child
        let host = container.querySelector(`#${HOST_ID}`) as HTMLElement | null
        if (!host) {
          host = document.createElement("div")
          host.id = HOST_ID
          host.style.cssText = [
            "width:100%","height:100%","min-width:0","min-height:0",
            "border-radius:16px","background:#fff","overflow:auto"
          ].join(";")
          container.insertBefore(host, container.firstChild)
        }
        hostRef.current = host

        // Hide Gmail siblings non-destructively while active
        Array.from(container.children).forEach((child) => {
          const el = child as HTMLElement
          if (el === host) return
          if (!el.hasAttribute(HIDDEN_ATTR)) { el.setAttribute(HIDDEN_ATTR, ""); el.style.display = "none" }
        })

        // Attach shadow root and mount element
        if (!host.shadowRoot) {
          const sr = host.attachShadow({ mode: "open" })
          shadowRootRef.current = sr
          const style = document.createElement("style")
          style.setAttribute("data-pt-css", "")
          style.textContent = cssText
          const mountEl = document.createElement("div")
          mountEl.id = "pt-shadow-app"
          mountEl.style.cssText = "width:100%;height:100%;display:flex;flex-direction:column;"
          sr.append(style, mountEl)
          mountElRef.current = mountEl
        } else {
          shadowRootRef.current = host.shadowRoot
          const existingMount = host.shadowRoot!.getElementById("pt-shadow-app") as HTMLElement | null
          if (existingMount) mountElRef.current = existingMount
          // Ensure Tailwind is present in SR
          if (!host.shadowRoot!.querySelector('style[data-pt-css]')) {
            const style = document.createElement("style")
            style.setAttribute("data-pt-css", "")
            style.textContent = cssText
            host.shadowRoot!.prepend(style)
          }
        }

        // Create React root on the shadow mount element
        if (mountElRef.current && !rootRef.current) {
          rootRef.current = ReactDOM.createRoot(mountElRef.current)
        }
        if (!mountElRef.current?.isConnected) return
        rootRef.current!.render(
          <ShadowRootProvider value={shadowRootRef.current}>
            {render()}
          </ShadowRootProvider>
        )

        // Self-heal if Gmail swaps the pane
        if (!moRef.current) {
          const mo = new MutationObserver(() => {
            const attached = hostRef.current && hostRef.current.isConnected
            if (!attached && !cancelled && active) { cleanup(); void mount() }
          })
          mo.observe(document.body, { childList: true, subtree: true })
          moRef.current = mo
        }
      } catch {
        // Pane not present on this Gmail sub-app; ignore.
      }
    }

    function restoreSiblings() {
      const container = containerRef.current
      if (!container) return
      Array.from(container.children).forEach((child) => {
        const el = child as HTMLElement
        if (el.hasAttribute(HIDDEN_ATTR)) { el.style.display = ""; el.removeAttribute(HIDDEN_ATTR) }
      })
    }

    function cleanup() {
      restoreSiblings()

      // Defer unmount to avoid React’s “synchronous unmount” warning
      if (rootRef.current) {
        const r = rootRef.current
        rootRef.current = null
        const doUnmount = () => { try { r.unmount() } catch {} }
        if (typeof queueMicrotask === "function") queueMicrotask(doUnmount)
        else setTimeout(doUnmount, 0)
      }

      if (hostRef.current && hostRef.current.isConnected) {
        try { hostRef.current.remove() } catch {}
      }
      hostRef.current = null
      shadowRootRef.current = null
      mountElRef.current = null
      containerRef.current = null
    }

    if (active) { void mount() }
    else {
      cleanup()
      if (moRef.current) { moRef.current.disconnect(); moRef.current = null }
    }

    return () => {
      cancelled = true
      if (moRef.current) { moRef.current.disconnect(); moRef.current = null }
      cleanup()
    }
  }, [active, render])
}