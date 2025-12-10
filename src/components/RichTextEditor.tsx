// RichTextEditor.tsx
// Tiptap-based rich text editor with @mention support, image uploads, and lightbox

import { useEditor, EditorContent, ReactNodeViewRenderer } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Underline from "@tiptap/extension-underline"
import Link from "@tiptap/extension-link"
import Placeholder from "@tiptap/extension-placeholder"
import Mention from "@tiptap/extension-mention"
import Image from "@tiptap/extension-image"
import Youtube from "@tiptap/extension-youtube"
import TaskList from "@tiptap/extension-task-list"
import TaskItem from "@tiptap/extension-task-item"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import MentionList, { type MentionListRef } from "./MentionList"
import MentionNodeView from "./MentionNodeView"
import ImageLightbox from "./ImageLightbox"
import { useImageUpload } from "~/hooks/useImageUpload"
import { extractAllImageUrlsFromHtml } from "~/utils/imageCleanup"
import type { MentionSuggestion, MentionData } from "~/types/comments"
import { EmojiPicker } from "@ferrucc-io/emoji-picker"
import { Smile, Youtube as YoutubeIcon, Code, ListChecks, List, ListOrdered, Heading1, Heading2, Heading3, Bold, Italic, Underline as UnderlineIcon } from "lucide-react"
import { useShadowRoot } from "~/context/ShadowRootContext"

type RichTextEditorProps = {
  value?: string // HTML string
  onChange: (html: string, plainText: string, mentions: MentionData[]) => void
  placeholder?: string
  className?: string
  minHeight?: string
  members?: MentionSuggestion[] // Workspace members for mention suggestions
  workspaceId?: string // Required for image uploads
}

