// src/hooks/useLeftNav.ts
import { POLAR_HASH } from "~/constants/routes"
import { getInviteContext } from "~/utils/inviteContext"
import { hasSeenTooltip, markTooltipAsSeen, createTooltip, removeTooltip } from "~/utils/welcomeTooltip"

const ROW_ID = "pt-bear-row"

type SidebarLayout = "collapsed" | "expanded" | null

/**
 * Mount a PolarTask launcher in Gmail's left sidebar.
 * - Works in BOTH collapsed (Mail/Meet icons) and expanded (Inbox/Starred list) views
 * - Uses Gmail's native classes for proper styling and hover states
 * - Prioritizes expanded sidebar when both exist (matches competitor behavior)
 * - Preserves invite/workspace params in the hash on click
 * - Re-attaches on Gmail SPA DOM reflows
 */
export function useLeftNav() {
  // initial attach
  attachBearRow()

  // keep it mounted across SPA mutations
  const mo = new MutationObserver(() => {
    // remove any row/wrapper that accidentally got mounted in the header
    document.querySelectorAll(`#${ROW_ID}, #${ROW_ID}-wrapper`).forEach((n) => {
      if ((n as HTMLElement).closest("header")) n.remove()
    })
    // Check if row exists (it's inside the wrapper)
    if (!document.getElementById(ROW_ID)) attachBearRow()
  })
  mo.observe(document.documentElement, { childList: true, subtree: true })

  // expose cleanup (optional)
  ;(window as any).__pt_leftnav_cleanup = () => mo.disconnect()
}

/* ----------------------------- DOM helpers ------------------------------ */

/**
 * Inject CSS for PolarTask icon rendering
 * Only injects once per page load
 */
function injectIconCSS() {
  if (document.getElementById('pt-icon-styles')) return

  const style = document.createElement('style')
  style.id = 'pt-icon-styles'
  style.textContent = `
    /* ===== COLLAPSED VIEW STYLES ===== */

    /* Hide Gmail's default ::before icon */
    .pt-nav-item .V6.CL::before,
    .pt-nav-item .V6.CL::after {
      content: none !important;
      display: none !important;
    }

    /* Match Gmail's icon positioning for collapsed view */
    .pt-nav-item .V6.CL {
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      position: relative !important;
    }

    .pt-icon-container {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
    }

    .pt-zap-icon {
      color: #64748b;
      transition: color 120ms cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    /* Collapsed: active state */
    .pt-nav-item.apV .pt-zap-icon,
    .pt-nav-item.inboxsdk__appMenuItem_active .pt-zap-icon {
      color: #4f46e5;
    }

    /* Collapsed: hover state */
    .pt-nav-item:hover .pt-zap-icon {
      color: #4f46e5;
    }

    /* ===== EXPANDED VIEW STYLES ===== */

    /* Hide Gmail's default ::before/::after icons for our nav item */
    .pt-nav-item .qj::before,
    .pt-nav-item .qj::after {
      content: none !important;
      display: none !important;
      background: none !important;
      background-image: none !important;
    }

    /* Force proper container alignment */
    .pt-nav-item .TN {
      display: flex !important;
      align-items: center !important;
      height: auto !important;
      min-height: 32px !important;
      padding: 0 !important;
      margin-left: 22px !important;
    }

    /* Icon styling for expanded view */
    .pt-nav-item .qj {
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      flex-shrink: 0 !important;
      background: none !important;
      background-image: none !important;
      --background-image: none !important;
      --background-image--active: none !important;
    }

    .pt-nav-item .pt-icon-span {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 20px !important;
      height: 20px !important;
    }

    .pt-nav-item .pt-icon-span svg,
    .pt-nav-item .qj svg,
    .pt-zap-icon-expanded {
      display: block !important;
      width: 20px !important;
      height: 20px !important;
      flex-shrink: 0 !important;
      color: #5f6368;
      transition: color 120ms cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    /* Text container alignment */
    .pt-nav-item .aio {
      display: flex !important;
      align-items: center !important;
      flex: 1 !important;
    }

    /* Expanded: hover state - match Gmail's hover effect */
    .pt-nav-item:hover .TN {
      background-color: rgba(0, 0, 0, 0.04);
      border-radius: 0 20px 20px 0;
    }

    .pt-nav-item:hover .qj svg,
    .pt-nav-item:hover .pt-zap-icon-expanded {
      color: #4f46e5;
    }

    /* Expanded: active state */
    .pt-nav-item.pt-active .TN {
      background-color: #d3e3fd;
      border-radius: 0 20px 20px 0;
    }

    .pt-nav-item.pt-active .qj svg,
    .pt-nav-item.pt-active .pt-zap-icon-expanded {
      color: #4f46e5;
    }
  `
  document.head.appendChild(style)
}

