import { useEffect, useId, useMemo, useRef, useState } from "react";

// PolarTask • Task Create/Edit Modal (light, Elevated) • V1 (fixed)
// - Pure React + Tailwind, no TS annotations
// - Keeps the exact fields you use today
// - Fix: removed stray `{{` before comments that caused a syntax error
// - Added minimal runtime tests (console) for progress calc and palette integrity

/* ---------- helpers ---------- */
function computeProgress(subtasks) {
  const total = subtasks.length || 1;
  const done = subtasks.filter((s) => s.done).length;
  return { done, total, pct: Math.round((done / total) * 100) };
}

export default function PolarTaskTaskModalV1() {
  const [open, setOpen] = useState(true);

  // Core fields (mirrors your current schema)
  const [title, setTitle] = useState("Created by 2");
  const [description, setDescription] = useState("gjhgjgkgjg");
  const [priority, setPriority] = useState("High"); // "Low" | "Normal" | "High"
  const [status, setStatus] = useState("Not Started"); // "Not Started" | "In Progress" | "Blocked" | "Done"
  const [cardColor, setCardColor] = useState("indigo"); // optional color id
  const [tags, setTags] = useState(["Normal"]);
  const [tagInput, setTagInput] = useState("");
  const [assignees, setAssignees] = useState([{ initials: "SA", name: "Sodiq Ayilara" }]);
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endDate, setEndDate] = useState("2025-10-31");
  const [endTime, setEndTime] = useState("");
  const [links, setLinks] = useState([{ label: "Youtube", url: "https://www.youtube.com/watch?v=_Q8lh2SW-TE" }]);

  // Available people list for selection UI
  const people = [
    { id: "s", initials: "S", name: "Sodiq" },
    { id: "me", initials: "Me", name: "Me", owner: true },
  ];

  // Subtasks (intelligent relation to main task)
  const [subtasks, setSubtasks] = useState([
    { id: 1, title: "Draft copy", done: true },
    { id: 2, title: "Design card", done: false },
  ]);
  const [subInput, setSubInput] = useState("");

  const progress = useMemo(() => computeProgress(subtasks), [subtasks]);

  // Auto‑sync parent status from subtasks (non‑destructive)
  useEffect(() => {
    if (subtasks.length === 0) return;
    if (progress.done === subtasks.length) setStatus((s) => (s === "Done" ? s : "Done"));
    else if (progress.done > 0 && status === "Not Started") setStatus("In Progress");
  }, [progress.done, subtasks.length]);

  // Dev tests (runs once)
  useEffect(() => {
    try {
      // computeProgress tests
      console.assert(computeProgress([]).pct === 0, "progress empty should be 0% (total coerced to 1)");
      console.assert(computeProgress([{done:true},{done:false}]).pct === 50, "progress 1/2 should be 50%");
      console.assert(computeProgress([{done:true},{done:true},{done:true}]).pct === 100, "progress all done should be 100%");
      // palette sanity
      console.assert(Array.isArray(COLOR_PALETTE) && COLOR_PALETTE.length >= 8, "palette must have >= 8 swatches");
      console.assert(COLOR_PALETTE.every(c => c.id && c.label && c.style), "palette entries must have id,label,style");
    } catch (e) { console.warn("Modal dev tests failed:", e); }
  }, []);

  // Focus + close helpers
  const firstFocusRef = useRef(null);
  useEffect(() => { if (open) setTimeout(() => firstFocusRef.current?.focus(), 0); }, [open]);
  const onBackdrop = (e) => { if (e.target === e.currentTarget) setOpen(false); };

  return (
    <div className="w-full min-h-[560px] bg-slate-50 p-6">
      <button onClick={() => setOpen(true)} className="rounded-xl bg-indigo-600 text-white text-sm font-medium px-4 py-2 shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400">Open Task Modal</button>

      {open && (
        <div className="fixed inset-0 z-50">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-fade-in" onMouseDown={onBackdrop} />

          {/* Centered panel */}
          <div className="absolute inset-0 grid place-items-center p-4">
            <div className="w-full max-w-3xl max-h-[85vh] overflow-hidden flex flex-col rounded-2xl border border-slate-200 bg-white shadow-[var(--elev-3)] animate-scale-in">
              {/* Header */}
              <div className="flex items-start justify-between gap-3 p-4 border-b border-slate-200">
                <div className="flex items-center gap-3 min-w-0">
                  <CardColorDot id={cardColor} size={32} />
                  <div className="min-w-0">
                    <input
                      ref={firstFocusRef}
                      className="w-full bg-transparent text-lg font-semibold text-slate-900 outline-none placeholder:text-slate-400"
                      placeholder="Task title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <ProgressRing value={progress.pct} size={16} />
                      <span>{progress.done}/{progress.total} subtasks</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1"><CalendarMini /> {endDate || "No date"}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setOpen(false)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">Cancel</button>
                  <button onClick={() => setOpen(false)} className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400">Update Task</button>
                </div>
              </div>

              {/* Body – two columns */}
              <div className="grid grid-cols-1 md:grid-cols-[1fr_320px] gap-4 p-4 flex-1 overflow-y-auto">
                {/* Left column: Basics, Description, Subtasks */}
                <div className="space-y-4">
                  {/* Description */}
                  <label className="grid gap-1">
                    <span className="text-sm text-slate-700">Description</span>
                    <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[104px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400" placeholder="Add more context…" />
                  </label>

                  {/* Subtasks with smart relation */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                    <header className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2"><ProgressRing value={progress.pct} /> Subtasks</h3>
                      <span className="text-xs text-slate-500">{progress.pct}%</span>
                    </header>
                    <ul className="mt-2 space-y-2">
                      {subtasks.map((s) => (
                        <li key={s.id} className="group flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm animate-item-in">
                          <input type="checkbox" checked={s.done} onChange={(e) => setSubtasks((prev) => prev.map((x) => (x.id === s.id ? { ...x, done: e.target.checked } : x)))} className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-400" />
                          <input value={s.title} onChange={(e) => setSubtasks((prev) => prev.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)))} className={`flex-1 bg-transparent text-sm outline-none ${s.done ? "line-through text-slate-400" : "text-slate-900"}`} />
                          <button onClick={() => setSubtasks((prev) => prev.filter((x) => x.id !== s.id))} className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Remove subtask">×</button>
                        </li>
                      ))}
                    </ul>
                    {/* Add subtask */}
                    <div className="mt-2 flex items-center gap-2">
                      <input value={subInput} onChange={(e) => setSubInput(e.target.value)} placeholder="Add a subtask…" className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400" />
                      <button onClick={() => { if (!subInput.trim()) return; setSubtasks([{ id: Date.now(), title: subInput.trim(), done: false }, ...subtasks]); setSubInput(""); }} className="rounded-xl bg-slate-900 text-white text-sm px-3 py-2 hover:bg-slate-800">Add</button>
                    </div>
                  </section>
                </div>

                {/* Right column: Fields */}
                <div className="space-y-4">
                  <FieldSelect label="Priority" value={priority} onChange={setPriority} options={["Low", "Normal", "High"]} />
                  <FieldSelect label="Status" value={status} onChange={setStatus} options={["Not Started", "In Progress", "Blocked", "Done"]} />

                  {/* Card Color (Optional) */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900">Card Color <span className="text-xs text-slate-500 font-normal">(Optional)</span></h3>
                      <button onClick={() => setCardColor(null)} className="text-xs text-slate-600 hover:text-slate-900 underline underline-offset-2">Clear</button>
                    </div>
                    <div className="mt-2 grid grid-cols-8 gap-2">
                      {COLOR_PALETTE.map((c) => (
                        <ColorSwatch key={c.id} color={c} active={cardColor === c.id} onPick={() => setCardColor(c.id)} />
                      ))}
                    </div>
                  </section>

                  {/* Tags */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                    <h3 className="text-sm font-semibold text-slate-900">Tags</h3>
                    <div className="mt-2 flex items-center gap-2">
                      <input value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder="Add a tag…" className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400" />
                      <button onClick={() => { const t = tagInput.trim(); if (!t) return; setTags((prev) => [...new Set([...prev, t])]); setTagInput(""); }} className="rounded-xl bg-slate-900 text-white text-sm px-3 py-2 hover:bg-slate-800">Add</button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {tags.map((t) => (<span key={t} className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-700 ring-1 ring-slate-200">{t}</span>))}
                    </div>
                  </section>

                  {/* Dates & Time */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                    <Disclosure summary="Dates & Time">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="grid gap-1">
                          <span className="text-xs text-slate-600">Start Date</span>
                          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400" />
                        </label>
                        <label className="grid gap-1">
                          <span className="text-xs text-slate-600">Start Time</span>
                          <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400" />
                        </label>
                        <label className="grid gap-1">
                          <span className="text-xs text-slate-600">End Date</span>
                          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400" />
                        </label>
                        <label className="grid gap-1">
                          <span className="text-xs text-slate-600">End Time</span>
                          <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400" />
                        </label>
                      </div>
                    </Disclosure>
                  </section>

                  {/* Assignees */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                    <Disclosure summary={`Assignees (${assignees.length})`} defaultOpen>
                      {/* Selected chips */}
                      <div className="mb-2 flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-slate-600 mr-1">Selected:</span>
                        {assignees.map((a) => (
                          <span key={a.initials} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-1 text-[12px]">
                            <Avatar initials={a.initials} alt={a.name} size={20} />
                            {a.name}
                            <button onClick={() => setAssignees(prev => prev.filter(p => p.initials !== a.initials))} className="ml-1 rounded-md px-1 text-indigo-700/80 hover:bg-white" aria-label="Remove">×</button>
                          </span>
                        ))}
                      </div>
                      {/* Options list */}
                      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                        {people.map(p => {
                          const checked = !!assignees.find(a => a.name === p.name);
                          return (
                            <li key={p.id} className="flex items-center gap-3 bg-white px-3 py-2">
                              <input type="checkbox" checked={checked} onChange={(e)=>{
                                if(e.target.checked){ setAssignees(prev => [...prev, { initials: p.initials, name: p.name }]); }
                                else { setAssignees(prev => prev.filter(a => a.name !== p.name)); }
                              }} className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-400" />
                              <Avatar initials={p.initials} alt={p.name} size={24} />
                              <span className="text-sm text-slate-900 flex-1">{p.name}</span>
                              {p.owner && <span className="px-2 py-0.5 rounded-full text:[11px] bg-violet-50 text-violet-700 ring-1 ring-violet-200">Owner</span>}
                            </li>
                          );
                        })}
                      </ul>
                    </Disclosure>
                  </section>

                  {/* Links */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                    <Disclosure summary={`Links (${links.length})`}>
                      <ul className="space-y-2">
                        {links.map((l, i) => (
                          <li key={i} className="rounded-xl border border-slate-200 bg-white p-2.5">
                            <div className="flex items-center gap-2">
                              <LinkIcon />
                              <span className="font-medium text-slate-900">{l.label || "Untitled"}</span>
                              <div className="ml-auto flex items-center gap-1">
                                <button onClick={()=> navigator.clipboard && navigator.clipboard.writeText(l.url)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100" title="Copy">📋</button>
                                <button onClick={() => setLinks(prev => prev.filter((_, idx) => idx !== i))} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100" title="Remove">×</button>
                              </div>
                            </div>
                            {l.url && <a href={l.url} target="_blank" className="mt-1 block text-sm text-indigo-700 hover:underline break-all">{l.url}</a>}
                          </li>
                        ))}
                      </ul>
                      {/* Add new link */}
                      <div className="mt-2 grid grid-cols-[180px_1fr_auto] gap-2">
                        <input placeholder="Link title (optional)" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400" onChange={()=>{}} />
                        <input placeholder="https://example.com" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400" onChange={()=>{}} />
                        <button onClick={()=> setLinks(prev => [...prev, { label: "", url: "" }])} className="rounded-xl bg-indigo-50 text-indigo-700 px-3 py-2 text-sm hover:bg-indigo-100">Add</button>
                      </div>
                    </Disclosure>
                  </section>
                </div>
              </div>
            </div>
          </div>

          {/* Local motion tokens */}
          <style>{`
            :root { --motion-d1: 120ms; --motion-d2: 180ms; --motion-d3: 220ms; --ease-standard: cubic-bezier(0.2,0.8,0.2,1); --ease-emphasized: cubic-bezier(0.2,0.8,0,1); --elev-3: 0 10px 24px rgba(0,0,0,.10); }
            @keyframes fade-in { 0%{opacity:0} 100%{opacity:1} }
            @keyframes scale-in { 0%{opacity:0; transform: scale(.98)} 100%{opacity:1; transform: scale(1)} }
            @keyframes item-in { 0%{opacity:0; transform: translateY(6px)} 100%{opacity:1; transform: translateY(0)} }
            .animate-fade-in { animation: fade-in var(--motion-d2) var(--ease-standard) both; }
            .animate-scale-in { animation: scale-in var(--motion-d3) var(--ease-emphasized) both; }
            .animate-item-in { animation: item-in var(--motion-d2) var(--ease-standard) both; }
          `}</style>
        </div>
      )}
    </div>
  );
}

/* ---------- Fields & primitives ---------- */
function FieldSelect({ label, value, onChange, options }) {
  return (
    <label className="grid gap-1">
      <span className="text-sm text-slate-700">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400">
        {options.map((o) => (<option key={o}>{o}</option>))}
      </select>
    </label>
  );
}

function Disclosure({ summary = "Details", children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button onClick={() => setOpen((v) => !v)} className="w-full flex items-center justify-between rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-50">
        <span>{summary}</span>
        <Chevron open={open} />
      </button>
      <div className={`${open ? "grid" : "hidden"} gap-2 mt-2`}>{children}</div>
    </div>
  );
}

function Chevron({ open }) {
  return (
    <svg className={`transition-transform ${open ? "rotate-180" : "rotate-0"}`} width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M7 10l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
  );
}

function Avatar({ initials, alt, size = 24 }) {
  const dim = `${size}px`;
  return (
    <div className="grid place-items-center rounded-full bg-slate-100 text-[11px] text-slate-700 ring-2 ring-slate-200" style={{ width: dim, height: dim }} role="img" aria-label={alt} title={alt}>{initials}</div>
  );
}

function CardColorDot({ id, size = 20 }) {
  const style = COLOR_PALETTE.find((c) => c.id === id)?.style || COLOR_PALETTE[0].style;
  return <span className="rounded-full ring-2" style={{ width: size, height: size, ...style }} />;
}

function ColorSwatch({ color, active, onPick }) {
  return (
    <button onClick={onPick} className={`h-7 w-7 rounded-full ring-2 transition-shadow ${active ? "ring-slate-900 shadow" : "ring-slate-200 hover:ring-slate-300"}`} style={color.style} title={color.label} aria-label={`Set color ${color.label}`} />
  );
}

function ProgressRing({ value = 0, size = 14, stroke = 2 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = `${(value / 100) * c} ${c}`;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="text-slate-200">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeWidth={stroke} fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(79,70,229)" strokeWidth={stroke} fill="none" strokeDasharray={dash} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  );
}

function CalendarMini(){return (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="5" width="16" height="15" rx="2" stroke="currentColor" strokeWidth="1.6"/><path d="M8 3v4M16 3v4M4 9h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>)}
function LinkIcon(){return (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10 13a5 5 0 0 1 0-7l1.5-1.5a5 5 0 1 1 7 7L17 12m-4 2a5 5 0 0 0 7 0L20.5 12a5 5 0 0 0-7-7L12 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)}

/* ---------- Color palette (accessible, PM‑friendly) ---------- */
// Each swatch uses a subtle dual‑tone ring+fill for visibility on light bg
const COLOR_PALETTE = [
  { id: "rose", label: "Urgent", style: { background: "#fecdd3", boxShadow: "inset 0 0 0 2px #fda4af" } },
  { id: "orange", label: "High", style: { background: "#fed7aa", boxShadow: "inset 0 0 0 2px #fdba74" } },
  { id: "amber", label: "Risk", style: { background: "#fde68a", boxShadow: "inset 0 0 0 2px #fcd34d" } },
  { id: "emerald", label: "Success", style: { background: "#bbf7d0", boxShadow: "inset 0 0 0 2px #86efac" } },
  { id: "teal", label: "Ops", style: { background: "#a7f3d0", boxShadow: "inset 0 0 0 2px #5eead4" } },
  { id: "sky", label: "Info", style: { background: "#bae6fd", boxShadow: "inset 0 0 0 2px #7dd3fc" } },
  { id: "indigo", label: "Default", style: { background: "#c7d2fe", boxShadow: "inset 0 0 0 2px #a5b4fc" } },
  { id: "violet", label: "Review", style: { background: "#ddd6fe", boxShadow: "inset 0 0 0 2px #c4b5fd" } },
];