// Toolbar button component
function ToolbarButton({
  onClick,
  isActive,
  disabled,
  children,
  title
}: {
  onClick: () => void
  isActive?: boolean
  disabled?: boolean
  children: React.ReactNode
  title: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`p-1.5 rounded hover:bg-slate-100 transition-colors ${
        isActive ? "bg-indigo-100 text-indigo-600" : "text-slate-600"
      } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
    >
      {children}
    </button>
  )
}

// Toolbar separator
function ToolbarSeparator() {
  return <div className="w-px h-5 bg-slate-200 mx-1" />
}

// Extract mentions from editor JSON content
function extractMentionsFromEditor(editor: any): MentionData[] {
  const mentions: MentionData[] = []
  const seen = new Set<string>()

  const json = editor.getJSON()

  function traverse(node: any) {
    if (node.type === "mention" && node.attrs) {
      const userId = node.attrs.id
      const displayName = node.attrs.label
      if (userId && displayName && !seen.has(userId)) {
        seen.add(userId)
        mentions.push({ userId, displayName })
      }
    }
    if (node.content) {
      node.content.forEach(traverse)
    }
  }

  traverse(json)
  return mentions
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Add more context...",
  className = "",
  minHeight = "200px",
  members = [],
  workspaceId
}: RichTextEditorProps) {
  // Use ref to store members so suggestion doesn't need to be recreated
  // This prevents editor from being recreated when members array reference changes
  const membersRef = useRef(members)
  membersRef.current = members

  // Image upload hook - use larger size for description images
  const { upload, uploading } = useImageUpload(1200)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Lightbox state - single object to avoid race conditions
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null)

  // State for mention dropdown (replaces tippy.js)
  const [mentionState, setMentionState] = useState<{
    isOpen: boolean
    items: MentionSuggestion[]
    command: ((item: { id: string; label: string }) => void) | null
    position: { top: number; left: number }
  }>({
    isOpen: false,
    items: [],
    command: null,
    position: { top: 0, left: 0 }
  })
  const mentionListRef = useRef<MentionListRef>(null)
  const editorContainerRef = useRef<HTMLDivElement>(null)

  // Emoji picker state
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const emojiPickerRef = useRef<HTMLDivElement>(null)
  const emojiButtonRef = useRef<HTMLButtonElement>(null)
  const shadowRoot = useShadowRoot()

  // Create suggestion configuration - only created once
  const suggestion = useMemo(() => ({
    items: ({ query }: { query: string }) => {
      const lowerQuery = query.toLowerCase()
      return membersRef.current
        .filter((member) => {
          const name = (member.displayName || "").toLowerCase()
          const email = (member.email || "").toLowerCase()
          return name.includes(lowerQuery) || email.includes(lowerQuery)
        })
        .slice(0, 5)
    },
    render: () => ({
      onStart: (props: any) => {
        if (!props.clientRect) return
        const rect = props.clientRect()
        const containerRect = editorContainerRef.current?.getBoundingClientRect()
        setMentionState({
          isOpen: true,
          items: props.items,
          command: props.command,
          position: {
            top: rect.bottom - (containerRect?.top ?? 0) + 4,
            left: rect.left - (containerRect?.left ?? 0)
          }
        })
      },

      onUpdate: (props: any) => {
        if (!props.clientRect) return
        const rect = props.clientRect()
        const containerRect = editorContainerRef.current?.getBoundingClientRect()
        setMentionState(prev => ({
          ...prev,
          items: props.items,
          position: {
            top: rect.bottom - (containerRect?.top ?? 0) + 4,
            left: rect.left - (containerRect?.left ?? 0)
          }
        }))
      },

      onKeyDown: (props: any) => {
        if (props.event.key === "Escape") {
          setMentionState(prev => ({ ...prev, isOpen: false }))
          return true
        }
        return mentionListRef.current?.onKeyDown(props) ?? false
      },

      onExit: () => {
        setMentionState(prev => ({ ...prev, isOpen: false, command: null }))
      }
    }),
  }), [])  // Empty deps - never recreate suggestion config

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3]
        }
      }),
      TaskList,
      TaskItem.configure({
        nested: true
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-indigo-600 underline"
        }
      }),
      Placeholder.configure({
        placeholder
      }),
      Image.configure({
        inline: false,
        allowBase64: false, // Only allow URLs (Firebase Storage)
        HTMLAttributes: {
          class: "rich-text-image"
        }
      }),
      Youtube.configure({
        controls: true,
        nocookie: true, // Privacy-enhanced mode
        allowFullscreen: true,
        HTMLAttributes: {
          class: "rich-text-youtube"
        }
      }),
      Mention.extend({
        addNodeView() {
          return ReactNodeViewRenderer(MentionNodeView, {
            as: "span",
          })
        },
        // Tell Tiptap how to parse saved HTML back into mention nodes
        parseHTML() {
          return [
            {
              tag: 'span[data-mention-id]',
              getAttrs: (element) => {
                const el = element as HTMLElement
                const id = el.getAttribute('data-mention-id')
                // Get label from data attribute or extract from text (remove @ prefix)
                let label = el.getAttribute('data-mention-label')
                if (!label) {
                  const text = el.textContent || ''
                  label = text.startsWith('@') ? text.slice(1).trim() : text.trim()
                }
                return { id, label }
              },
            },
          ]
        },
      }).configure({
        HTMLAttributes: {
          class: "mention"
        },
        suggestion,
        renderText({ node }) {
          return `@${node.attrs.label} `
        },
        renderHTML({ options, node }) {
          return [
            "span",
            {
              class: options.HTMLAttributes?.class,
              "data-mention-id": node.attrs.id,
              "data-mention-label": node.attrs.label,
              style: "margin-right: 2px;"
            },
            `@${node.attrs.label}`
          ]
        }
      })
    ],
    content: value || "",
    onUpdate: ({ editor }) => {
      const html = editor.getHTML()
      const plainText = editor.getText()
      const mentions = extractMentionsFromEditor(editor)
      onChange(html, plainText, mentions)
    },
    editorProps: {
      attributes: {
        class: "outline-none h-full px-3 py-2"
      }
    }
  })  // No dependency array - editor created once

  // Update content when value prop changes externally
  useEffect(() => {
    if (editor) {
      const currentContent = editor.getHTML()
      const newContent = value || ""
      // Always sync content, including clearing when value is empty/undefined
      if (newContent !== currentContent) {
        editor.commands.setContent(newContent, { emitUpdate: false })
      }
    }
  }, [editor, value])

  // Handle link insertion
  const setLink = useCallback(() => {
    if (!editor) return

    const previousUrl = editor.getAttributes("link").href
    const url = window.prompt("Enter URL:", previousUrl || "https://")

    if (url === null) return // Cancelled

    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run()
      return
    }

    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run()
  }, [editor])

  // Handle image upload
  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !workspaceId || !editor) return

    try {
      const filename = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
      const path = `workspaces/${workspaceId}/assets/${filename}`
      const downloadURL = await upload(file, path)

      // Insert image into editor at current cursor position
      editor.chain().focus().setImage({ src: downloadURL }).run()
    } catch (error) {
      console.error("Image upload failed:", error)
    }

    // Reset input so same file can be uploaded again
    e.target.value = ""
  }, [editor, workspaceId, upload])

  // Handle click on images to open lightbox
  const handleEditorClick = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    if (target.tagName === "IMG") {
      e.preventDefault()
      e.stopPropagation()

      const src = target.getAttribute("src")
      if (src && editor) {
        // Extract all current images from editor HTML
        const html = editor.getHTML()
        const images = extractAllImageUrlsFromHtml(html)

        if (images.length > 0) {
          // Try exact match first, then fall back to base URL match (without query params)
          let index = images.indexOf(src)

          if (index === -1) {
            // Extract base URL (before ?) for comparison
            const getBaseUrl = (url: string) => url.split('?')[0]
            const clickedBase = getBaseUrl(src)
            index = images.findIndex(img => getBaseUrl(img) === clickedBase)
          }

          // Single atomic state update with all lightbox data
          setLightbox({ images, index: index >= 0 ? index : 0 })
        }
      }
    }
  }, [editor])

  // Emoji picker click-outside handler
  useEffect(() => {
    if (!showEmojiPicker) return
    const eventTarget = shadowRoot || document

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(target) &&
          emojiButtonRef.current && !emojiButtonRef.current.contains(target)) {
        setShowEmojiPicker(false)
      }
    }

    const timeoutId = setTimeout(() => {
      eventTarget.addEventListener('mousedown', handleClickOutside as EventListener)
    }, 10)

    return () => {
      clearTimeout(timeoutId)
      eventTarget.removeEventListener('mousedown', handleClickOutside as EventListener)
    }
  }, [showEmojiPicker, shadowRoot])

  // Handle emoji selection - insert at cursor
  const handleEmojiSelect = useCallback((emoji: string) => {
    if (!editor) return
    editor.chain().focus().insertContent(emoji).run()
    setShowEmojiPicker(false)
  }, [editor])

  // Handle YouTube video insertion
  const addYoutubeVideo = useCallback(() => {
    if (!editor) return

    const url = window.prompt("Enter YouTube URL:")
    if (!url) return

    // Validate that it's a YouTube URL
    const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/
    if (!youtubeRegex.test(url)) {
      window.alert("Please enter a valid YouTube URL")
      return
    }

    editor.commands.setYoutubeVideo({
      src: url,
      width: 640,
      height: 360
    })
  }, [editor])

  if (!editor) {
    return null
  }

  return (
    <div ref={editorContainerRef} className={`rich-text-editor border border-slate-300 rounded-xl overflow-hidden bg-white relative ${className}`}>
      {/* Toolbar */}
      <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-slate-200 bg-slate-50">
        {/* Text formatting */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          isActive={editor.isActive("bold")}
          title="Bold (Cmd+B)"
        >
          <Bold className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          isActive={editor.isActive("italic")}
          title="Italic (Cmd+I)"
        >
          <Italic className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          isActive={editor.isActive("underline")}
          title="Underline (Cmd+U)"
        >
          <UnderlineIcon className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarSeparator />

        {/* Lists */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          isActive={editor.isActive("bulletList")}
          title="Bullet List"
        >
          <List className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          isActive={editor.isActive("orderedList")}
          title="Numbered List"
        >
          <ListOrdered className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleTaskList().run()}
          isActive={editor.isActive("taskList")}
          title="Checklist (Cmd+Shift+9)"
        >
          <ListChecks className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarSeparator />

        {/* Headings */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          isActive={editor.isActive("heading", { level: 1 })}
          title="Heading 1"
        >
          <Heading1 className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          isActive={editor.isActive("heading", { level: 2 })}
          title="Heading 2"
        >
          <Heading2 className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          isActive={editor.isActive("heading", { level: 3 })}
          title="Heading 3"
        >
          <Heading3 className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarSeparator />

        {/* Link & Blockquote */}
        <ToolbarButton
          onClick={setLink}
          isActive={editor.isActive("link")}
          title="Add Link"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
          </svg>
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          isActive={editor.isActive("blockquote")}
          title="Blockquote"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          isActive={editor.isActive("codeBlock")}
          title="Code Block"
        >
          <Code className="w-4 h-4" />
        </ToolbarButton>

        {/* Emoji picker */}
        <div className="relative">
          <button
            ref={emojiButtonRef}
            type="button"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            title="Insert Emoji"
            className={`p-1.5 rounded hover:bg-slate-100 transition-colors ${
              showEmojiPicker ? "bg-indigo-100 text-indigo-600" : "text-slate-600"
            }`}
          >
            <Smile className="w-4 h-4" />
          </button>

          {showEmojiPicker && (
            <div
              ref={emojiPickerRef}
              className="absolute top-full left-1/2 -translate-x-1/2 mt-1 z-50"
            >
              <EmojiPicker
                onEmojiSelect={handleEmojiSelect}
                emojiSize={32}
                emojisPerRow={8}
              >
                <EmojiPicker.Header>
                  <EmojiPicker.Input placeholder="Search emoji..." />
                </EmojiPicker.Header>
                <EmojiPicker.Group>
                  <EmojiPicker.List />
                </EmojiPicker.Group>
              </EmojiPicker>
            </div>
          )}
        </div>

        {/* Image upload - only show if workspaceId is provided */}
        {workspaceId && (
          <>
            <ToolbarSeparator />
            <ToolbarButton
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              title="Insert Image"
            >
              {uploading ? (
                <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              )}
            </ToolbarButton>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageUpload}
              className="hidden"
            />
          </>
        )}

        {/* YouTube video */}
        <ToolbarButton
          onClick={addYoutubeVideo}
          title="Insert YouTube Video"
        >
          <YoutubeIcon className="w-4 h-4" />
        </ToolbarButton>

        <ToolbarSeparator />

        {/* Mention hint */}
        <span className="text-xs text-slate-400 ml-2">Type @ to mention</span>
      </div>

      {/* Editor content */}
      <div
        style={{ height: minHeight }}
        className="overflow-y-auto"
        onClick={handleEditorClick}
      >
        <EditorContent editor={editor} className="prose prose-sm max-w-none h-full" />
      </div>

      {/* Mention dropdown - positioned absolutely within container */}
      {mentionState.isOpen && mentionState.items.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: mentionState.position.top,
            left: mentionState.position.left,
            zIndex: 50
          }}
        >
          <MentionList
            ref={mentionListRef}
            items={mentionState.items}
            command={(item) => {
              mentionState.command?.(item)
              setMentionState(prev => ({ ...prev, isOpen: false }))
            }}
          />
        </div>
      )}

      {/* Image lightbox - only render when lightbox state exists */}
      {lightbox && (
        <ImageLightbox
          key={`lightbox-${lightbox.index}`}
          images={lightbox.images}
          initialIndex={lightbox.index}
          open={true}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  )
}