/**
 * Detect sidebar layout type and return the container
 * Priority: If both exist, prefer expanded sidebar (main nav)
 */
function getSidebarContainer(): { container: HTMLElement; layout: SidebarLayout } | null {
  // Find all potential navigation containers
  const rails = Array.from(
    document.querySelectorAll<HTMLElement>(
      'div.aeN[role="navigation"]'
    )
  ).filter((el) => !el.closest("header")) // exclude header

  if (!rails.length) return null

  // Check for expanded sidebar (has .TO items like Inbox/Starred/Drafts)
  const expandedRail = rails.find((el) => el.querySelector(".TO"))
  if (expandedRail) {
    return { container: expandedRail, layout: "expanded" }
  }

  // Check for collapsed sidebar (has .Xa items like Mail/Meet)
  const collapsedRail = rails.find((el) => el.querySelector(".Xa"))
  if (collapsedRail) {
    return { container: collapsedRail, layout: "collapsed" }
  }

  return null
}

/**
 * Find insertion point based on layout
 */
function getInsertionPoint(container: HTMLElement, layout: SidebarLayout): { anchor: HTMLElement; position: "before" | "after" } | null {
  if (layout === "collapsed") {
    // Insert after last visible .Xa item
    const items = Array.from(container.querySelectorAll<HTMLElement>(".Xa")).filter(
      (el) => el.offsetParent !== null
    )
    const lastItem = items.length ? items[items.length - 1] : null
    return lastItem ? { anchor: lastItem, position: "after" } : null
  }

  if (layout === "expanded") {
    // Insert before Upgrade button or at the end
    const upgradeSection = container.querySelector<HTMLElement>(".I6agWe, .Od0X9")
    if (upgradeSection) {
      return { anchor: upgradeSection, position: "before" }
    }

    // Fallback: append to container
    return null
  }

  return null
}

/* --------------------------- Bear row injection ------------------------- */

async function attachBearRow(): Promise<boolean> {
  if (document.getElementById(ROW_ID)) return true

  const result = getSidebarContainer()
  if (!result) return false

  const { container, layout } = result

  // Create row based on layout
  const row = layout === "collapsed"
    ? createCollapsedRow()
    : createExpandedRow()

  if (!row) return false

  // Insert at appropriate location
  const insertionPoint = getInsertionPoint(container, layout)
  if (insertionPoint) {
    const { anchor, position } = insertionPoint
    if (position === "after" && anchor.nextSibling) {
      anchor.parentElement?.insertBefore(row, anchor.nextSibling)
    } else if (position === "before") {
      anchor.parentElement?.insertBefore(row, anchor)
    } else {
      container.appendChild(row)
    }
  } else {
    container.appendChild(row)
  }

  // Show welcome tooltip on first installation
  await showWelcomeTooltipIfNeeded(row, layout)

  return true
}

/**
 * Show welcome tooltip if user hasn't seen it yet
 */
