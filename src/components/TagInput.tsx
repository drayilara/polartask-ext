// TagInput.tsx
// Tag input component with color picker and autocomplete

import { useState, useRef, useEffect, useCallback } from "react"
import { HexColorPicker } from "react-colorful"
import { useShadowRoot } from "~/context/ShadowRootContext"
import type { TagWithColor, TagColor } from "~/types/tags"
import { TAG_COLORS, getTagColorByHash, createCustomColor } from "~/utils/tagColors"

// react-colorful CSS styles (inlined for Shadow DOM compatibility)
const colorPickerStyles = `
.react-colorful {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 200px;
  height: 200px;
  user-select: none;
  cursor: default;
}

.react-colorful__saturation {
  position: relative;
  flex-grow: 1;
  border-color: transparent;
  border-bottom: 12px solid #000;
  border-radius: 8px 8px 0 0;
  background-image: linear-gradient(to top, #000, rgba(0, 0, 0, 0)),
    linear-gradient(to right, #fff, rgba(255, 255, 255, 0));
}

.react-colorful__pointer-fill,
.react-colorful__alpha-gradient {
  content: "";
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  border-radius: inherit;
}

.react-colorful__pointer {
  position: absolute;
  z-index: 1;
  box-sizing: border-box;
  width: 28px;
  height: 28px;
  transform: translate(-50%, -50%);
  background-color: #fff;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.react-colorful__interactive {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  border-radius: inherit;
  outline: none;
  touch-action: none;
}

.react-colorful__saturation-pointer {
  z-index: 3;
}

.react-colorful__hue,
.react-colorful__alpha {
  position: relative;
  height: 24px;
  border-radius: 0 0 8px 8px;
}

.react-colorful__hue {
  background: linear-gradient(
    to right,
    #f00 0%,
    #ff0 17%,
    #0f0 33%,
    #0ff 50%,
    #00f 67%,
    #f0f 83%,
    #f00 100%
  );
}

.react-colorful__last-control {
  border-radius: 0 0 8px 8px;
}

.react-colorful__alpha {
  background-color: #fff;
  background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill-opacity=".05"><rect x="8" width="8" height="8"/><rect y="8" width="8" height="8"/></svg>');
}

.react-colorful__alpha-gradient {
  background: linear-gradient(to right, rgba(255, 255, 255, 0), currentColor);
}

.react-colorful__hue-pointer,
.react-colorful__alpha-pointer {
  z-index: 2;
  top: 50%;
  width: 28px;
  height: 28px;
}
`

type TagInputProps = {
  tags: string[]
  onChange: (tags: string[]) => void
  availableTags: TagWithColor[]
  workspaceId: string
  userId: string
  onTagColorChange?: (tagName: string, colorKey: string) => void
  placeholder?: string
}

