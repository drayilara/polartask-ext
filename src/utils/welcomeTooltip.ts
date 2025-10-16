// src/utils/welcomeTooltip.ts
import { colors, motion, typography, elevation } from "./designTokens"

const STORAGE_KEY = "hasSeenPolarTaskTooltip"

/**
 * Check if user has seen the PolarTask tooltip
 */
export async function hasSeenTooltip(): Promise<boolean> {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEY)
    const seen = result[STORAGE_KEY] === true
    console.log("[PolarTask Tooltip] Storage check:", { result, seen })
    return seen
  } catch (error) {
    console.error("[PolarTask Tooltip] Error checking tooltip status:", error)
    return true // Default to true to avoid showing on error
  }
}

/**
 * Mark tooltip as seen
 */
export async function markTooltipAsSeen(): Promise<void> {
  try {
    await chrome.storage.local.set({ [STORAGE_KEY]: true })
    console.log("[PolarTask Tooltip] Marked as seen in storage")
  } catch (error) {
    console.error("[PolarTask Tooltip] Error saving tooltip status:", error)
  }
}

/**
 * Create and show tooltip next to PolarTask nav item
 * @param anchorElement The element to attach tooltip to
 * @param isCollapsed Whether the sidebar is in collapsed mode
 */
export function createTooltip(
  anchorElement: HTMLElement,
  isCollapsed: boolean
): HTMLElement {
  console.log("[PolarTask Tooltip] Creating tooltip", { isCollapsed, anchorElement })

  const tooltip = document.createElement("div")
  tooltip.className = "pt-welcome-tooltip"
  tooltip.setAttribute("role", "tooltip")
  tooltip.setAttribute("data-pt-tooltip", "true") // For easy debugging

  // Arrow pointing to the icon
  const arrow = document.createElement("div")
  arrow.className = "pt-tooltip-arrow"

  // Content
  const content = document.createElement("div")
  content.className = "pt-tooltip-content"
  content.textContent = "PolarTask"

  tooltip.appendChild(arrow)
  tooltip.appendChild(content)

  // Inject styles
  injectTooltipStyles()

  // Position based on layout
  tooltip.style.position = "absolute"
  tooltip.style.top = "50%"
  tooltip.style.transform = "translateY(-50%)"

  if (isCollapsed) {
    // Position to the right of collapsed icon cell
    tooltip.style.left = "calc(100% + 8px)"
  } else {
    // Position to the right of expanded item
    tooltip.style.left = "calc(100% + 8px)"
  }

  console.log("[PolarTask Tooltip] Tooltip created and positioned")
  return tooltip
}

/**
 * Inject CSS for tooltip styling
 */
function injectTooltipStyles() {
  if (document.getElementById("pt-tooltip-styles")) return

  const style = document.createElement("style")
  style.id = "pt-tooltip-styles"
  style.textContent = `
    .pt-welcome-tooltip {
      display: flex !important;
      align-items: center;
      background: #0F172A;
      color: #F8FAFC;
      padding: 8px 12px;
      border-radius: 8px;
      box-shadow: ${elevation[2]};
      font-size: ${typography.sizes.micro.size};
      font-weight: ${typography.weights.medium};
      z-index: 999999 !important;
      pointer-events: none;
      white-space: nowrap;
      animation: pt-tooltip-fade-in 220ms ${motion.easing.standard};
      visibility: visible !important;
      opacity: 1 !important;
    }

    @keyframes pt-tooltip-fade-in {
      from {
        opacity: 0;
        transform: translateY(-50%) translateX(-4px);
      }
      to {
        opacity: 1;
        transform: translateY(-50%) translateX(0);
      }
    }

    .pt-tooltip-arrow {
      position: absolute;
      left: -6px;
      top: 50%;
      transform: translateY(-50%);
      width: 0;
      height: 0;
      border-top: 6px solid transparent;
      border-bottom: 6px solid transparent;
      border-right: 6px solid #0F172A;
    }

    .pt-tooltip-content {
      position: relative;
      z-index: 1;
    }
  `
  document.head.appendChild(style)
}

/**
 * Remove tooltip from DOM
 */
export function removeTooltip(tooltip: HTMLElement) {
  console.log("[PolarTask Tooltip] Removing tooltip")
  // Fade out animation
  tooltip.style.animation = `pt-tooltip-fade-out 220ms ${motion.easing.standard}`

  setTimeout(() => {
    tooltip.remove()
    console.log("[PolarTask Tooltip] Tooltip removed from DOM")
  }, 220)
}

/**
 * TESTING UTILITY: Clear the tooltip seen flag
 * Run in console: window.__pt_clearTooltipFlag()
 */
export function clearTooltipFlag() {
  chrome.storage.local.remove(STORAGE_KEY, () => {
    console.log("[PolarTask Tooltip] Storage flag cleared - refresh Gmail to see tooltip again")
  })
}

// Expose for testing in console
if (typeof window !== "undefined") {
  ;(window as any).__pt_clearTooltipFlag = clearTooltipFlag
}
