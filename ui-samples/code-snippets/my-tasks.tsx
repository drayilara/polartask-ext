import { useMemo, useState, useId } from "react";

// List layout v2 per spec:
// - Remove Saved filters + Tips
// - Move "Only mine" + "New Task" to just above Summary
// - Clicking a section in SummaryRail filters the main list to ONLY that section
// - Default selected section = "today"
export default function PolarTaskListLayoutV2() {
  const [tasks, setTasks] = useState<Task[]>(demoData());
  const [query, setQuery] = useState("");
  const [showMine, setShowMine] = useState(false);
  const [selected, setSelected] = useState<SectionKey>("today");

  const grouped = useMemo(() => groupBySection(tasks, { query, mine: showMine }), [tasks, query, showMine]);

  return (
    <div className="min-h-[520px] w-full bg-slate-50">
      {/* Sticky header */}
      <header className="sticky top-0 z-40 backdrop-blur supports-[backdrop-filter]:bg-white/70 bg-white border-b border-slate-200">
        <div className="mx-auto max-w-6xl px-4 py-2.5 flex items-center gap-3">
          <h1 className="text-base font-semibold text-slate-900">Tasks</h1>
          <div className="flex-1" />
          {/* Keep search only */}
          <SearchField value={query} onChange={setQuery} placeholder="Search tasks…" />
        </div>
        {/* Quick filters row */}
        <div className="mx-auto max-w-6xl px-4 pb-2">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <QuickChip active={selected==='overdue'} onClick={()=>setSelected('overdue')} icon="⚠️" label="Overdue" />
            <QuickChip active={selected==='today'} onClick={()=>setSelected('today')} icon="📆" label="Today" />
            <QuickChip active={selected==='upcoming'} onClick={()=>setSelected('upcoming')} icon="🕓" label="Upcoming" />
            <QuickChip active={selected==='later'} onClick={()=>setSelected('later')} icon="🗂️" label="Later" />
            <QuickChip active={selected==='nodue'} onClick={()=>setSelected('nodue')} icon="📭" label="No due" />
          </div>
        </div>
      </header>

      {/* Body grid */}
      <div className="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)_260px] gap-4 px-4 pt-4">
        {/* Left: Summary rail */}
        <aside className="hidden lg:block self-start sticky top-[84px]">
          <SummaryRail grouped={grouped} selected={selected} onSelect={setSelected} />
        </aside>

        {/* Main list – render ONLY selected section */}
        <main className="min-w-0">
          <OnlySection id={selected} grouped={grouped} />
        </main>

        {/* Right: Insights rail */}
        <aside className="hidden lg:block self-start sticky top-[84px] space-y-3">
          {/* Moved controls here */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm flex items-center justify-between">
            <ToggleChip label="Only mine" active={showMine} onToggle={() => setShowMine(v=>!v)} />
            <PrimaryCTA>New Task</PrimaryCTA>
          </div>

          <SummaryCard tasks={tasks} grouped={grouped} />
        </aside>
      </div>

      {/* Local motion helpers */}
      <style>{`
        :root { --motion-d1: 120ms; --motion-d2: 180ms; --motion-d3: 220ms; --ease-standard: cubic-bezier(0.2,0.8,0.2,1); }
        @keyframes card-in { 0%{opacity:0; transform: translateY(6px);} 100%{opacity:1; transform: translateY(0);} }
        .animate-card-in{ animation: card-in var(--motion-d2) var(--ease-standard) both; }
        .no-scrollbar::-webkit-scrollbar{ display:none; }
      `}</style>
    </div>
  );
}

/* ---------- Summary rail ---------- */
function SummaryRail({ grouped, selected, onSelect }: { grouped: Grouped; selected: SectionKey; onSelect: (k: SectionKey)=>void }) {
  const items: { id: SectionKey; label: string; count: number }[] = [
    { id: 'overdue', label: 'Overdue', count: grouped.overdue.length },
    { id: 'today', label: 'Today', count: grouped.today.length },
    { id: 'upcoming', label: 'Upcoming', count: grouped.upcoming.length },
    { id: 'later', label: 'Later', count: grouped.later.length },
    { id: 'nodue', label: 'No Due Date', count: grouped.nodue.length },
  ];
  return (
    <nav aria-label="Sections" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
      <ul className="space-y-1">
        {items.map(it => (
          <li key={it.id}>
            <button
              onClick={() => onSelect(it.id)}
              className={`w-full flex items-center justify-between rounded-xl px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 ${selected===it.id? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-50'}`}
            >
              <span>{it.label}</span>
              <span className="text-xs text-slate-500">{it.count}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SummaryCard({ tasks, grouped }: { tasks: Task[]; grouped: Grouped }) {
  const openCount = useMemo(() => tasks.filter(t=>t.status!=="Done").length, [tasks]);
  const doneCount = useMemo(() => tasks.filter(t=>t.status==="Done").length, [tasks]);
  return (
    <Card title="Summary">
      <ul className="text-sm text-slate-700 space-y-1">
        <li className="flex justify-between"><span>Open</span><span>{openCount}</span></li>
        <li className="flex justify-between"><span>Done</span><span>{doneCount}</span></li>
        <li className="flex justify-between"><span>Overdue</span><span>{grouped.overdue.length}</span></li>
      </ul>
    </Card>
  );
}

/* ---------- Main section switch ---------- */
function OnlySection({ id, grouped }: { id: SectionKey; grouped: Grouped }) {
  const map: Record<SectionKey, { title: string; accent: Accent; items: Task[] }> = {
    overdue: { title: 'Overdue', accent: 'rose', items: grouped.overdue },
    today: { title: 'Today', accent: 'slate', items: grouped.today },
    upcoming: { title: 'Upcoming', accent: 'indigo', items: grouped.upcoming },
    later: { title: 'Later', accent: 'amber', items: grouped.later },
    nodue: { title: 'No Due Date', accent: 'slate', items: grouped.nodue },
  };
  const sec = map[id];
  return (
    <Section id={id} title={sec.title} accent={sec.accent} count={sec.items.length}>
      {sec.items.map(t => <TaskRow key={t.id} task={t} />)}
    </Section>
  );
}

/* ---------- Layout primitives ---------- */
function SearchField({ value, onChange, placeholder = "Search" }: { value: string; onChange: (v: string)=>void; placeholder?: string }) {
  return (
    <label className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 focus-within:ring-2 focus-within:ring-indigo-400 min-w-[220px]">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-slate-400"><circle cx="11" cy="11" r="6" stroke="currentColor" strokeWidth="2"/><path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
      <input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} className="bg-transparent outline-none text-sm w-full" />
      <kbd className="text-[10px] text-slate-500 border bg-white px-1.5 py-0.5 rounded-md">⌘ K</kbd>
    </label>
  );
}

function ToggleChip({ label, active, onToggle }: { label: string; active: boolean; onToggle: ()=>void }) {
  return (
    <button onClick={onToggle} className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-sm shadow-sm transition-colors duration-[var(--motion-d1)] ease-[var(--ease-standard)] ${active?"bg-indigo-50 text-indigo-700 border-indigo-200":"bg-white text-slate-700 border-slate-200 hover:bg-slate-50"}`}>
      <span className="size-1.5 rounded-full" style={{ backgroundColor: active?"#4C63D9":"#CBD5E1" }} /> {label}
    </button>
  );
}

function PrimaryCTA({ children }: { children: any }) {
  return (
    <button className="rounded-2xl bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform duration-[var(--motion-d1)] ease-[var(--ease-standard)]">{children}</button>
  );
}

function QuickChip({ icon, label, onClick, active = false }: { icon: any; label: string; onClick: ()=>void; active?: boolean }) {
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm shadow-sm transition-colors duration-[var(--motion-d1)] ease-[var(--ease-standard)] ${active? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}>
      <span aria-hidden>{icon}</span> {label}
    </button>
  );
}

function Card({ title, children }: { title: string; children: any }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900 mb-2">{title}</h3>
      {children}
    </section>
  );
}

/* ---------- Section + Rows ---------- */
function Section({ id, title, count, accent = "slate", children }: any) {
  return (
    <section aria-labelledby={`${id}-title`} className="mb-6">
      {/* sticky section header still present even when single section */}
      <div className="sticky top-[84px] z-10 -mx-1 px-1 py-1.5 bg-slate-50/90 backdrop-blur">
        <header className="flex items-center gap-2">
          <h2 id={`${id}-title`} className={`text-sm font-semibold ${accent === 'rose' ? 'text-rose-600' : accent === 'indigo' ? 'text-indigo-700' : accent === 'amber' ? 'text-amber-600' : 'text-slate-700'}`}>{title}</h2>
          <span className="text-xs text-slate-400">({count})</span>
        </header>
      </div>
      {count === 0 ? (
        <div className="text-sm text-slate-500">No {title.toLowerCase()} tasks</div>
      ) : (
        <ul className="space-y-2">
          {children}
        </ul>
      )}
    </section>
  );
}

function TaskRow({ task }: { task: Task }) {
  const id = useId();
  return (
    <li className="animate-card-in">
      <article
        className="group grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm hover:shadow-md transition-shadow duration-[var(--motion-d1)] ease-[var(--ease-standard)]"
        role="article"
        aria-labelledby={`${id}-title`}
      >
        <label className="h-5 w-5 grid place-items-center">
          <input type="checkbox" className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-400" aria-labelledby={`${id}-title`} />
        </label>
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`size-2.5 rounded-full ${statusDot(task.status)}`} />
            <h3 id={`${id}-title`} className="text-sm font-medium text-slate-900 truncate">{task.title}</h3>
            {task.project && <Badge accent="indigo">{task.project}</Badge>}
          </div>
          {task.description && <p className="text-[12px] text-slate-600 mt-0.5 truncate">{task.description}</p>}
          <div className="mt-1 flex items-center gap-2 text-[12px] text-slate-600">
            <Badge muted>{task.status}</Badge>
            {task.due && <Meta icon={<CalendarMini/>} label={task.due} />}
            {task.attachments ? <Meta icon={<PaperclipIcon/>} label={String(task.attachments)} /> : null}
            {task.links ? <Meta icon={<LinkIcon/>} label={String(task.links)} /> : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {task.assignee && <Avatar initials={task.assignee.initials} alt={task.assignee.name} />}
          <button aria-label="More actions" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400"><KebabIcon/></button>
        </div>
      </article>
    </li>
  );
}

function Badge({ children, accent, muted = false }: { children: any; accent?: "indigo" | "amber" | "rose"; muted?: boolean }) {
  const base = "px-2 py-0.5 rounded-full text-[11px] ring-1";
  if (muted) return <span className={`${base} bg-slate-100 text-slate-700 ring-slate-200`}>{children}</span>;
  if (accent === 'indigo') return <span className={`${base} bg-indigo-50 text-indigo-700 ring-indigo-200`}>{children}</span>;
  if (accent === 'amber') return <span className={`${base} bg-amber-50 text-amber-700 ring-amber-200`}>{children}</span>;
  if (accent === 'rose') return <span className={`${base} bg-rose-50 text-rose-700 ring-rose-200`}>{children}</span>;
  return <span className={`${base} bg-slate-100 text-slate-700 ring-slate-200`}>{children}</span>;
}

function Meta({ icon, label }: { icon: any; label: string }) {
  return <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5">{icon} {label}</span>;
}

function Avatar({ initials, alt }: { initials: string; alt: string }) {
  return <div className="h-7 w-7 rounded-full grid place-items-center text-[11px] font-medium text-slate-700 bg-slate-100 ring-2 ring-slate-200" role="img" aria-label={alt} title={alt}>{initials}</div>;
}

/* ---------- Icons ---------- */
function CalendarMini(){return (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="5" width="16" height="15" rx="2" stroke="currentColor" strokeWidth="1.6"/><path d="M8 3v4M16 3v4M4 9h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>)}
function PaperclipIcon(){return (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M21 12.5 12.5 21a5 5 0 0 1-7.07-7.07l9-9a3.5 3.5 0 1 1 4.95 4.95l-9 9a2 2 0 1 1-2.83-2.83L15 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)}
function LinkIcon(){return (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10 13a5 5 0 0 1 0-7l1.5-1.5a5 5 0 1 1 7 7L17 12m-4 2a5 5 0 0 0 7 0L20.5 12a5 5 0 0 0-7-7L12 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)}
function KebabIcon(){return (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>)}

/* ---------- Helpers + data ---------- */
function statusDot(status: Task["status"]) {
  if (status === "Not Started") return "bg-slate-300";
  if (status === "In Progress") return "bg-indigo-500";
  if (status === "Blocked") return "bg-amber-500";
  if (status === "Done") return "bg-emerald-500";
  return "bg-slate-300";
}

function groupBySection(list: Task[], opts: { query: string; mine: boolean }) {
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0,10);
  const isoToday = iso(today);
  const match = (t: Task) => (
    (!opts.query || (t.title+" "+(t.description||"")) .toLowerCase().includes(opts.query.toLowerCase())) &&
    (!opts.mine || t.assignee?.initials === "SA")
  );
  const res = { overdue: [], today: [], upcoming: [], later: [], nodue: [] } as Record<string, Task[]>;
  for (const t of list) {
    if (!match(t)) continue;
    if (!t.due) { res.nodue.push(t); continue; }
    if (t.due < isoToday) res.overdue.push(t);
    else if (t.due === isoToday) res.today.push(t);
    else {
      const delta = (new Date(t.due).getTime() - today.getTime()) / 86400000;
      if (delta <= 14) res.upcoming.push(t); else res.later.push(t);
    }
  }
  return res as Grouped;
}

function demoData(): Task[] {
  const today = new Date();
  const add = (d: number) => new Date(today.getTime() + d*86400000).toISOString().slice(0,10);
  return [
    { id: 1, title: "Wire Slack to Tasks", description: "Parse webhook payloads", status: "In Progress", due: add(3), project: "PolarTask", assignee: { initials: "SA", name: "Sodiq Ayilara" }, attachments: 2, links: 1 },
    { id: 2, title: "Billing follow-up", description: "Invoice #1041", status: "Not Started", due: add(-1), project: "Ops", assignee: { initials: "MM", name: "Mayowa" }, attachments: 0, links: 0 },
    { id: 3, title: "Docs: label schema", description: "Decide naming", status: "Not Started", due: null, project: "Docs", assignee: { initials: "SA", name: "Sodiq Ayilara" }, attachments: 0, links: 0 },
    { id: 4, title: "QA list view", description: "Keyboard nav + sticky", status: "Blocked", due: add(9), project: "PolarTask", assignee: { initials: "SA", name: "Sodiq Ayilara" }, attachments: 1, links: 2 },
    { id: 5, title: "Ship invite flow", description: "Finish email template", status: "Not Started", due: add(21), project: "PolarTask", assignee: { initials: "MM", name: "Mayowa" }, attachments: 0, links: 0 },
  ];
}

/* ---------- Types ---------- */
export type Task = {
  id: number;
  title: string;
  description?: string;
  status: "Not Started" | "In Progress" | "Blocked" | "Done";
  due: string | null;
  project?: string;
  assignee?: { initials: string; name: string } | null;
  attachments?: number;
  links?: number;
};

export type Grouped = { overdue: Task[]; today: Task[]; upcoming: Task[]; later: Task[]; nodue: Task[] };
export type SectionKey = keyof Grouped;
export type Accent = 'indigo' | 'amber' | 'rose' | 'slate';
