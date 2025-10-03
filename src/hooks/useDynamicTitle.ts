// src/hooks/useDynamicTitle.ts
import { useEffect } from "react"
import { POLAR_HASH } from "~/constants/routes"

export function useDynamicTitle() {
  useEffect(() => {
    const sync = () => {
      const h = (location.hash || "").toLowerCase()
      if (h.startsWith(POLAR_HASH.toLowerCase())) {
        document.title = "PolarTask"
      } else {
        document.title = "Gmail"
      }
    }

    sync()
    window.addEventListener("hashchange", sync)
    return () => window.removeEventListener("hashchange", sync)
  }, [])
}