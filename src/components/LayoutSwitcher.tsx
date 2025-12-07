import { LayoutGrid, List } from "lucide-react"

type LayoutSwitcherProps = {
  value: "grid" | "list"
  onChange: (mode: "grid" | "list") => void
}

export default function LayoutSwitcher({ value, onChange }: LayoutSwitcherProps) {
  // Animated thumb position: grid=0%, list=100%
  const thumbX = value === "grid" ? "translateX(0%)" : "translateX(100%)"

  return (
    <div
      className="relative grid grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 shadow-sm w-[76px]"
      role="tablist"
      aria-label="Layout switcher"
    >
      {/* Animated thumb */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-slate-100 shadow-[inset_0_0_0_1px_rgba(148,163,184,0.35)]"
        style={{
          transform: thumbX,
          transitionProperty: "transform",
          transitionTimingFunction: "var(--ease-springy)",
          transitionDuration: "var(--motion-d3)"
        }}
      />

      {/* Grid button */}
      <button
        role="tab"
        aria-selected={value === "grid"}
        onClick={() => onChange("grid")}
        className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-lg transition-colors ${
          value === "grid" ? "text-indigo-700" : "text-slate-500 hover:text-slate-700"
        }`}
        aria-label="Grid view"
      >
        <LayoutGrid className="w-[18px] h-[18px]" />
      </button>

      {/* List button */}
      <button
        role="tab"
        aria-selected={value === "list"}
        onClick={() => onChange("list")}
        className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-lg transition-colors ${
          value === "list" ? "text-indigo-700" : "text-slate-500 hover:text-slate-700"
        }`}
        aria-label="List view"
      >
        <List className="w-[18px] h-[18px]" />
      </button>
    </div>
  )
}
