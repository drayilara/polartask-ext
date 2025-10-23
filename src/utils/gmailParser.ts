// src/utils/gmailParser.ts

export interface EmailData {
  legacyThreadId: string
  subject: string
  sender: string
  senderEmail: string
  snippet: string
  receivedDate: Date
  gmailUrl: string
}

/**
 * Extract email metadata from a Gmail email container element
 * @param emailContainer - The email row/container element
 * @returns EmailData object or null if extraction fails
 */
export function extractEmailFromContainer(emailContainer: HTMLElement): EmailData | null {
  try {
    // Get legacy thread ID - it's on inner span elements within the row
    const threadElement = emailContainer.querySelector('[data-legacy-thread-id]')
    const legacyThreadId = threadElement?.getAttribute('data-legacy-thread-id')

    if (!legacyThreadId) {
      console.warn('[PolarTask] No legacy thread ID found')
      return null
    }

    // Extract account number from URL (/mail/u/0/ → "0")
    const accountNum = window.location.pathname.match(/\/mail\/u\/(\d+)\//)?.[1] || '0'

    // Construct Gmail deep link
    const gmailUrl = `https://mail.google.com/mail/u/${accountNum}/#inbox/${legacyThreadId}`

    // Extract subject from email row
    // Gmail stores subject in various places depending on view
    let subject = "No Subject"
    const subjectElement =
      emailContainer.querySelector('[data-thread-perm-id]')?.querySelector('.bog') ||
      emailContainer.querySelector('.y6') ||
      emailContainer.querySelector('span[data-thread-id]')

    if (subjectElement) {
      subject = subjectElement.textContent?.trim() || "No Subject"
    }

    // Extract sender name and email
    let sender = "Unknown Sender"
    let senderEmail = ""

    const senderElement =
      emailContainer.querySelector('span[email]') ||
      emailContainer.querySelector('.yW span') ||
      emailContainer.querySelector('.yP')

    if (senderElement) {
      sender = senderElement.textContent?.trim() || "Unknown Sender"
      senderEmail = senderElement.getAttribute('email') ||
                    senderElement.getAttribute('title') ||
                    ""
    }

    // Extract email snippet/preview
    let snippet = ""
    const snippetElement =
      emailContainer.querySelector('.y2') ||
      emailContainer.querySelector('.Zt')

    if (snippetElement) {
      snippet = snippetElement.textContent?.trim() || ""
      // Limit snippet length
      if (snippet.length > 5000) {
        snippet = snippet.substring(0, 5000) + "..."
      }
    }

    // Extract received date
    let receivedDate = new Date()
    const dateElement = emailContainer.querySelector('span[title]')

    if (dateElement) {
      const dateTitle = dateElement.getAttribute('title')
      if (dateTitle) {
        const parsedDate = new Date(dateTitle)
        if (!isNaN(parsedDate.getTime())) {
          receivedDate = parsedDate
        }
      }
    }

    return {
      legacyThreadId,
      subject,
      sender,
      senderEmail,
      snippet,
      receivedDate,
      gmailUrl
    }
  } catch (error) {
    console.error('[PolarTask] Failed to extract email data:', error)
    return null
  }
}

/**
 * Get the current Gmail account number from URL
 * @returns Account number string (e.g., "0", "1")
 */
export function getGmailAccountNumber(): string {
  return window.location.pathname.match(/\/mail\/u\/(\d+)\//)?.[1] || '0'
}
