import { useEffect, useRef, useState } from "react";

// PolarTask – Destructive Confirm Modal (Elevated) • V1 (JS)
// Purpose: world‑class confirmation for irreversible actions (Delete task/project, etc.)
// Design: light surface, rounded‑2xl, subtle border+shadow, red accent, concise copy.
// UX: Esc/outer click cancels, Enter confirms, default focus on safe action, a11y labels.
// Motion: backdrop fade, panel scale‑in, warning icon pulse on open.

export default function ConfirmDemo() {
  const [open, setOpen] = useState(true);
  const [result, setResult] = useState("");

  return (
    <div className="min-h-[400px] bg-slate-50 p-6">
      <button onClick={()=>setOpen(true)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">Open Confirm</button>

      {open && (
        <ConfirmModal
          title="Delete task"
          entityName="A new task"
          message="Are you sure you want to delete this task? This action can’t be undone."
          confirmLabel="Delete"
          onCancel={()=>{ setResult("Cancelled"); setOpen(false); }}
          onConfirm={()=>{ setResult("Deleted"); setOpen(false); }}
        />
      )}

      {result && <p className="mt-4 text-sm text-slate-700">Result: <span className="font-semibold">{result}</span></p>}

      <StyleTokens />
    </div>
  );
}

function ConfirmModal({ title, entityName, message, confirmLabel = "Delete", onCancel, onConfirm }){
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);

  useEffect(()=>{ cancelRef.current?.focus(); }, []); // safe default focus

  useEffect(()=>{
    const onKey = (e)=>{
      if (e.key === 'Escape') onCancel();
      if (e.key === 'Enter') onConfirm();
    };
    window.addEventListener('keydown', onKey);
    return ()=> window.removeEventListener('keydown', onKey);
  }, [onCancel, onConfirm]);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-desc">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]" onMouseDown={(e)=>{ if (e.target===e.currentTarget) onCancel(); }} />
      <div className="absolute inset-0 grid place-items-center p-4">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.10)] animate-[scale-in_var(--motion-d3)_var(--ease-standard)_both]">
          <div className="p-5">
            <div className="flex items-start gap-3">
              <div className="shrink-0 grid place-items-center size-9 rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-200 animate-[pulse-in_var(--motion-d2)_ease-out]" aria-hidden>
                <TrashIcon />
              </div>
              <div className="min-w-0">
                <h2 id="confirm-title" className="text-base font-semibold text-slate-900">{title}</h2>
                {entityName && <p className="text-sm text-slate-700 mt-0.5 truncate">{entityName}</p>}
                <p id="confirm-desc" className="text-sm text-slate-600 mt-2">{message}</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button ref={cancelRef} onClick={onCancel} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">Cancel</button>
              <button ref={confirmRef} onClick={onConfirm} className="rounded-xl bg-rose-600 text-white px-4 py-2 text-sm font-medium shadow hover:bg-rose-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-400">{confirmLabel}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StyleTokens(){
  return (
    <style>{`
      :root { --motion-d1: 120ms; --motion-d2: 180ms; --motion-d3: 220ms; --ease-standard: cubic-bezier(0.2,0.8,0.2,1); }
      @keyframes fade-in { 0%{opacity:0} 100%{opacity:1} }
      @keyframes scale-in { 0%{opacity:0; transform:translateY(8px) scale(.98)} 100%{opacity:1; transform:translateY(0) scale(1)} }
      @keyframes pulse-in { 0%{ transform: scale(.9); opacity:.6 } 100%{ transform: scale(1); opacity:1 } }
    `}</style>
  );
}

/* ====== Icons ====== */
function TrashIcon(){return (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3 6h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><path d="M8 6v-1a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><path d="M19 6l-1 13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>)}
