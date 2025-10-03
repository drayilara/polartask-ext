import { useEffect } from "react"

export function useCloseOnUrlChange(open: boolean) {
  useEffect(() => {
    if (!open) return

    const close = () => window.dispatchEvent(new Event("polartask:close"))

    const origPush = history.pushState
    const origReplace = history.replaceState
    const onPop = () => close()

    history.pushState = function (...args: any[]) {
      origPush.apply(this, args as any)
      close()
    } as any

    history.replaceState = function (...args: any[]) {
      origReplace.apply(this, args as any)
      close()
    } as any

    window.addEventListener("popstate", onPop)

    const searchForm = document.querySelector(
      'form[action][role="search"], form[action*="search"]'
    ) as HTMLFormElement | null
    const onSubmit = () => close()
    searchForm?.addEventListener("submit", onSubmit, true)

    return () => {
      history.pushState = origPush
      history.replaceState = origReplace
      window.removeEventListener("popstate", onPop)
      searchForm?.removeEventListener("submit", onSubmit, true)
    }
  }, [open])
}