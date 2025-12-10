// RichTextDisplay.tsx
// Renders HTML content or plain text for display with optional image lightbox support

import { useState, useMemo, useCallback } from "react"
import { sanitizeHtml, isHtmlEmpty } from "~/utils/richTextHelpers"
import { extractAllImageUrlsFromHtml } from "~/utils/imageCleanup"
import ImageLightbox from "./ImageLightbox"

type RichTextDisplayProps = {
  html?: string
  plainText?: string
  className?: string
  lineClamp?: 1 | 2 | 3
  enableLightbox?: boolean
  stripImages?: boolean
}

export default function RichTextDisplay({
  html,
  plainText,
  className = "",
  lineClamp,
  enableLightbox = false,
  stripImages = false
}: RichTextDisplayProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)

  // Extract all images from HTML for lightbox navigation (only when enabled)
  const images = useMemo(() => enableLightbox ? extractAllImageUrlsFromHtml(html) : [], [html, enableLightbox])

  // Compute display content
  const displayHtml = useMemo(() => {
    // Prefer HTML if available and non-empty
    if (html && !isHtmlEmpty(html)) {
      let result = sanitizeHtml(html)
      // Strip images if requested (used when showing first image separately)
      if (stripImages) {
        result = result.replace(/<img[^>]*>/gi, '')
      }
      return result
    }

    // Fall back to plain text
    if (plainText) {
      // Escape HTML entities and convert newlines to <br>
      const escaped = plainText
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;")
        .replace(/\n/g, "<br>")

      return `<p>${escaped}</p>`
    }

    return ""
  }, [html, plainText, stripImages])

  // Handle clicks on the display area to open lightbox for images
  const handleClick = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    if (target.tagName === "IMG") {
      const src = target.getAttribute("src")
      if (src) {
        const index = images.indexOf(src)
        if (index >= 0) {
          setLightboxIndex(index)
          setLightboxOpen(true)
        }
      }
    }
  }, [images])

  // Don't render anything if empty
  if (!displayHtml) {
    return null
  }

  // Build class names
  const lineClampClass = lineClamp ? `line-clamp-${lineClamp}` : ""
  const lightboxClass = enableLightbox ? "lightbox-enabled" : ""
  const fullClassName = `rich-text-display ${lineClampClass} ${lightboxClass} ${className}`.trim()

  return (
    <>
      <div
        onClick={enableLightbox ? handleClick : undefined}
        className={fullClassName}
        dangerouslySetInnerHTML={{ __html: displayHtml }}
      />

      {enableLightbox && images.length > 0 && (
        <ImageLightbox
          images={images}
          initialIndex={lightboxIndex}
          open={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </>
  )
}
