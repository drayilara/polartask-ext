// src/hooks/useLeftNav.ts
import { POLAR_HASH } from "~/constants/routes"
import { getInviteContext } from "~/utils/inviteContext"

const ROW_ID = "pt-bear-row"
const BTN_ID = "pt-bear-trigger"

/**
 * Mount a PolarTask launcher in Gmail's left sidebar.
 * - Injects AFTER the last native .Xa item for consistent alignment
 * - Uses neutral markup (no Gmail icon classes) to avoid extra icons/wrenches
 * - Preserves invite/workspace params in the hash on click
 * - Re-attaches on Gmail SPA DOM reflows
 */
export function useLeftNav() {
  // initial attach
  attachBearRow()

  // keep it mounted across SPA mutations
  const mo = new MutationObserver(() => {
    // remove any row that accidentally got mounted in the header
    document.querySelectorAll(`#${ROW_ID}`).forEach((n) => {
      if ((n as HTMLElement).closest("header")) n.remove()
    })
    if (!document.getElementById(ROW_ID)) attachBearRow()
  })
  mo.observe(document.documentElement, { childList: true, subtree: true })

  // expose cleanup (optional)
  ;(window as any).__pt_leftnav_cleanup = () => mo.disconnect()
}

/* ----------------------------- DOM helpers ------------------------------ */

/** Only left rail (ignore header). Must contain .Xa items. */
function getLeftRailContainer(): HTMLElement | null {
  const rails = Array.from(
    document.querySelectorAll<HTMLElement>(
      // left-rail variants seen in Gmail
      'div.aeN.aBA[role="navigation"], div.aeN.WR.aBA[role="navigation"], div.aeN[role="navigation"].aBA'
    )
  )
  // exclude any inside <header>
  return rails.find((el) => !el.closest("header") && el.querySelector(".Xa")) ?? null
}

/** Last visible native nav row (.Xa). */
function getLastNavItem(rail: HTMLElement): HTMLElement | null {
  const items = Array.from(rail.querySelectorAll<HTMLElement>(".Xa")).filter(
    (el) => el.offsetParent !== null
  )
  return items.length ? items[items.length - 1] : null
}

/* --------------------------- Bear row injection ------------------------- */

function attachBearRow(): boolean {
  if (document.getElementById(ROW_ID)) return true

  const rail = getLeftRailContainer()
  if (!rail) return false

  // Gmail row container: keep the outer .Xa (for spacing/alignment),
  // but DO NOT use Gmail's icon classes inside (they add the wrench).
  const row = document.createElement("div")
  row.id = ROW_ID
  row.className = "Xa" // keeps same vertical rhythm as Gmail items
  row.style.display = "flex"
  row.style.flexDirection = "column"
  row.style.alignItems = "center"

  // Neutral icon cell (no Gmail classes)
  const iconCell = document.createElement("div")
  // match the typical item’s inner block spacing/center
  iconCell.style.display = "flex"
  iconCell.style.alignItems = "center"
  iconCell.style.justifyContent = "center"
  iconCell.style.width = "48px"   // close to Gmail’s clickable area
  iconCell.style.height = "48px"  // "
  iconCell.setAttribute("role", "link")
  iconCell.setAttribute("aria-label", "PolarTask")
  iconCell.tabIndex = -1

  // The bear button itself
  const btn = document.createElement("button")
  btn.id = BTN_ID
  btn.type = "button"
  btn.setAttribute("aria-label", "Open PolarTask")
  btn.textContent = "🐻"
  btn.style.cssText = [
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "width:40px",
    "height:40px",
    "margin:12px 0 4px 0",
    "border-radius:12px",
    "border:1px solid rgba(60,64,67,0.16)",
    "background:#fff",
    "cursor:pointer",
    "user-select:none",
    "outline:none",
    "font-size:22px",
    "line-height:1",
    // prevent Gmail from overriding via inherited styles
    "box-sizing:border-box"
  ].join(";")

  // Hover / press feedback (mirrors Gmail feel)
  btn.addEventListener("mouseenter", () => {
    if (!location.hash.startsWith(POLAR_HASH)) btn.style.background = "rgba(0,0,0,0.06)"
  })
  btn.addEventListener("mouseleave", () => syncActive(btn))
  btn.addEventListener("mousedown", () => (btn.style.background = "rgba(0,0,0,0.12)"))
  btn.addEventListener("mouseup", () => syncActive(btn))

  // Hash active styling
  const onHash = () => syncActive(btn)
  window.addEventListener("hashchange", onHash)
  syncActive(btn)

  // Click → go to #polartask + preserve invite/workspace params
  btn.addEventListener("click", async (e) => {
    e.preventDefault()
    const ctx = await getInviteContext()
    const query =
      ctx && (ctx.inviteId || ctx.workspaceId)
        ? `?${new URLSearchParams({
            ...(ctx.inviteId ? { inviteId: String(ctx.inviteId) } : {}),
            ...(ctx.workspaceId ? { workspaceId: String(ctx.workspaceId) } : {})
          }).toString()}`
        : ""
    const target = `${POLAR_HASH}${query}`
    if (location.hash !== target) location.hash = target
    else window.dispatchEvent(new HashChangeEvent("hashchange"))
  })

  // Optional label node to keep row height consistent with Gmail items—but hidden.
  const label = document.createElement("div")
  label.setAttribute("role", "heading")
  label.setAttribute("aria-level", "2")
  label.style.display = "none"
  label.textContent = "PolarTask"

  // Assemble
  iconCell.appendChild(btn)
  row.appendChild(iconCell)
  row.appendChild(label)

  // Insert right after the last Gmail item
  const anchor = getLastNavItem(rail)
  if (anchor && anchor.parentElement) anchor.parentElement.insertBefore(row, anchor.nextSibling)
  else rail.appendChild(row)

  // store cleanup on the node (handy if you ever remove it explicitly)
  ;(row as any).__pt_cleanup = () => {
    window.removeEventListener("hashchange", onHash)
    row.remove()
  }

  return true
}

/* ------------------------------ Styling -------------------------------- */

function syncActive(btn: HTMLButtonElement) {
  const active = location.hash.startsWith(POLAR_HASH)
  btn.style.background = active ? "rgba(66,133,244,0.12)" : "#fff"
  btn.style.borderColor = active ? "rgba(66,133,244,0.24)" : "rgba(60,64,67,0.16)"
}