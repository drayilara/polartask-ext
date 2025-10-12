// @ts-nocheck
import { useMemo, useState, useId } from "react";

// PolarTask Dashboard – v3.2 (JS build)
// Fix: removed TypeScript-only type parameters in useState and props to avoid
// "Did not expect a type annotation here" errors in non-TS environments.
// Also includes tiny dev tests so we catch regressions early.
export default function PolarTaskDashboardV32() {
  const [query, setQuery] = useState("");
  const [view, setView] = useState("team"); // "team" | "mine"
  const [project, setProject] = useState("Sample");
  const [data, setData] = useState(demoBoard());
  const [filters, setFilters] = useState([]); // example: { key, label, value }

  const filtered = useMemo(() => filterBoard(data, { query, view }), [data, query, view]);
  const projects = ["Sample", "Agency", "Website", "Mobile", "Research", "Marketing"];

  // run smoke tests once
  runDevTests();

  return (
    <div className="w-full min-h-[640px] bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-40 backdrop-blur supports-[backdrop-filter]:bg-white/70 bg-white border-b border-slate-200">
        <div className="mx-auto max-w-6xl px-4 py-3 grid grid-cols-[auto_1fr_auto] items-center gap-3">
          <h1 className="text-lg font-semibold text-slate-900">Dashboard</h1>
          <ActionBar query={query} onQuery={setQuery} />
          <button className="rounded-2xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform">Invite Member</button>
        </div>

        {/* Projects (left) + View switcher (right) */}
        <div className="mx-auto max-w-6xl px-4 pb-3 flex items-center gap-3">
          <ProjectStrip value={project} onChange={setProject} items={projects} onAdd={() => console.log("add project")} />
          <div className="ml-auto">
            <ViewSwitcher value={view} onChange={setView} />
          </div>
        </div>
      </header>

      {/* Active filters/search chips */}
      <ActiveFiltersBar
        query={query}
        onClearQuery={() => setQuery("")}
        filters={filters}
        onRemove={(key) => setFilters((prev) => prev.filter((f) => f.key !== key))}
        onClearAll={() => { setFilters([]); setQuery(""); }}
      />

      {/* Board */}
      <main className="mx-auto max-w-6xl px-4 py-4">
        <Board columns={filtered.columns} onAdd={(status) => addCard(status, setData)} />
      </main>

      {/* Motion helpers */}
      <style>{`
        :root { --motion-d1: 120ms; --motion-d2: 180ms; --motion-d3: 220ms; --ease-standard: cubic-bezier(0.2,0.8,0.2,1); --ease-springy: cubic-bezier(0.34,1.56,0.64,1); }
        @keyframes card-in { 0%{opacity:0; transform: translateY(6px);} 100%{opacity:1; transform: translateY(0);} }
        .animate-card-in{ animation: card-in var(--motion-d2) var(--ease-standard) both; }
        .no-scrollbar::-webkit-scrollbar{ display:none; }
      `}</style>
    </div>
  );
}

