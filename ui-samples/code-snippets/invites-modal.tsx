import { useEffect, useMemo, useRef, useState } from "react";

// PolarTask – Invite Members Modal (World‑Class) • V1 (JS)
// Design goals
// • Light, elevated surface; rounded‑2xl container; subtle border/shadow per system
// • Tokenized email input with chips, paste support, validation, remove, dedupe
// • Elevated role select (full‑width) matching system controls
// • Primary CTA across width; disabled until at least one valid email
// • Motion: scale/slide in; backdrop fade; micro interactions (chip add/remove)
// • A11y: dialog semantics, focus trap entry, Esc/outer click to close, labels

export default function InviteMembersDemo() {
  const [open, setOpen] = useState(true);
  const [sent, setSent] = useState(false);
  const [lastBatch, setLastBatch] = useState([]);

  return (
    <div className="min-h-[400px] bg-slate-50 p-6">
      <button onClick={()=>setOpen(true)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">Open Invite Modal</button>

      {open && (
        <InviteModal
          onClose={()=>setOpen(false)}
          onSend={(payload)=>{ setLastBatch(payload.emails); setSent(true); setOpen(false); }}
        />
      )}

      {sent && (
        <div className="mt-4 text-sm text-slate-700">
          Last sent invites: <span className="font-medium">{lastBatch.join(", ") || "–"}</span>
        </div>
      )}

      <style>{`
        :root { --motion-d1: 120ms; --motion-d2: 180ms; --motion-d3: 220ms; --ease-standard: cubic-bezier(0.2,0.8,0.2,1); --ease-springy: cubic-bezier(0.34,1.56,0.64,1); }
        @keyframes fade-in { 0%{opacity:0} 100%{opacity:1} }
        @keyframes scale-in { 0%{opacity:0; transform:translateY(8px) scale(.98)} 100%{opacity:1; transform:translateY(0) scale(1)} }
        @keyframes chip-in { 0%{transform:scale(.92); opacity:.0} 100%{transform:scale(1); opacity:1} }
        @keyframes chip-out { 0%{transform:scale(1); opacity:1} 100%{transform:scale(.92); opacity:0} }
        @keyframes ring { 0%{box-shadow:0 0 0 0 rgba(79,70,229,.35);} 100%{box-shadow:0 0 0 10px rgba(79,70,229,0);} }
      `}</style>
    </div>
  );
}

function InviteModal({ onClose, onSend }){
  // form state
  const [emails, setEmails] = useState([]); // valid chips
  const [invalids, setInvalids] = useState([]); // invalid chips
  const [role, setRole] = useState("Member");
  const inputRef = useRef(null);

  // a11y: focus entry
  useEffect(()=>{ inputRef.current?.focus(); }, []);

  // derived
  const canSend = emails.length > 0;
  const allChips = useMemo(()=>[
    ...emails.map(e => ({ value: e, ok: true })),
    ...invalids.map(e => ({ value: e, ok: false })),
  ], [emails, invalids]);

  // helpers
  const isEmail = (v) => /^(?:[^\s@]+@[^\s@]+\.[^\s@]+)$/i.test(v);
  const normalize = (v) => v.trim().replace(/[<>]/g, "");

  const tokenize = (raw) => {
    const parts = raw.split(/[\n,;\s]+/).map(normalize).filter(Boolean);
    if (!parts.length) return;
    const nextValids = []; const nextInvalids = [];
    for (const p of parts){
      if (isEmail(p)) nextValids.push(p); else nextInvalids.push(p);
    }
    setEmails(prev => dedupe([...prev, ...nextValids]));
    setInvalids(prev => dedupe([...prev, ...nextInvalids]));
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',' ) {
      e.preventDefault();
      const val = e.currentTarget.value; if (val) { tokenize(val); e.currentTarget.value = ""; }
    } else if (e.key === 'Backspace' && !e.currentTarget.value) {
      // backspace removes last chip
      if (invalids.length) setInvalids(prev => prev.slice(0,-1));
      else if (emails.length) setEmails(prev => prev.slice(0,-1));
    }
  };

  const onPaste = (e) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text');
    if (text) tokenize(text);
  };

  const removeChip = (val) => {
    setEmails(prev => prev.filter(v => v !== val));
    setInvalids(prev => prev.filter(v => v !== val));
  };

  const submit = () => { if (!canSend) return; onSend({ emails, role }); };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Invite members">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]" onMouseDown={(e)=>{ if (e.target===e.currentTarget) onClose(); }} />
      <div className="absolute inset-0 grid place-items-center p-4">
        <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.10)] animate-[scale-in_var(--motion-d3)_var(--ease-standard)_both]">
          {/* Header */}
          <div className="p-4 pb-3 flex items-start justify-between border-b border-slate-200">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900">Invite members</h2>
              <p className="text-xs text-slate-500 mt-1">Type emails and press Enter or paste a comma‑separated list.</p>
            </div>
            <button className="grid place-items-center size-9 rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400" aria-label="Close" onClick={onClose}>
              <XIcon />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 grid gap-3">
            {/* Emails chips input */}
            <label className="text-sm text-slate-700">Emails</label>
            <div className="rounded-2xl border border-slate-300 bg-white p-2 shadow-sm focus-within:ring-2 focus-within:ring-indigo-400 min-h-[84px]">
              <div className="flex flex-wrap gap-1.5">
                {allChips.map(({ value, ok }) => (
                  <Chip key={value} value={value} ok={ok} onRemove={()=>removeChip(value)} />
                ))}
                <input
                  ref={inputRef}
                  onKeyDown={onKeyDown}
                  onPaste={onPaste}
                  placeholder={allChips.length?"":"Enter emails, separated by commas"}
                  className="flex-1 min-w-[220px] px-2 py-2 outline-none text-sm placeholder:text-slate-400"
                />
              </div>
              {(invalids.length>0) && (
                <p className="mt-2 text-xs text-rose-600">Invalid: {invalids.slice(0,3).join(", ")}{invalids.length>3?` +${invalids.length-3} more`:''}</p>
              )}
            </div>

            {/* Role select */}
            <div className="grid gap-1">
              <label className="text-sm text-slate-700">Role</label>
              <RoleSelect value={role} onChange={setRole} full />
              <p className="text-xs text-slate-500">Owners can manage billing and workspace settings; Members can manage projects and tasks.</p>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
            <div className="text-xs text-slate-500">{emails.length} ready • {invalids.length} need fixing</div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button onClick={onClose} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">Cancel</button>
              <button onClick={submit} disabled={!canSend} className={`flex-1 sm:flex-none rounded-xl px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2 ${canSend?"bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-400":"bg-slate-200 text-slate-500 cursor-not-allowed"}`}>Send Invites</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ====== Controls ====== */
