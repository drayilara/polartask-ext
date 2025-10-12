import { useEffect, useRef, useState } from "react";

// Accessible light-mode dropdown menu. No libs. Tailwind-only.
export default function PolarTaskDropdownDemo() {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const items = [
    { id: "rename", label: "Rename", kbd: "R", icon: "✎" },
    { id: "duplicate", label: "Duplicate", kbd: "D", icon: "⧉" },
    { id: "move", label: "Move to…", kbd: "M", icon: "⇢" },
    { id: "divider", label: "", kbd: "", icon: "" },
    { id: "delete", label: "Delete", kbd: "⌫", icon: "🗑", danger: true },
  ];

  const toggle = () => setOpen(v => !v);
  const close = () => {
    setOpen(false);
    setActiveIndex(-1);
    btnRef.current?.focus();
  };

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !btnRef.current?.contains(t)) close();
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const enabled = items.filter(i => i.id !== "divider");
      if (e.key === "Escape") return void close();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex(i => (i + 1) % enabled.length);
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex(i => (i - 1 + enabled.length) % enabled.length);
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const item = enabled[Math.max(0, activeIndex)];
        if (item) handleAction(item.id);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, activeIndex]);

  const handleAction = (id: string) => {
    // Demo handler
    alert(`Action: ${id}`);
    close();
  };

  const menuId = "pt-dropdown-menu";

  return (
    <div className="w-full max-w-xl mx-auto p-6 bg-slate-50 min-h-[260px]">
      {/* Demo header card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-indigo-50 grid place-items-center">
            <span className="text-indigo-600 text-lg">⋮</span>
          </div>
          <h2 className="text-slate-900 font-semibold">Dropdown Demo</h2>
        </div>
        <div className="relative">
          <button
            ref={btnRef}
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={toggle}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400"
          >
            Actions
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M7 10l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>

          {open && (
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label="Actions"
              className="absolute right-0 mt-2 w-56 origin-top-right rounded-2xl border border-slate-200 bg-white shadow-lg focus:outline-none"
            >
              <div className="py-1">
                {items.map((item, idx) => item.id === "divider" ? (
                  <div key={idx} className="my-1 border-t border-slate-200" />
                ) : (
                  <button
                    key={item.id}
                    role="menuitem"
                    onMouseEnter={() => setActiveIndex(items.filter(i=>i.id!=="divider").findIndex(i=>i.id===item.id))}
                    onClick={() => handleAction(item.id)}
                    className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between gap-3 ${
                      activeIndex !== -1 && items.filter(i=>i.id!=="divider")[activeIndex]?.id === item.id
                        ? "bg-indigo-50 text-slate-900"
                        : "text-slate-700 hover:bg-slate-50"
                    } ${item.danger ? "text-rose-600 hover:bg-rose-50" : ""}`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span aria-hidden className="w-5 text-center">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    <kbd className="text-xs text-slate-500">{item.kbd}</kbd>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 text-xs text-slate-500 text-center">Dropdown • light • radius(16) • keyboard ↑/↓, Enter, Esc • outside click</div>
    </div>
  );
}
