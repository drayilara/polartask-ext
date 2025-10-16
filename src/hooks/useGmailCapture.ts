// src/hooks/useGmailCapture.ts
import { useEffect } from "react"
import { extractEmailFromContainer, type EmailData } from "~/utils/gmailParser"

/**
 * Hook to inject ⚡ capture buttons into Gmail email toolbars
 * @param onCaptureEmail - Callback when user clicks capture button
 * @param isAuthenticated - Whether the user is currently authenticated
 */
export function useGmailCapture(
  onCaptureEmail: (emailData: EmailData) => void,
  isAuthenticated: boolean
) {
  useEffect(() => {
    const PT_BUTTON_MARKER = 'data-pt-capture'

    /**
     * Create and inject PolarTask capture button into a toolbar
     */
    function injectCaptureButton(toolbar: HTMLElement) {
      // Check if button already exists in this toolbar
      if (toolbar.querySelector(`[${PT_BUTTON_MARKER}]`)) {
        return
      }

      // Find the email row that this toolbar belongs to
      // The toolbar (<ul>) is inside a <td> which is inside the <tr>
      const emailRow = toolbar.closest('tr') as HTMLElement

      if (!emailRow) {
        return
      }

      // The thread ID is on inner span elements, not the <tr> itself
      const threadElement = emailRow.querySelector('[data-legacy-thread-id]') as HTMLElement
      if (!threadElement) {
        return
      }

      // Get the legacy thread ID
      const legacyThreadId = threadElement.getAttribute('data-legacy-thread-id')
      if (!legacyThreadId) {
        return
      }

      // Create button as <li> element to match Gmail's toolbar structure
      const button = document.createElement('li')
      button.className = 'bqX' // Gmail's toolbar button class
      button.setAttribute(PT_BUTTON_MARKER, 'true')
      button.setAttribute('data-tooltip', 'Create task')
      button.setAttribute('data-thread-id', legacyThreadId) // Store thread ID on button
      button.setAttribute('data-authenticated', String(isAuthenticated)) // Store auth state
      button.setAttribute('tabindex', '-1')
      button.style.cssText = `
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        user-select: none;
        padding: 0;
        margin: 0;
        background: transparent;
        border: none;
        outline: none;
      `

      // Add Zap icon from lucide-react (inline SVG for performance)
      button.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #64748b;">
          <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>
        </svg>
      `

      // Get the SVG element for hover effects
      const svg = button.querySelector('svg')

      // Hover effect - just change icon color, no background
      button.addEventListener('mouseenter', () => {
        if (svg) svg.style.color = '#4f46e5' // Indigo color on hover
      })
      button.addEventListener('mouseleave', () => {
        if (svg) svg.style.color = '#64748b' // Slate color default
      })

      // Click handler
      button.addEventListener('click', (e) => {
        e.stopPropagation()
        e.preventDefault()

        // Check if user is authenticated
        const isAuth = button.getAttribute('data-authenticated') === 'true'
        if (!isAuth) {
          // User not logged in - prompt to sign in and redirect to PolarTask
          alert('Please sign in to PolarTask to capture emails.\n\nClick OK to sign in.')
          window.location.hash = 'polartask'
          return
        }

        // Get the thread ID stored on the button
        const threadId = button.getAttribute('data-thread-id')
        if (!threadId) {
          console.error('[PolarTask] No thread ID stored on button')
          return
        }

        // Get the email row (we stored it earlier when creating the button)
        const emailRow = button.closest('tr') as HTMLElement
        if (!emailRow) {
          console.error('[PolarTask] Could not find email row')
          return
        }

        const emailData = extractEmailFromContainer(emailRow)
        if (emailData) {
          console.log('[PolarTask] Email captured:', emailData.subject)
          onCaptureEmail(emailData)
        } else {
          console.error('[PolarTask] Failed to extract email data')
        }
      })

      // Keyboard support
      button.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          button.click()
        }
      })

      // Inject at the FRONT of toolbar (as first child)
      toolbar.insertBefore(button, toolbar.firstChild)
    }

    /**
     * Scan the page for email toolbars and inject buttons
     */
    function scanAndInjectButtons() {
      // Find all Gmail email row toolbars (more specific selector)
      const toolbars = document.querySelectorAll('ul.bqY[role="toolbar"]')

      toolbars.forEach((toolbar) => {
        // Email toolbars have characteristic buttons like Archive, Delete, etc.
        const hasArchiveButton = toolbar.querySelector('[data-tooltip="Archive"]')
        const hasDeleteButton = toolbar.querySelector('[data-tooltip="Delete"]')
        const hasMarkAsReadButton = toolbar.querySelector('[data-tooltip="Mark as read"], [data-tooltip="Mark as unread"]')

        const isEmailToolbar = hasArchiveButton || hasDeleteButton || hasMarkAsReadButton

        if (isEmailToolbar) {
          injectCaptureButton(toolbar as HTMLElement)
        }
      })
    }

    // Initial injection after a short delay to let Gmail render
    const initialTimeout = setTimeout(() => {
      scanAndInjectButtons()
    }, 1000)

    // Watch for new emails loading (scrolling, navigation, etc.)
    const observer = new MutationObserver((mutations) => {
      // Debounce: only scan if there were actual changes
      let shouldScan = false

      for (const mutation of mutations) {
        if (mutation.addedNodes.length > 0) {
          shouldScan = true
          break
        }
      }

      if (shouldScan) {
        scanAndInjectButtons()
      }
    })

    // Observe the main Gmail content area
    const gmailMain = document.querySelector('[role="main"]')
    if (gmailMain) {
      observer.observe(gmailMain, {
        childList: true,
        subtree: true
      })
    } else {
      // Fallback to observing entire body if main not found
      observer.observe(document.body, {
        childList: true,
        subtree: true
      })
    }

    // Cleanup function
    return () => {
      clearTimeout(initialTimeout)
      observer.disconnect()

      // Remove all injected buttons
      document.querySelectorAll(`[${PT_BUTTON_MARKER}]`).forEach((btn) => {
        btn.remove()
      })
    }
  }, [onCaptureEmail, isAuthenticated])
}
