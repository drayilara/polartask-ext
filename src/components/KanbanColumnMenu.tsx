// KanbanColumnMenu.tsx
import { useState, useRef, useEffect } from "react"
import { MoreVertical, Edit2, Trash2, Star } from "lucide-react"
import { motion } from "~/utils/designTokens"
import type { TaskStatus } from "~/utils/db"

type KanbanColumnMenuProps = {
  status: TaskStatus
  statusLabel: string
  isCompletionState: boolean
  onRename: () => void
  onToggleCompletion: () => void
  onDelete: () => void
  isAdmin: boolean
}

export default function KanbanColumnMenu({
  status,
  statusLabel,
  isCompletionState,
  onRename,
  onToggleCompletion,
  onDelete,
  isAdmin
}: KanbanColumnMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Click outside to close
  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [isOpen])

  // Escape to close
  useEffect(() => {
    if (!isOpen) return

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false)
      }
    }

    document.addEventListener("keydown", handleEscape)
    return () => document.removeEventListener("keydown", handleEscape)
  }, [isOpen])

  if (!isAdmin) return null

  return (
    <div className="relative">
      {/* Menu Trigger Button */}
      <button
        ref={buttonRef}
        onClick={() => setIsOpen(!isOpen)}
        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-all"
        style={{
          transition: `opacity ${motion.duration.d1} ${motion.easing.standard}`
        }}
        aria-label="Column options"
      >
        <MoreVertical className="w-3.5 h-3.5" />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          ref={menuRef}
          className="absolute right-0 top-full mt-1 w-[200px] bg-white rounded-xl shadow-elev-2 border border-slate-200 py-1 z-[100]"
          style={{
            animation: `fade-in ${motion.duration.d1} ${motion.easing.standard}`
          }}
        >
          {/* Rename Option */}
          <button
            onClick={() => {
              onRename()
              setIsOpen(false)
            }}
            className="w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
          >
            <Edit2 className="w-4 h-4 text-slate-500" />
            <span>Rename column</span>
          </button>

          {/* Toggle Completion State */}
          <button
            onClick={() => {
              onToggleCompletion()
              setIsOpen(false)
            }}
            className="w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
          >
            <Star className={`w-4 h-4 ${isCompletionState ? "text-amber-500 fill-current" : "text-slate-500"}`} />
            <span>{isCompletionState ? "Unmark completion state" : "Mark as completion state"}</span>
          </button>

          {/* Divider */}
          <div className="my-1 h-px bg-slate-200" />

          {/* Delete Option */}
          <button
            onClick={() => {
              onDelete()
              setIsOpen(false)
            }}
            className="w-full px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete column</span>
          </button>
        </div>
      )}
    </div>
  )
}
