import { useEffect, useRef, useState } from "react";

// PolarTask – Feedback Modal (Elevated) • V1 (JS)
// Matches our light system: rounded-2xl, slate borders, indigo focus, subtle motion.
// Features
// - Live character counter (0/1000)
// - Min length gate (Submit disabled < 10 chars)
// - Cmd/Ctrl+Enter to submit
// - Esc/outside click to close
// - Subtle animations and accessible dialog semantics

export default function FeedbackModalDemo() {
  const [open, setOpen] = useState(true);
  const [last, setLast] = useState("");

  return (
    <div className="min-h-[400px] bg-slate-50 p-6">
      <button onClick={()=>setOpen(true)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">Open Feedback</button>

      {open && (
        <FeedbackModal
          onClose={()=>setOpen(false)}
          onSubmit={(v)=>{ setLast(v); setOpen(false); }}
        />)
      }

      {last && (
        <p className="mt-4 text-sm text-slate-700">Last submitted: <span className="font-medium">{last.slice(0,80)}{last.length>80?"…":""}</span></p>
      )}

      <style>{`
        :root { --motion-d1: 120ms; --motion-d2: 180ms; --motion-d3: 220ms; --ease-standard: cubic-bezier(0.2,0.8,0.2,1); }
        @keyframes fade-in { 0%{opacity:0} 100%{opacity:1} }
        @keyframes scale-in { 0%{opacity:0; transform:translateY(8px) scale(.98)} 100%{opacity:1; transform:translateY(0) scale(1)} }
        @keyframes success { 0%{ transform: scale(.96); } 60%{ transform: scale(1.02); } 100%{ transform: scale(1); } }
      `}</style>
    </div>
  );
}

function FeedbackModal({ onClose, onSubmit }){
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const maxLen = 1000; const minLen = 10;
  const canSubmit = !sending && text.trim().length >= minLen;
  const taRef = useRef(null);

  useEffect(()=>{ taRef.current?.focus(); },[]);

  useEffect(()=>{
    const onKey = (e)=>{
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); if (canSubmit) handleSubmit(); }
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    };
    window.addEventListener('keydown', onKey);
    return ()=> window.removeEventListener('keydown', onKey);
  }, [canSubmit, text, sending]);

  const handleSubmit = async ()=>{
    if (!canSubmit) return;
    setSending(true);
    // simulate async
    await new Promise(r=>setTimeout(r, 500));
    setSending(false); setSuccess(true);
    setTimeout(()=>{ onSubmit(text.trim()); }, 400);
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Give Feedback">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]" onMouseDown={(e)=>{ if (e.target===e.currentTarget) onClose(); }} />
      <div className="absolute inset-0 grid place-items-center p-4">
        <div className={`w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.10)] animate-[scale-in_var(--motion-d3)_var(--ease-standard)_both] ${success?"animate-[success_var(--motion-d2)_var(--ease-standard)_both]":""}`}>
          {/* Header */}
          <div className="p-5 pb-4 flex items-start justify-between">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold text-slate-900">Give Feedback</h2>
              <p className="text-sm text-slate-600 mt-1">We’d love to hear your thoughts. Your feedback helps us make PolarTask better.</p>
            </div>
            <button className="grid place-items-center size-9 rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400" aria-label="Close" onClick={onClose}>
              <XIcon />
            </button>
          </div>

          {/* Body */}
          <div className="px-5 pb-2">
            <label htmlFor="fb" className="text-sm font-medium text-slate-900">Your feedback <span className="text-rose-500">*</span></label>
            <div className="mt-2 relative">
              <textarea
                id="fb"
                ref={taRef}
                value={text}
                onChange={(e)=>{ if (e.target.value.length <= maxLen) setText(e.target.value); }}
                placeholder="Tell us what works, what doesn't, or what you'd love to see…"
                className="w-full min-h-[180px] rounded-2xl border border-slate-300 bg-white p-3 text-[15px] text-slate-900 shadow-sm outline-none focus:ring-2 focus:ring-indigo-400"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <p>This will be sent to our team along with your account information</p>
                <span>{text.length}/{maxLen}</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-5 pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
            <button onClick={onClose} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">Cancel</button>
            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className={`rounded-xl px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2 ${canSubmit?"bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-400":"bg-slate-200 text-slate-500 cursor-not-allowed"}`}
            >
              {sending ? "Submitting…" : "Submit Feedback"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ====== Icons ====== */
function XIcon(){return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>)}
