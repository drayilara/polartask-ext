// MentionList.tsx
// Dropdown suggestion component for Tiptap mention extension

import { forwardRef, useEffect, useImperativeHandle, useState } from "react"
import type { MentionSuggestion } from "~/types/comments"

export type MentionListProps = {
  items: MentionSuggestion[]
  command: (item: { id: string; label: string }) => void
}

export type MentionListRef = {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean
}

const MentionList = forwardRef<MentionListRef, MentionListProps>(
  ({ items, command }, ref) => {
    const [selectedIndex, setSelectedIndex] = useState(0)

    const selectItem = (index: number) => {
      const item = items[index]
      if (item) {
        command({ id: item.userId, label: item.displayName })
      }
    }

    const upHandler = () => {
      setSelectedIndex((selectedIndex + items.length - 1) % items.length)
    }

    const downHandler = () => {
      setSelectedIndex((selectedIndex + 1) % items.length)
    }

    const enterHandler = () => {
      selectItem(selectedIndex)
    }

    useEffect(() => {
      setSelectedIndex(0)
    }, [items])

    useImperativeHandle(ref, () => ({
      onKeyDown: ({ event }: { event: KeyboardEvent }) => {
        if (event.key === "ArrowUp") {
          upHandler()
          return true
        }

        if (event.key === "ArrowDown") {
          downHandler()
          return true
        }

        if (event.key === "Enter") {
          enterHandler()
          return true
        }

        return false
      },
    }))

    if (items.length === 0) {
      return (
        <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3 text-sm text-slate-500">
          No members found
        </div>
      )
    }

    return (
      <div className="bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-64 overflow-y-auto">
        {items.map((item, index) => (
          <button
            key={item.userId}
            onClick={() => selectItem(index)}
            className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${
              index === selectedIndex
                ? "bg-indigo-50 text-indigo-900"
                : "hover:bg-slate-50 text-slate-700"
            }`}
          >
            {/* Avatar */}
            {item.photoURL ? (
              <img
                src={item.photoURL}
                alt={item.displayName}
                className="w-8 h-8 rounded-full object-cover flex-shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-indigo-500 text-white flex items-center justify-center text-sm font-medium flex-shrink-0">
                {(item.displayName || item.email || "U").charAt(0).toUpperCase()}
              </div>
            )}

            {/* Name and email */}
            <div className="flex-1 min-w-0">
              <div className="font-medium text-sm truncate">
                {item.displayName || item.email}
              </div>
              {item.displayName && item.email && (
                <div className="text-xs text-slate-500 truncate">
                  {item.email}
                </div>
              )}
            </div>
          </button>
        ))}
      </div>
    )
  }
)

MentionList.displayName = "MentionList"

export default MentionList
