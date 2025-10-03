export const q = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) =>
    root.querySelector<T>(sel)
  
export const qa = (sel: string, root: ParentNode = document) =>
    Array.from(root.querySelectorAll<HTMLElement>(sel))
  
export const isTopWindow = () => window.top === window
  
export const px = (n: number) => `${n}px`

export function waitForElement(selector: string, timeoutMs = 8000): Promise<Element> {
    return new Promise((resolve, reject) => {
      const hit = document.querySelector(selector)
      if (hit) return resolve(hit)
  
      const obs = new MutationObserver(() => {
        const el = document.querySelector(selector)
        if (el) {
          obs.disconnect()
          resolve(el)
        }
      })
      obs.observe(document.documentElement, { childList: true, subtree: true })
  
      const to = setTimeout(() => {
        obs.disconnect()
        reject(new Error(`Timeout waiting for ${selector}`))
      }, timeoutMs)
    })
  }