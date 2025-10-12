// @ts-nocheck
import { useEffect, useMemo, useRef, useState, useId } from "react";

// PolarTask – Dashboard (light, Elevated) • V5.1
// Fixes: syntax error (unmatched brace near getCardTitle), makes same‑column reorder work both directions,
// removes fragile operators, adds lightweight tests for reordering + title lookup.
// Tailwind‑only. Plain JS for maximum compatibility.
export default function PolarTaskDashboardV5() {
  const [query, setQuery] = useState("");
  const [view, setView] = useState("team"); // "team" | "mine"
  const [project, setProject] = useState("Sample");
  const [data, setData] = useState(demoBoard());

  // completion toast state
  const [toast, setToast] = useState(null); // { id, title, from, to }
  const [bursts, setBursts] = useState([]); // [{ id, x, y }]

  const filtered = useMemo(() => filterBoard(data, { query, view }), [data, query, view]);
  const projects = ["Sample", "Agency", "Website", "Mobile", "Research", "Marketing"]; 

  const addBurst = (x, y) => {
    const id = Math.random().toString(36).slice(2);
    setBursts(b => [...b, { id, x, y }]);
    setTimeout(() => setBursts(b => b.filter(it => it.id !== id)), 800);
  };

  const moveCardAcross = ({ cardId, from, to, dropPoint, toIndex = 0 }) => {
    setData(prev => {
      const next = { columns: prev.columns.map(c => ({ ...c, cards: [...c.cards] })) };
      const fromCol = next.columns.find(c => c.status === from);
      const toCol = next.columns.find(c => c.status === to);
      const idx = fromCol.cards.findIndex(c => c.id === cardId);
      if (idx === -1) return prev;
      const [card] = fromCol.cards.splice(idx, 1);
      card.status = to;
      // bound the index
      const insertAt = Math.max(0, Math.min(toIndex, toCol.cards.length));
      toCol.cards.splice(insertAt, 0, card);
      return next;
    });

    if (to === "done") {
      addBurst(dropPoint?.x ?? 0, dropPoint?.y ?? 0);
      setToast({ id: cardId, title: getCardTitle(data, cardId) || "Task", from, to });
    }
  };

  // Same‑column reorder: IMPORTANT — overIndex is computed from a list that excludes the dragged card,
  // so we insert at toIndex directly (no downward adjustment).
  const reorderWithin = ({ cardId, inCol, fromIndex, toIndex }) => {
    if (fromIndex === toIndex) return;
    setData(prev => {
      const next = { columns: prev.columns.map(c => ({ ...c, cards: [...c.cards] })) };
      const col = next.columns.find(c => c.status === inCol);
      const curIndex = col.cards.findIndex(c => c.id === cardId);
      if (curIndex === -1) return prev;
      const [card] = col.cards.splice(curIndex, 1);
      const insertAt = Math.max(0, Math.min(toIndex, col.cards.length));
      col.cards.splice(insertAt, 0, card);
      return next;
    });
  };

  const undo = () => {
    if (!toast) return;
    const { id, from, to } = toast;
    setData(prev => {
      const next = { columns: prev.columns.map(c => ({ ...c, cards: [...c.cards] })) };
      const fromCol = next.columns.find(c => c.status === to);
      const toCol = next.columns.find(c => c.status === from);
      const idx = fromCol.cards.findIndex(c => c.id === id);
      if (idx === -1) return prev;
      const [card] = fromCol.cards.splice(idx, 1);
      card.status = from;
      toCol.cards = [card, ...toCol.cards];
      return next;
    });
    setToast(null);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Lightweight tests (dev only)
  useEffect(() => {
    // reorder within: up
    const arr1 = ["a","b","c","d"]; const r1 = reorderWithinArray(arr1, 3, 1).join("");
    console.assert(r1 === "adbc", "reorder up failed: expected adbc, got", r1);
    // reorder within: down
    const arr2 = ["a","b","c","d"]; const r2 = reorderWithinArray(arr2, 1, 3).join("");
    console.assert(r2 === "acbd", "reorder down failed: expected acbd, got", r2);
    // getCardTitle
    const title = getCardTitle(demoBoard(), 3);
    console.assert(title === "A new task", "getCardTitle failed");
  }, []);

  return (
    <div className="w-full min-h-[640px] bg-slate-50 relative">
      {/* Header */}
      <header className="sticky top-0 z-40 backdrop-blur supports-[backdrop-filter]:bg-white/70 bg-white border-b border-slate-200">
        <div className="mx-auto max-w-6xl px-4 py-3 grid grid-cols-[auto_1fr_auto] items-center gap-3">
          <h1 className="text-lg font-semibold text-slate-900">Dashboard</h1>
          <ActionBar query={query} onQuery={setQuery} />
          <button className="rounded-2xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform">Invite Member</button>
        </div>
        <div className="mx-auto max-w-6xl px-4 pb-3 flex items-center gap-3">
          <ProjectStrip value={project} onChange={setProject} items={projects} onAdd={() => console.log("add project")} />
          <div className="ml-auto">
            <ViewSwitcher value={view} onChange={setView} />
          </div>
        </div>
      </header>

      {/* Board with drag & drop + reorder */}
      <main className="mx-auto max-w-6xl px-4 py-4">
        <Board
          columns={filtered.columns}
          onAdd={(status) => addCard(status, setData)}
          onMoveAcross={moveCardAcross}
          onReorder={reorderWithin}
        />
      </main>

      {/* Toast (R4) */}
      {toast && (
        <div className="fixed left-4 bottom-4 z-40">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg animate-toast-in">
            <span className="grid place-items-center size-6 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
              <CheckMini />
            </span>
            <div className="text-slate-800">
              Marked <span className="font-medium">{toast.title}</span> as done
            </div>
            <button onClick={undo} className="ml-2 text-indigo-700 hover:underline underline-offset-2">Undo</button>
          </div>
        </div>
      )}

      {/* Bursts */}
      {bursts.map(b => <CompletionBurst key={b.id} x={b.x} y={b.y} />)}

      {/* Local motion helpers */}
      <style>{`
        :root { --motion-d1: 120ms; --motion-d2: 180ms; --motion-d3: 220ms; --ease-standard: cubic-bezier(0.2,0.8,0.2,1); --ease-emphasized: cubic-bezier(0.2,0.8,0,1); --ease-springy: cubic-bezier(0.34,1.56,0.64,1); }
        @keyframes card-in { 0%{opacity:0; transform: translateY(6px);} 100%{opacity:1; transform: translateY(0);} }
        .animate-card-in{ animation: card-in var(--motion-d2) var(--ease-standard) both; }
        .no-scrollbar::-webkit-scrollbar{ display:none; }
        /* Toast */
        @keyframes toast-in { 0%{ opacity:0; transform: translateY(6px);} 100%{ opacity:1; transform: translateY(0);} }
        .animate-toast-in{ animation: toast-in var(--motion-d2) var(--ease-emphasized) both; }
        /* Completion pulse */
        @keyframes ring-pop { 0%{ transform: scale(0.9); opacity: 0; } 50%{opacity:1;} 100%{ transform: scale(1.08); opacity: 0; } }
        @keyframes tick-pop { 0%{ transform: scale(0.85); opacity: 0; } 100%{ transform: scale(1); opacity: 1; } }
      `}</style>
    </div>
  );
}

/* ---------- Header Pieces ---------- */
function ActionBar({ query, onQuery }) {
  return (
    <div className="flex items-center justify-end gap-2">
      <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 focus-within:ring-2 focus-within:ring-indigo-400 min-w-[260px]">
        <Magnifier size={20} />
        <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Find anything…" className="bg-transparent outline-none text-sm w-full" />
      </label>
      <ButtonGhost icon={<Funnel />}>Filters</ButtonGhost>
      <ButtonGhost icon={<ChatBubble />}>Give Feedback</ButtonGhost>
      <IconButton ariaLabel="Settings"><Cog/></IconButton>
    </div>
  );
}

function ViewSwitcher({ value, onChange }) {
  const thumbX = value === "team" ? "translateX(0%)" : "translateX(100%)";
  return (
    <div className="inline-flex items-center">
      <div className="relative grid grid-cols-2 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm w-[230px]" role="tablist" aria-label="View switcher">
        <div aria-hidden className="pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-slate-100 shadow-[inset_0_0_0_1px_rgba(148,163,184,0.35)]" style={{ transform: thumbX, transitionProperty: "transform", transitionTimingFunction: "var(--ease-springy)", transitionDuration: "var(--motion-d3)" }} />
        <button role="tab" aria-selected={value === "team"} onClick={() => onChange("team")} className={`relative z-10 h-8 px-3 text-sm rounded-xl transition-colors whitespace-nowrap ${value === "team" ? "text-slate-900" : "text-slate-600 hover:text-slate-800"}`}>Team</button>
        <button role="tab" aria-selected={value === "mine"} onClick={() => onChange("mine")} className={`relative z-10 h-8 px-2 text-sm rounded-xl transition-colors whitespace-nowrap flex items-center gap-1 ${value === "mine" ? "text-indigo-700" : "text-slate-600 hover:text-slate-800"}`}>
          <Avatar initials="SA" alt="You" size={18} />
          <span className="whitespace-nowrap">My Tasks</span>
        </button>
      </div>
    </div>
  );
}

/* Project strip */
function ProjectStrip({ value, onChange, items, onAdd }) {
  const widthStyle = { width: "calc(128px * 3 + 8px * 2 + 40px)" };
  return (
    <div className="relative flex items-center gap-2">
      <div className="relative" style={widthStyle}>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pr-10 border-r border-slate-200">
          {items.map((it) => (
            <button key={it} onClick={() => onChange(it)} className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-sm shadow-sm transition-colors whitespace-nowrap ${value === it ? "bg-indigo-50 text-indigo-700 border-indigo-200" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
              {it}
            </button>
          ))}
          <Tooltip label="Add Project">
            <button onClick={onAdd} className="group size-8 grid place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform">
              <span className="text-lg leading-none">+</span>
            </button>
          </Tooltip>
        </div>
        <div className="pointer-events-none absolute right-0 top-0 h-full w-8 bg-gradient-to-l from-white to-transparent" />
      </div>
    </div>
  );
}

function Tooltip({ label, children }) {
  const id = useId();
  return (
    <div className="group relative inline-block">
      <div aria-describedby={id} className="inline-block">{children}</div>
      <div role="tooltip" id={id} className="pointer-events-none absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity duration-[var(--motion-d1)] ease-[var(--ease-standard)]">{label}</div>
    </div>
  );
}

function ButtonGhost({ children, icon }) {
  return (
    <button className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform">{icon} {children}</button>
  );
}
function IconButton({ children, ariaLabel }) {
  return (
    <button aria-label={ariaLabel} className="grid place-items-center rounded-2xl border border-slate-200 bg-white size-10 text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform">{children}</button>
  );
}

/* ---------- Board + Drag & Drop + Reorder ---------- */
function Board({ columns, onAdd, onMoveAcross, onReorder }) {
  const colRefs = useRef({});
  const cardRefs = useRef({}); // { status: { id: element } }
  const [drag, setDrag] = useState(null); // { card, from, originIndex, x,y, dx,dy, over, overIndex, h }

  // util: compute which index the pointer sits over in a column
  const indexAt = (status, y) => {
    const mapForStatus = cardRefs.current[status] || {};
    const entries = Object.entries(mapForStatus);
    if (!entries.length) return 0;
    // sort by DOM position (top)
    const withTop = entries.map(([id, el]) => ({ id: id, top: el.getBoundingClientRect().top, el }));
    withTop.sort((a, b) => a.top - b.top);
    for (let i = 0; i < withTop.length; i++) {
      const r = withTop[i].el.getBoundingClientRect();
      const mid = r.top + r.height / 2;
      if (y < mid) return i;
    }
    return withTop.length;
  };

  useEffect(() => {
    const onMoveWin = (e) => {
      if (!drag) return;
      const x = e.clientX || (e.touches && e.touches[0]?.clientX);
      const y = e.clientY || (e.touches && e.touches[0]?.clientY);
      if (x == null) return;
      // which column are we over?
      let over = drag.over;
      for (const key of Object.keys(colRefs.current)) {
        const rect = colRefs.current[key] && colRefs.current[key].getBoundingClientRect ? colRefs.current[key].getBoundingClientRect() : null;
        if (!rect) continue;
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) { over = key; break; }
      }
      let overIndex = drag.overIndex;
      if (over) overIndex = indexAt(over, y);
      setDrag(d => d ? { ...d, x, y, over, overIndex } : d);
    };
    const onUpWin = () => {
      if (!drag) return;
      const to = drag.over || drag.from;
      const id = drag.card.id;
      const dropPoint = { x: drag.x, y: drag.y };
      const toIndex = drag.overIndex ?? 0;
      const sameColumn = to === drag.from;
      const fromIndex = drag.originIndex;
      setDrag(null);
      document.body.style.cursor = "";
      if (sameColumn) onReorder && onReorder({ cardId: id, inCol: to, fromIndex, toIndex });
      else onMoveAcross && onMoveAcross({ cardId: id, from: drag.from, to, dropPoint, toIndex });
    };
    if (drag) {
      window.addEventListener("pointermove", onMoveWin, { passive: true });
      window.addEventListener("pointerup", onUpWin, { passive: true });
      document.body.style.cursor = "grabbing";
    }
    return () => {
      window.removeEventListener("pointermove", onMoveWin);
      window.removeEventListener("pointerup", onUpWin);
      if (!drag) document.body.style.cursor = "";
    };
  }, [drag, onMoveAcross, onReorder]);

  const startDrag = (e, card, from, originIndex) => {
    if (e.button !== 0) return; // left click only
    if (e.target.closest("button,input,textarea,a,label")) return;
    const x = e.clientX, y = e.clientY;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = x - rect.left; const dy = y - rect.top;
    const h = rect.height;
    setDrag({ card, from, originIndex, x, y, dx, dy, over: from, overIndex: originIndex, h });
  };

  // helper for assigning card refs
  const setCardRef = (status, id, el) => {
    if (!cardRefs.current[status]) cardRefs.current[status] = {};
    if (!el) delete cardRefs.current[status][id]; else cardRefs.current[status][id] = el;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative select-none">
      {columns.map((col) => {
        const isOver = drag && drag.over === col.status;
        return (
          <section key={col.id} ref={el => (colRefs.current[col.status] = el)} className={`rounded-2xl border bg-white p-3 shadow-sm border-slate-200 transition-colors ${isOver ? "ring-2 ring-indigo-300/60" : ""}`}>
            <header className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">{col.title}</h2>
                <span className="text-xs text-slate-500">{col.cards.length}</span>
              </div>
              <button onClick={() => onAdd(col.status)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400" aria-label={`Add to ${col.title}`}>+</button>
            </header>

            {col.cards.length === 0 ? (
              <div className="h-[200px] grid place-items-center text-sm text-slate-400 bg-slate-50 rounded-xl border border-dashed">No tasks yet</div>
            ) : (
              <ul className="space-y-2">
                {col.cards.map((card, idx) => {
                  const isDraggedCard = drag && drag.card.id === card.id && drag.from === col.status;
                  const shouldShowPlaceholder = isOver && drag && drag.overIndex === idx;
                  return (
                    <div key={`wrap-${card.id}`} className="contents">
                      {shouldShowPlaceholder && (
                        <li key={`ph-${card.id}`} className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40" style={{ height: (drag && drag.h) || 72 }} />
                      )}
                      {!isDraggedCard && (
                        <li key={card.id} ref={(el) => setCardRef(col.status, card.id, el)} className="animate-card-in">
                          <TaskCard card={card} onPointerDown={(e) => startDrag(e, card, col.status, idx)} />
                        </li>
                      )}
                    </div>
                  );
                })}
                {/* Placeholder at end */}
                {isOver && drag && drag.overIndex === col.cards.length && (
                  <li key={`end-ph-${col.id}`} className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40" style={{ height: (drag && drag.h) || 72 }} />
                )}
              </ul>
            )}
          </section>
        );
      })}

      {/* Drag ghost */}
      {drag && (
        <div style={{ position: "fixed", left: drag.x - drag.dx, top: drag.y - drag.dy, width: 320, pointerEvents: "none", zIndex: 50, transform: "translateZ(0) scale(1.01)" }} className="shadow-[0_10px_24px_rgba(0,0,0,0.10)]">
          <TaskCard card={drag.card} ghost />
        </div>
      )}
    </div>
  );
}

function TaskCard({ card, onPointerDown, ghost }) {
  const id = useId();
  return (
    <article onPointerDown={onPointerDown} className={`group rounded-2xl border bg-white p-3 shadow-sm hover:shadow-md transition-[box-shadow,transform] duration-[var(--motion-d1)] ease-[var(--ease-standard)] will-change-transform ${ghost ? "opacity-90 scale-[1.01] border-slate-300" : "border-slate-200"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-5 w-1.5 rounded-full ${priorityStrip(card.priority)}`} />
          <h3 id={`${id}-title`} className="text-sm font-medium text-slate-900 truncate">{card.title}</h3>
        </div>
        <button className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400" aria-label="More actions"><KebabIcon/></button>
      </div>
      {card.description && <p className="text-[12px] text-slate-600 mt-1">{card.description}</p>}
      <div className="mt-2 flex items-center flex-wrap gap-2 text-[12px] text-slate-600">
        <Badge muted>{cap(card.priority)}</Badge>
        {card.due && <Meta icon={<CalendarMini />} label={card.due} />}
        {card.attachments ? <Meta icon={<PaperclipIcon />} label={String(card.attachments)} /> : null}
        {card.links ? <Meta icon={<LinkIcon />} label={String(card.links)} /> : null}
        <span className="ml-auto inline-flex items-center gap-1">
          {card.assignees?.map((a) => (
            <Avatar key={a.initials} initials={a.initials} alt={a.name} size={24} />
          ))}
        </span>
      </div>
    </article>
  );
}

/* Completion burst (subtle, workplace‑friendly) */
function CompletionBurst({ x, y }) {
  const size = 40; // px
  const left = x - size / 2;
  const top = y - size / 2;
  return (
    <div className="pointer-events-none fixed z-40" style={{ left, top, width: size, height: size }}>
      <div className="absolute inset-0 rounded-full border border-emerald-400/60" style={{ animation: "ring-pop var(--motion-d3) var(--ease-emphasized) both" }} />
      <div className="absolute inset-0 grid place-items-center">
        <span className="grid place-items-center size-7 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" style={{ animation: "tick-pop var(--motion-d2) var(--ease-emphasized) both" }}>
          <CheckMini />
        </span>
      </div>
    </div>
  );
}

/* ---------- Primitives ---------- */
function Badge({ children, accent, muted = false }) {
  const base = "px-2 py-0.5 rounded-full text-[11px] ring-1";
  if (muted) return <span className={`${base} bg-slate-100 text-slate-700 ring-slate-200`}>{children}</span>;
  if (accent === "indigo") return <span className={`${base} bg-indigo-50 text-indigo-700 ring-indigo-200`}>{children}</span>;
  if (accent === "amber") return <span className={`${base} bg-amber-50 text-amber-700 ring-amber-200`}>{children}</span>;
  if (accent === "rose") return <span className={`${base} bg-rose-50 text-rose-700 ring-rose-200`}>{children}</span>;
  return <span className={`${base} bg-slate-100 text-slate-700 ring-slate-200`}>{children}</span>;
}
function Meta({ icon, label }) { return <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5">{icon} {label}</span>; }
function Avatar({ initials, alt, size = 20 }) { const dim = `${size}px`; return (<div className="grid place-items-center rounded-full bg-slate-100 text-[11px] text-slate-700 ring-2 ring-slate-200" style={{ width: dim, height: dim }} role="img" aria-label={alt} title={alt}>{initials}</div>); }

/* ---------- Icons ---------- */
function Magnifier({ size = 16 }) { return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-slate-500"><circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" /><path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>); }
function Funnel(){return (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3 6h18l-7 8v4l-4 2v-6L3 6z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)}
function ChatBubble(){return (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M21 12a7 7 0 0 1-7 7H8l-4 3v-5a7 7 0 1 1 17-5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)}
function Cog(){return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10 2h4l.8 2.4 2.4.8 1.8-1.2 2.8 2.8-1.2 1.8.8 2.4 2.4.8v4l-2.4.8-.8 2.4 1.2 1.8-2.8 2.8-1.8-1.2-2.4.8L14 22h-4l-.8-2.4-2.4-.8-1.8 1.2L2 17.2 3.2 15.4 2.4 13 0 12V8l2.4-.8.8-2.4L2 3.2 4.8.4 6.6 1.6 9 0l1 .2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6"/></svg>)}
function CalendarMini(){return (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="5" width="16" height="15" rx="2" stroke="currentColor" strokeWidth="1.6"/><path d="M8 3v4M16 3v4M4 9h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>)}
function PaperclipIcon(){return (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M21 12.5 12.5 21a5 5 0 0 1-7.07-7.07l9-9a3.5 3.5 0 1 1 4.95 4.95l-9 9a2 2 0 1 1-2.83-2.83L15 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)}
function LinkIcon(){return (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10 13a5 5 0 0 1 0-7l1.5-1.5a5 5 0 1 1 7 7L17 12m-4 2a5 5 0 0 0 7 0L20.5 12a5 5 0 0 0-7-7L12 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)}
function KebabIcon(){return (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>)}
function CheckMini(){return (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>)}

/* ---------- Data + helpers ---------- */
function cap(s){ return s.slice(0, 1).toUpperCase() + s.slice(1); }
function priorityStrip(p) { if (p === "high") return "bg-rose-400"; if (p === "normal") return "bg-indigo-400"; return "bg-slate-300"; }
function filterBoard(board, opts) {
  const q = (opts.query || "").trim().toLowerCase();
  const mine = opts.view === "mine";
  return { columns: board.columns.map((c) => ({ ...c, cards: c.cards.filter((card) => { const matchesQ = !q || (card.title + " " + (card.description || "")).toLowerCase().includes(q); const matchesMine = !mine || (card.assignees && card.assignees.some((a) => a.initials === "SA")); return matchesQ && matchesMine; }), })) };
}
function addCard(status, setData) {
  setData((prev) => ({ columns: prev.columns.map((c) => c.status === status ? { ...c, cards: [ { id: Date.now(), title: "New task", description: "", priority: "normal", status, due: null, attachments: 0, links: 0, assignees: [{ initials: "SA", name: "You" }] }, ...c.cards, ], } : c), }));
}
function demoBoard() {
  return { columns: [ { id: "todo", title: "Not Started", status: "todo", cards: [ { id: 1, title: "Created by 2", description: "gjhgjgkgjg", priority: "high", status: "todo", due: "2025-10-31", attachments: 1, links: 0, assignees: [{ initials: "SA", name: "Sodiq Ayilara" }] }, { id: 2, title: "Another task", description: "", priority: "normal", status: "todo", due: "2025-10-12", attachments: 0, links: 2, assignees: [{ initials: "SA", name: "Sodiq Ayilara" }] }, ], }, { id: "doing", title: "In Progress", status: "doing", cards: [] }, { id: "done", title: "Done", status: "done", cards: [ { id: 3, title: "A new task", description: "Here is some description", priority: "normal", status: "done", due: "2025-10-07", attachments: 0, links: 0, assignees: [{ initials: "SA", name: "Sodiq Ayilara" }, { initials: "S", name: "Sam" }] }, ], }, ], };
}
function getCardTitle(board, id){
  for (const c of board.columns){
    const f = c.cards.find(x => x.id === id);
    if (f) return f.title;
  }
  return null;
}

// Pure helper used by tests
function reorderWithinArray(arr, fromIndex, toIndex){
  const copy = arr.slice();
  const [item] = copy.splice(fromIndex, 1);
  const at = Math.max(0, Math.min(toIndex, copy.length));
  copy.splice(at, 0, item);
  return copy;
}