async function showWelcomeTooltipIfNeeded(rowElement: HTMLElement, layout: SidebarLayout) {
  console.log("[PolarTask Tooltip] showWelcomeTooltipIfNeeded called", { layout })

  const seen = await hasSeenTooltip()
  console.log("[PolarTask Tooltip] Has seen tooltip?", seen)

  if (seen) {
    console.log("[PolarTask Tooltip] User has already seen tooltip, skipping")
    return
  }

  // Find the actual nav item container
  const navItem = rowElement.querySelector("#" + ROW_ID) || rowElement
  console.log("[PolarTask Tooltip] Nav item found:", navItem)

  // For collapsed view, attach to icon cell for better alignment
  let containerElement: HTMLElement
  if (layout === "collapsed") {
    // Find the icon cell (.V6.CL) for better vertical alignment
    const iconCell = (navItem as HTMLElement).querySelector(".V6.CL") as HTMLElement
    containerElement = iconCell || (navItem as HTMLElement)
    console.log("[PolarTask Tooltip] Using icon cell for collapsed view:", iconCell)
  } else {
    // For expanded view, use the nav item itself
    containerElement = navItem as HTMLElement
  }

  if (containerElement) {
    containerElement.style.position = "relative"

    // Create and attach tooltip
    const tooltip = createTooltip(containerElement, layout === "collapsed")
    containerElement.appendChild(tooltip)
    console.log("[PolarTask Tooltip] Tooltip appended to container")

    // Store tooltip reference for cleanup on click
    ;(containerElement as any).__pt_tooltip = tooltip
  } else {
    console.warn("[PolarTask Tooltip] Container element not found")
  }
}

/* ----------------------- Layout-specific rendering ---------------------- */

/**
 * Create row for COLLAPSED sidebar (Mail/Meet view)
 * Mimics structure: Mail, Meet, ⚡ PolarTask
 * Returns a wrapper containing divider + PolarTask row (keeps us separate from Gmail's structure)
 */
function createCollapsedRow(): HTMLElement {
  // Inject CSS for icon rendering (only once)
  injectIconCSS()

  // Create wrapper container (separate from Gmail's structure)
  const wrapper = document.createElement("div")
  wrapper.id = `${ROW_ID}-wrapper`

  // Create divider
  const dividerWrapper = document.createElement("div")
  dividerWrapper.className = "pt-wrapper"
  const divider = document.createElement("div")
  divider.className = "pt-divider"
  divider.style.cssText = "height: 1px; background: rgba(0,0,0,0.12); margin: 8px 0;"
  dividerWrapper.appendChild(divider)

  // Create the actual PolarTask row
  const row = document.createElement("div")
  row.id = ROW_ID
  row.className = "Xa inboxsdk__appMenuItem pt-nav-item"

  // Icon cell with inline SVG
  const iconCell = document.createElement("div")
  iconCell.className = "V6 CL" // Gmail's icon cell classes
  iconCell.setAttribute("role", "link")
  iconCell.setAttribute("aria-label", "PolarTask")
  iconCell.tabIndex = -1
  iconCell.style.cursor = "pointer"

  // Add inline SVG icon directly
  const iconContainer = document.createElement("div")
  iconContainer.className = "pt-icon-container"
  iconContainer.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="pt-zap-icon"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>`

  iconCell.appendChild(iconContainer)

  // Label (shown in collapsed view)
  const label = document.createElement("div")
  label.className = "apW" // Gmail's label class
  label.setAttribute("role", "heading")
  label.setAttribute("aria-level", "2")
  label.textContent = "PolarTask"

  row.appendChild(iconCell)
  row.appendChild(label)

  // Attach behaviors - pass row for active class toggling
  attachClickBehavior(iconCell)
  attachHoverBehavior(iconCell, row)

  // Assemble: wrapper contains divider + row
  wrapper.appendChild(dividerWrapper)
  wrapper.appendChild(row)

  return wrapper
}

/**
 * Create row for EXPANDED sidebar (Inbox/Starred list view)
 * Matches Upgrade button structure
 */
function createExpandedRow(): HTMLElement {
  // Inject CSS for expanded view
  injectIconCSS()

  // Outer wrapper
  const aimWrapper = document.createElement("div")
  aimWrapper.className = "aim"

  // TO wrapper
  const toWrapper = document.createElement("div")
  toWrapper.className = "TO pt-nav-item"
  toWrapper.id = ROW_ID

  // Main container (TN bzz aHS-bnt)
  const mainContainer = document.createElement("div")
  mainContainer.className = "TN bzz aHS-bnt"
  mainContainer.style.marginLeft = "0px"

  // Icon container (left) - using Upgrade button's pattern
  const iconContainer = document.createElement("div")
  iconContainer.className = "qj"

  const iconSpan = document.createElement("span")
  iconSpan.className = "FOBRw-ank-Rtc0Jf FOBRw-ank-Rtc0Jf-ql-O pt-icon-span"
  iconSpan.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="pt-zap-icon-expanded" aria-hidden="true"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>`

  iconContainer.appendChild(iconSpan)

  // Text container (middle)
  const textWrapper = document.createElement("div")
  textWrapper.className = "aio UKr6le"

  const textSpan = document.createElement("span")
  textSpan.className = "nU"

  const link = document.createElement("a")
  link.href = "#polartask"
  link.className = "J-Ke n0"
  link.setAttribute("target", "_top")
  link.setAttribute("aria-label", "PolarTask")
  link.setAttribute("tabindex", "0")
  link.setAttribute("draggable", "false")
  link.textContent = "PolarTask"

  textSpan.appendChild(link)
  textWrapper.appendChild(textSpan)

  // Right section (empty, matches Gmail structure)
  const rightSection = document.createElement("div")
  rightSection.className = "nL aif"

  // Assemble main container
  mainContainer.appendChild(iconContainer)
  mainContainer.appendChild(textWrapper)
  mainContainer.appendChild(rightSection)

  // Assemble wrappers
  toWrapper.appendChild(mainContainer)
  aimWrapper.appendChild(toWrapper)

  // Attach behaviors
  attachClickBehavior(link)
  attachHoverBehavior(link, toWrapper)

  return aimWrapper
}