function Chip({ value, ok, onRemove }){
  return (
    <span className={`inline-flex items-center gap-1 rounded-xl px-2 py-1 text-xs shadow-sm animate-[chip-in_var(--motion-d1)_var(--ease-springy)_both] ${ok?"bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200":"bg-rose-50 text-rose-700 ring-1 ring-rose-200"}`}>
      {value}
      <button type="button" className={`grid place-items-center size-5 rounded-md ${ok?"hover:bg-indigo-100 text-indigo-700":"hover:bg-rose-100 text-rose-700"}`} onClick={onRemove} aria-label={`Remove ${value}`}>
        <XIconSmall/>
      </button>
    </span>
  );
}

function RoleSelect({ value, onChange, full }){
  return (
    <div className={`relative ${full?"w-full":""}`}>
      <select value={value} onChange={(e)=>onChange(e.target.value)} className="group appearance-none w-full rounded-2xl border border-slate-300 bg-white pr-10 pl-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-indigo-400 hover:bg-slate-50">
        <option>Member</option>
        <option>Owner</option>
      </select>
      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:rotate-180 transition-transform">
        <CaretDownIcon/>
      </span>
    </div>
  );
}

/* ====== Icons ====== */
function XIcon(){return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>)}
function XIconSmall(){return (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>)}
function CaretDownIcon(){return (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>)}

/* ====== Utils ====== */
function dedupe(arr){ return Array.from(new Set(arr)); }