/* ---------- Header Pieces ---------- */
function ActiveFiltersBar({ query, onClearQuery, filters, onRemove, onClearAll }) {
  const hasAny = query.trim().length > 0 || filters.length > 0;
  if (!hasAny) return null;
  return (
    <div className="mx-auto max-w-6xl px-4 pt-2">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar rounded-2xl border border-slate-200 bg-white px-2 py-2 shadow-sm">
        {query.trim().length > 0 && (
          <Chip onRemove={onClearQuery} icon={<Magnifier size={14} />}>{query}</Chip>
        )}
        {filters.map((f) => (
          <Chip key={f.key} onRemove={() => onRemove(f.key)}>{f.label}: {f.value}</Chip>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <button onClick={onClearAll} className="text-xs text-slate-600 hover:text-slate-800 underline underline-offset-2">Clear all</button>
        </div>
      </div>
    </div>
  );
}

function Chip({ children, onRemove, icon }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 ring-1 ring-slate-200 text-[12px] text-slate-700 px-2 py-1 whitespace-nowrap">
      {icon}
      {children}
      <button onClick={onRemove} className="ml-1 grid place-items-center rounded-md p-0.5 text-slate-500 hover:bg-white/60" aria-label="Remove">×</button>
    </span>
  );
}

function ActionBar({ query, onQuery }) {
  return (
    <div className="flex items-center justify-end gap-2">
      <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 focus-within:ring-2 focus-within:ring-indigo-400 min-w-[260px]">
        <Magnifier size={20} />
        <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Find anything…" className="bg-transparent outline-none text-sm w-full" />
      </label>
      <ButtonGhost icon={<Funnel />}>Filters</ButtonGhost>
      <ButtonGhost icon={<ChatBubble />}>Give Feedback</ButtonGhost>
      <IconButton ariaLabel="Settings"><Cog /></IconButton>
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

/* Project strip: bounded to ~3 visible chips; horizontal scroll for overflow; + with tooltip inside border */
function ProjectStrip({ value, onChange, items, onAdd }) {
  const widthStyle = { width: "calc(128px * 3 + 8px * 2 + 40px)" }; // ~3 chips + gaps + plus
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

/* ---------- Board ---------- */
function Board({ columns, onAdd }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {columns.map((col) => (
        <section key={col.id} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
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
              {col.cards.map((card) => (
                <li key={card.id} className="animate-card-in">
                  <TaskCard card={card} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

function TaskCard({ card }) {
  const id = useId();
  return (
    <article className="group rounded-2xl border border-slate-200 bg-white p-3 shadow-sm hover:shadow-md transition-[box-shadow,transform] duration-[var(--motion-d1)] ease-[var(--ease-standard)] will-change-transform">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`h-5 w-1.5 rounded-full ${priorityStrip(card.priority)}`} />
          <h3 id={`${id}-title`} className="text-sm font-medium text-slate-900 truncate">{card.title}</h3>
        </div>
        <button className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400" aria-label="More actions">
          <KebabIcon />
        </button>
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

/* ---------- Primitives ---------- */
function Badge({ children, accent, muted = false }) {
  const base = "px-2 py-0.5 rounded-full text-[11px] ring-1";
  if (muted) return <span className={`${base} bg-slate-100 text-slate-700 ring-slate-200`}>{children}</span>;
  if (accent === "indigo") return <span className={`${base} bg-indigo-50 text-indigo-700 ring-indigo-200`}>{children}</span>;
  if (accent === "amber") return <span className={`${base} bg-amber-50 text-amber-700 ring-amber-200`}>{children}</span>;
  if (accent === "rose") return <span className={`${base} bg-rose-50 text-rose-700 ring-rose-200`}>{children}</span>;
  return <span className={`${base} bg-slate-100 text-slate-700 ring-slate-200`}>{children}</span>;
}

function Meta({ icon, label }) {
  return <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5">{icon} {label}</span>;
}

function Avatar({ initials, alt, size = 20 }) {
  const dim = `${size}px`;
  return (
    <div className="grid place-items-center rounded-full bg-slate-100 text-[11px] text-slate-700 ring-2 ring-slate-200" style={{ width: dim, height: dim }} role="img" aria-label={alt} title={alt}>
      {initials}
    </div>
  );
}

/* ---------- Icons ---------- */
function Magnifier({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-slate-500">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
      <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function Funnel() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M3 6h18l-7 8v4l-4 2v-6L3 6z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function ChatBubble() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M21 12a7 7 0 0 1-7 7H8l-4 3v-5a7 7 0 1 1 17-5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function Cog() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 2h4l.8 2.4 2.4.8 1.8-1.2 2.8 2.8-1.2 1.8.8 2.4 2.4.8v4l-2.4.8-.8 2.4 1.2 1.8-2.8 2.8-1.8-1.2-2.4.8L14 22h-4l-.8-2.4-2.4-.8-1.8 1.2L2 17.2 3.2 15.4 2.4 13 0 12V8l2.4-.8.8-2.4L2 3.2 4.8.4 6.6 1.6 9 0l1 .2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
function CalendarMini() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="5" width="16" height="15" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 3v4M16 3v4M4 9h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
function PaperclipIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M21 12.5 12.5 21a5 5 0 0 1-7.07-7.07l9-9a3.5 3.5 0 1 1 4.95 4.95l-9 9a2 2 0 1 1-2.83-2.83L15 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function LinkIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 13a5 5 0 0 1 0-7l1.5-1.5a5 5 0 1 1 7 7L17 12m-4 2a5 5 0 0 0 7 0L20.5 12a5 5 0 0 0-7-7L12 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function KebabIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="5" r="1.6" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <circle cx="12" cy="19" r="1.6" fill="currentColor" />
    </svg>
  );
}

/* ---------- Data + helpers ---------- */
function cap(s){ return s.slice(0,1).toUpperCase()+s.slice(1); }
function priorityStrip(p) { if (p === "high") return "bg-rose-400"; if (p === "normal") return "bg-indigo-400"; return "bg-slate-300"; }

function filterBoard(board, opts) {
  const q = (opts.query || "").trim().toLowerCase();
  const mine = opts.view === "mine";
  return {
    columns: board.columns.map((c) => ({
      ...c,
      cards: c.cards.filter((card) => {
        const matchesQ = !q || (card.title + " " + (card.description || "")).toLowerCase().includes(q);
        const matchesMine = !mine || (card.assignees && card.assignees.some((a) => a.initials === "SA"));
        return matchesQ && matchesMine;
      }),
    })),
  };
}

function addCard(status, setData) {
  setData((prev) => ({
    columns: prev.columns.map((c) =>
      c.status === status
        ? {
            ...c,
            cards: [
              { id: Date.now(), title: "New task", description: "", priority: "normal", status, due: null, attachments: 0, links: 0, assignees: [{ initials: "SA", name: "You" }] },
              ...c.cards,
            ],
          }
        : c
    ),
  }));
}

function demoBoard() {
  return {
    columns: [
      { id: "todo", title: "Not Started", status: "todo", cards: [
        { id: 1, title: "Created by 2", description: "gjhgjgkgjg", priority: "high", status: "todo", due: "2025-10-31", attachments: 1, links: 0, assignees: [{ initials: "SA", name: "Sodiq Ayilara" }] },
        { id: 2, title: "Another task", description: "", priority: "normal", status: "todo", due: "2025-10-12", attachments: 0, links: 2, assignees: [{ initials: "SA", name: "Sodiq Ayilara" }] },
      ]},
      { id: "doing", title: "In Progress", status: "doing", cards: [] },
      { id: "done", title: "Done", status: "done", cards: [
        { id: 3, title: "A new task", description: "Here is some description", priority: "normal", status: "done", due: "2025-10-07", attachments: 0, links: 0, assignees: [{ initials: "SA", name: "Sodiq Ayilara" }, { initials: "S", name: "Sam" }] },
      ]},
    ],
  };
}

/* ---------- Minimal dev tests ---------- */
function runDevTests(){
  try {
    console.assert(cap("high") === "High", "cap() should capitalize first letter");
    const board = demoBoard();
    const resQ = filterBoard(board, { query: "another", view: "team" });
    const countQ = resQ.columns.reduce((n,c)=>n+c.cards.length,0);
    console.assert(countQ === 1, `search filter expected 1 card, got ${countQ}`);
    const resMine = filterBoard(board, { query: "", view: "mine" });
    const countMine = resMine.columns.reduce((n,c)=>n+c.cards.length,0);
    console.assert(countMine >= 1, "mine filter should keep at least one card with initials SA");
  } catch (e) { console.warn("Dev tests failed:", e); }
}
