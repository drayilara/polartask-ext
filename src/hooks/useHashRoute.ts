import { useEffect, useState } from "react"
import { POLAR_HASH } from "~/constants/routes"

// Treat "#polartask" AND "#polartask?..." as active.
export function useHashRoute() {
  const compute = () =>
    (location.hash || "")
      .toLowerCase()
      .startsWith(POLAR_HASH.toLowerCase())

  const [active, setActive] = useState<boolean>(compute)

  useEffect(() => {
    const onHash = () => setActive(compute())

    // Patch history so Gmail SPA navigations are caught
    const origPush = history.pushState
    const origReplace = history.replaceState

    history.pushState = function (...a) {
      origPush.apply(this, a as any)
      onHash()
    } as any

    history.replaceState = function (...a) {
      origReplace.apply(this, a as any)
      onHash()
    } as any

    window.addEventListener("hashchange", onHash)

    return () => {
      history.pushState = origPush
      history.replaceState = origReplace
      window.removeEventListener("hashchange", onHash)
    }
  }, [])

  return active
}