/* ------------------------------ Behaviors ------------------------------ */

function attachClickBehavior(element: HTMLElement) {
  element.addEventListener("click", async (e) => {
    e.preventDefault()

    // Dismiss welcome tooltip if present
    await dismissWelcomeTooltip(element)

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
}

/**
 * Dismiss welcome tooltip and mark as seen
 */
async function dismissWelcomeTooltip(clickedElement: HTMLElement) {
  // Find the nav item container (could be the clicked element or a parent)
  let container = clickedElement.closest("#" + ROW_ID) as HTMLElement
  if (!container) {
    container = document.getElementById(ROW_ID) as HTMLElement
  }

  // Check if tooltip is on the container itself
  if (container && (container as any).__pt_tooltip) {
    const tooltip = (container as any).__pt_tooltip as HTMLElement
    removeTooltip(tooltip)
    delete (container as any).__pt_tooltip
    await markTooltipAsSeen()
    return
  }

  // For collapsed view, tooltip might be on the icon cell
  if (container) {
    const iconCell = container.querySelector(".V6.CL") as HTMLElement
    if (iconCell && (iconCell as any).__pt_tooltip) {
      const tooltip = (iconCell as any).__pt_tooltip as HTMLElement
      removeTooltip(tooltip)
      delete (iconCell as any).__pt_tooltip
      await markTooltipAsSeen()
    }
  }
}

function attachHoverBehavior(element: HTMLElement, rowElement?: HTMLElement) {
  // Active state styling based on hash
  const onHash = () => {
    const active = location.hash.startsWith(POLAR_HASH)

    if (rowElement) {
      // We have a row element - could be collapsed or expanded
      const isCollapsedView = rowElement.classList.contains("Xa")

      if (active) {
        if (isCollapsedView) {
          // Collapsed view
          rowElement.classList.add("apV", "inboxsdk__appMenuItem_active")
          element.tabIndex = 0
        } else {
          // Expanded view (.TO wrapper)
          rowElement.classList.add("pt-active")
          element.tabIndex = 0
        }
      } else {
        if (isCollapsedView) {
          // Collapsed view
          rowElement.classList.remove("apV", "inboxsdk__appMenuItem_active")
          element.tabIndex = -1
        } else {
          // Expanded view (.TO wrapper)
          rowElement.classList.remove("pt-active")
          element.tabIndex = -1
        }
      }
    }
  }

  window.addEventListener("hashchange", onHash)
  onHash()

  // Store cleanup
  ;(element as any).__pt_cleanup = () => {
    window.removeEventListener("hashchange", onHash)
  }
}