// Individual tag with color dot and remove button
function Tag({
  name,
  color,
  onRemove,
  onColorChange,
  isColorPickerOpen,
  onToggleColorPicker,
  isWorkspaceTag
}: {
  name: string
  color: TagColor
  onRemove: () => void
  onColorChange: (color: TagColor) => void
  isColorPickerOpen: boolean
  onToggleColorPicker: () => void
  isWorkspaceTag: boolean
}) {
  const [showCustomPicker, setShowCustomPicker] = useState(false)

  const tagContent = (
    <div
      className="inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-lg border transition-all duration-150"
      style={{
        backgroundColor: color.bgHex,
        color: color.textHex,
        borderColor: color.borderHex
      }}
    >
        {/* Color dot - clickable only for non-workspace tags */}
        {isWorkspaceTag ? (
          <span
            className="w-3 h-3 rounded-full ring-1 ring-white shadow-sm"
            style={{ backgroundColor: color.hex }}
          />
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleColorPicker()
            }}
            className="w-3 h-3 rounded-full hover:scale-125 transition-transform cursor-pointer ring-1 ring-white shadow-sm"
            style={{ backgroundColor: color.hex }}
            title="Click to change color"
          />
        )}
        <span className="text-xs font-medium">{name}</span>
        {/* Remove button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-black/10 transition-colors"
        >
          <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
    </div>
  )

  return (
    <div className="relative group/tag">
      {tagContent}

      {/* CSS Tooltip for workspace tags */}
      {isWorkspaceTag && (
        <div
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 bg-slate-800 text-white text-[11px] rounded-md whitespace-nowrap opacity-0 invisible group-hover/tag:opacity-100 group-hover/tag:visible transition-all duration-150 pointer-events-none"
          style={{ zIndex: 9999 }}
        >
          Workspace tag - edit in Settings
          {/* Arrow */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800" />
        </div>
      )}

      {/* Color Picker Dropdown - only for non-workspace tags */}
      {isColorPickerOpen && !isWorkspaceTag && (
        <div className="absolute top-full left-0 mt-1 p-3 bg-white rounded-xl shadow-lg border border-slate-200 z-50 min-w-[200px]">
          <p className="text-xs font-semibold text-slate-600 mb-2">Choose color</p>
          <div className="grid grid-cols-4 gap-2 mb-3">
            {TAG_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onColorChange(c)
                }}
                className={`w-7 h-7 rounded-full transition-transform duration-150 ${
                  color.key === c.key
                    ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110'
                    : 'hover:scale-110'
                }`}
                style={{ backgroundColor: c.hex }}
                title={c.name}
              />
            ))}
          </div>
          {/* Custom color picker toggle */}
          <div className="pt-2 border-t border-slate-100">
            {!showCustomPicker ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setShowCustomPicker(true)
                }}
                className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-800 w-full"
              >
                <span className="w-6 h-6 rounded border border-slate-200 bg-gradient-to-br from-red-400 via-green-400 to-blue-400" />
                <span>Custom color...</span>
              </button>
            ) : (
              <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                {/* Inject react-colorful styles for Shadow DOM */}
                <style>{colorPickerStyles}</style>
                <HexColorPicker
                  color={color.hex || '#6366f1'}
                  onChange={(newColor) => {
                    onColorChange(createCustomColor(newColor))
                  }}
                  style={{ width: '100%', height: '120px' }}
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowCustomPicker(false)
                  }}
                  className="mt-2 text-xs text-slate-500 hover:text-slate-700"
                >
                  Back to presets
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function TagInput({
  tags,
  onChange,
  availableTags,
  workspaceId,
  userId,
  onTagColorChange,
  placeholder = "Add tag..."
}: TagInputProps) {
  const [inputValue, setInputValue] = useState("")
  const [isFocused, setIsFocused] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [openColorPicker, setOpenColorPicker] = useState<string | null>(null)
  const [selectedIndex, setSelectedIndex] = useState(0)

  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const shadowRoot = useShadowRoot()

  // Get color for a tag
  const getColorForTag = useCallback((tagName: string): TagColor => {
    const normalized = tagName.toLowerCase().trim()
    const found = availableTags.find(t => t.name === normalized)
    return found?.color || getTagColorByHash(normalized)
  }, [availableTags])

  // Check if a tag is workspace-scoped (not editable from task view)
  const checkIsWorkspaceTag = useCallback((tagName: string): boolean => {
    const normalized = tagName.toLowerCase().trim()
    const found = availableTags.find(t => t.name === normalized)
    return found?.scope === "workspace"
  }, [availableTags])

  // Filter suggestions based on input
  const suggestions = inputValue.trim()
    ? availableTags
        .filter(t =>
          t.name.includes(inputValue.toLowerCase().trim()) &&
          !tags.map(tag => tag.toLowerCase()).includes(t.name)
        )
        .slice(0, 5)
    : []

  // Close dropdowns when clicking outside
  useEffect(() => {
    if (!showSuggestions && !openColorPicker) return
    const eventTarget = shadowRoot || document

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (containerRef.current && !containerRef.current.contains(target)) {
        setShowSuggestions(false)
        setOpenColorPicker(null)
      }
    }

    const timeoutId = setTimeout(() => {
      eventTarget.addEventListener('mousedown', handleClickOutside as EventListener)
    }, 10)

    return () => {
      clearTimeout(timeoutId)
      eventTarget.removeEventListener('mousedown', handleClickOutside as EventListener)
    }
  }, [showSuggestions, openColorPicker, shadowRoot])

  // Reset selected index when suggestions change
  useEffect(() => {
    setSelectedIndex(0)
  }, [suggestions.length])

  const addTag = useCallback((tagToAdd?: string) => {
    const tag = (tagToAdd || inputValue).trim().toLowerCase()
    if (!tag) return
    if (!tags.map(t => t.toLowerCase()).includes(tag)) {
      onChange([...tags, tag])
    }
    setInputValue("")
    setShowSuggestions(false)
    setSelectedIndex(0)
  }, [inputValue, tags, onChange])

  const removeTag = useCallback((tagToRemove: string) => {
    onChange(tags.filter(t => t.toLowerCase() !== tagToRemove.toLowerCase()))
    setOpenColorPicker(null)
  }, [tags, onChange])

  const handleColorChange = useCallback((tagName: string, color: TagColor) => {
    onTagColorChange?.(tagName.toLowerCase(), color.key)
    // Don't close picker - let user try colors, click outside to close
  }, [onTagColorChange])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault()
      if (suggestions.length > 0 && showSuggestions) {
        addTag(suggestions[selectedIndex].name)
      } else if (inputValue.trim()) {
        addTag()
      }
    } else if (e.key === "Backspace" && !inputValue && tags.length > 0) {
      removeTag(tags[tags.length - 1])
    } else if (e.key === "Escape") {
      setShowSuggestions(false)
      setOpenColorPicker(null)
    } else if (e.key === "ArrowDown" && showSuggestions && suggestions.length > 0) {
      e.preventDefault()
      setSelectedIndex(prev => (prev + 1) % suggestions.length)
    } else if (e.key === "ArrowUp" && showSuggestions && suggestions.length > 0) {
      e.preventDefault()
      setSelectedIndex(prev => (prev - 1 + suggestions.length) % suggestions.length)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <div
        className={`flex flex-wrap gap-1.5 p-2 min-h-[40px] items-center content-start rounded-lg border transition-colors cursor-text ${
          isFocused
            ? 'border-indigo-300 ring-2 ring-indigo-100'
            : 'border-slate-300 hover:border-slate-400'
        } bg-white`}
        onClick={() => {
          inputRef.current?.focus()
          setOpenColorPicker(null)
        }}
      >
        {tags.map((tag) => (
          <Tag
            key={tag}
            name={tag}
            color={getColorForTag(tag)}
            onRemove={() => removeTag(tag)}
            onColorChange={(color) => handleColorChange(tag, color)}
            isColorPickerOpen={openColorPicker === tag}
            onToggleColorPicker={() => setOpenColorPicker(openColorPicker === tag ? null : tag)}
            isWorkspaceTag={checkIsWorkspaceTag(tag)}
          />
        ))}
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value)
            setShowSuggestions(e.target.value.trim().length > 0)
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            setIsFocused(true)
            if (inputValue.trim()) setShowSuggestions(true)
          }}
          onBlur={() => setIsFocused(false)}
          placeholder={tags.length === 0 ? placeholder : ""}
          className="flex-1 min-w-[80px] outline-none text-sm text-slate-700 placeholder-slate-400 bg-transparent"
        />
      </div>

      {/* Autocomplete suggestions */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-lg shadow-lg border border-slate-200 z-50 py-1 max-h-[200px] overflow-y-auto">
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion.name}
              type="button"
              onClick={() => addTag(suggestion.name)}
              className={`w-full px-3 py-1.5 text-left flex items-center gap-2 transition-colors ${
                index === selectedIndex ? 'bg-indigo-50' : 'hover:bg-slate-50'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: suggestion.color.hex }}
              />
              <span className="text-sm text-slate-700">{suggestion.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Create new tag hint */}
      {showSuggestions && inputValue.trim() && suggestions.length === 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-lg shadow-lg border border-slate-200 z-50 p-2">
          <p className="text-xs text-slate-500">
            Press <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-[10px] font-mono">Enter</kbd> to create "{inputValue.trim()}"
          </p>
        </div>
      )}

      {/* Color change hint - only show when non-workspace tags exist */}
      {tags.some(t => !checkIsWorkspaceTag(t)) && !showSuggestions && !openColorPicker && (
        <p className="mt-1.5 text-[11px] text-slate-400 flex items-center gap-1">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
          </svg>
          Click the colored dot to change a tag's color
        </p>
      )}
    </div>
  )
}
