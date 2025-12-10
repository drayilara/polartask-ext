// richTextHelpers.ts
// Utility functions for rich text handling (HTML-based for Tiptap)

/**
 * Check if HTML content is effectively empty
 * Tiptap empty state is "<p></p>" or just whitespace
 */
export function isHtmlEmpty(html?: string): boolean {
  if (!html) return true

  // Remove HTML tags and check if there's any content
  const textContent = html.replace(/<[^>]*>/g, '').trim()
  return textContent === ''
}

/**
 * Extract plain text from HTML for previews and search
 */
export function getPlainTextFromHtml(html?: string, maxLength?: number): string {
  if (!html) return ''

  // Create a temporary element to parse HTML
  const temp = document.createElement('div')
  temp.innerHTML = html

  // Get text content
  let text = temp.textContent || temp.innerText || ''

  // Normalize whitespace
  text = text.trim().replace(/\s+/g, ' ')

  if (maxLength && text.length > maxLength) {
    return text.substring(0, maxLength).trim() + '...'
  }

  return text
}

/**
 * Simple HTML sanitization for XSS protection
 * Removes script tags and event handlers
 * Preserves safe attributes like class, data-*, style (for mentions etc)
 */
export function sanitizeHtml(html: string): string {
  if (!html) return ''

  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '')
    .replace(/javascript:/gi, '')
}

/**
 * Check if content has rich text (not just plain text wrapped in <p>)
 */
export function hasRichFormatting(html?: string): boolean {
  if (!html) return false

  // Check for formatting tags beyond just <p>
  const formattingTags = /<(strong|em|u|s|a|h[1-6]|ul|ol|li|blockquote|code|pre)/i
  return formattingTags.test(html)
}

// Legacy exports for backward compatibility during migration
// These can be removed once all Delta references are updated

export type DeltaOp = {
  insert: string | Record<string, unknown>
  attributes?: Record<string, unknown>
  delete?: number
  retain?: number
}

export type DeltaObject = {
  ops: DeltaOp[]
}

/**
 * @deprecated Use isHtmlEmpty instead
 */
export function isRichTextDescription(descriptionDelta?: DeltaObject): boolean {
  return !!descriptionDelta?.ops && descriptionDelta.ops.length > 0
}

/**
 * @deprecated Use isHtmlEmpty instead
 */
export function isDeltaEmpty(delta?: DeltaObject): boolean {
  if (!delta?.ops?.length) return true

  if (delta.ops.length === 1) {
    const op = delta.ops[0]
    if (typeof op.insert === 'string' && op.insert.trim() === '') {
      return true
    }
  }

  const allWhitespace = delta.ops.every(op => {
    if (typeof op.insert === 'string') {
      return op.insert.trim() === ''
    }
    return false
  })

  return allWhitespace
}

/**
 * @deprecated Use getPlainTextFromHtml instead
 */
export function getPlainTextPreview(delta?: DeltaObject, maxLength?: number): string {
  if (!delta?.ops?.length) return ''

  let text = ''
  for (const op of delta.ops) {
    if (typeof op.insert === 'string') {
      text += op.insert
    } else if (typeof op.insert === 'object') {
      text += ' '
    }
  }

  text = text.trim().replace(/\s+/g, ' ')

  if (maxLength && text.length > maxLength) {
    return text.substring(0, maxLength).trim() + '...'
  }

  return text
}

/**
 * Convert Quill Delta format to HTML for backward compatibility
 * Used to migrate existing descriptions stored in Delta format
 */
export function deltaToHtml(delta?: DeltaObject): string {
  if (!delta?.ops?.length) return ''

  let html = ''
  for (const op of delta.ops) {
    if (typeof op.insert === 'string') {
      let text = op.insert
        // Escape HTML entities
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')

      // Apply formatting attributes
      if (op.attributes?.bold) text = `<strong>${text}</strong>`
      if (op.attributes?.italic) text = `<em>${text}</em>`
      if (op.attributes?.underline) text = `<u>${text}</u>`
      if (op.attributes?.strike) text = `<s>${text}</s>`
      if (op.attributes?.link) text = `<a href="${op.attributes.link}">${text}</a>`
      if (op.attributes?.code) text = `<code>${text}</code>`

      // Handle block-level attributes (headers, lists, blockquote)
      if (op.attributes?.header) {
        const level = op.attributes.header
        text = `<h${level}>${text}</h${level}>`
      }
      if (op.attributes?.blockquote) {
        text = `<blockquote>${text}</blockquote>`
      }

      // Handle newlines - convert to paragraph breaks
      text = text.replace(/\n/g, '</p><p>')
      html += text
    }
  }

  // Wrap in paragraph tags and clean up empty ones
  if (html) {
    html = `<p>${html}</p>`
    html = html.replace(/<p><\/p>/g, '')
    // Clean up trailing empty paragraph from final newline
    html = html.replace(/<p>$/, '')
  }

  return html
}

/**
 * @deprecated No longer needed
 */
export function plainTextToDelta(text: string): DeltaObject {
  if (!text) {
    return { ops: [{ insert: '\n' }] }
  }
  return { ops: [{ insert: text + '\n' }] }
}

/**
 * @deprecated Use getPlainTextFromHtml and hasRichFormatting instead
 */
export function getDescriptionDisplay(
  descriptionDelta?: DeltaObject,
  description?: string
): { type: 'delta' | 'plain'; content: string } {
  // Always return plain type now since we're moving to HTML
  return {
    type: 'plain',
    content: description || ''
  }
}
