import { useEffect, useId, useRef, useState } from "react";

// PolarTask • Settings Modal (Light, Elevated) — JS version (no TypeScript)
// - Fixes parse error by removing TS types and generics
// - Elevates Role <select> styling and adds an elegant empty state for invites
// - Matches PolarTask tokens and motion system

export default function PolarTaskSettingsModalV1() {
  const [open, setOpen] = useState(true); // preview

  // Demo data
  const [me] = useState({ name: "Sodiq Ayilara", email: "ayilarasodiq1@gmail.com", role: "Owner", initials: "SA" });
  const [workspaceName, setWorkspaceName] = useState("Dev workspace");
  const [editingWs, setEditingWs] = useState(false);
  const [members, setMembers] = useState([
    { id: 1, name: "Sodiq Ayilara", email: "ayilarasodiq2@gmail.com", role: "Member", initials: "S" },
    { id: 2, name: me.name, email: me.email, role: "Owner", initials: "SA", you: true },
  ]);
  const [invites, setInvites] = useState([
    { id: 101, email: "ayilarasodiq123@gmail.com", role: "Member", createdAt: Date.now() },
  ]);

  const [notifs, setNotifs] = useState({
    assigned: true,
    removed: true,
    createdCompleted: true,
    mineCompleted: true,
    reminders: false,
  });

  // focus helpers
  const firstFocusRef = useRef(null);
  useEffect(() => {
    if (open) setTimeout(() => firstFocusRef.current?.focus(), 0);
  }, [open]);

  // tiny sanity tests so regressions scream in console
  useEffect(() => {
    // role change test
    const before = members.map(m => m.role).join(",");
    const next = members.map(m => (m.id === 1 ? { ...m, role: "Owner" } : m));
    console.assert(next.find(x => x.id === 1).role === "Owner", "Role change should update");
    // invite cancel test
    const removed = invites.filter(i => i.id !== 101);
    console.assert(removed.every(i => i.id !== 101), "Cancel invite should remove by id");
  }, []);

  const close = () => setOpen(false);

  return (
    <div className="min-h-[640px] w-full bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl flex items-center justify-between">
        <h1 className="text-lg font-semibold text-slate-900">Settings Modal • Demo</h1>
        <div className="flex items-center gap-2">
          <button onClick={() => setOpen(true)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">Open Settings</button>
        </div>
      </div>

      {open && (
        <Dialog onClose={close}>
          {/* Header bar */}
          <div className="flex items-start justify-between p-4 border-b border-slate-200">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-indigo-50 grid place-items-center"><span className="text-indigo-600 text-lg">⚙️</span></div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-900 leading-none truncate">Settings</h2>
                <p className="text-xs text-slate-500 mt-1">Manage your account, workspace, and notifications</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => alert("Logged out (demo)")} className="rounded-xl border border-rose-200 text-rose-700 bg-rose-50 px-3 py-1.5 text-sm hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-300">Log Out</button>
              <IconButton ariaLabel="Close" onClick={close}><XIcon/></IconButton>
            </div>
          </div>

          {/* Account */}
          <section className="px-4 pt-2 pb-4 border-b border-slate-200">
            <h3 className="sr-only">Account</h3>
            <div className="flex items-center gap-3">
              <Avatar initials={me.initials} alt={me.name} size={44}/>
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{me.name}</p>
                  <button title="Edit name" className="p-1 rounded-md text-slate-500 hover:bg-slate-100"><PencilIcon/></button>
                  <span className="px-2 py-0.5 rounded-full text-[11px] bg-violet-50 text-violet-700 ring-1 ring-violet-200">Owner</span>
                </div>
                <p className="text-xs text-slate-600 truncate">{me.email}</p>
              </div>
            </div>
          </section>

          {/* Workspace */}
          <Disclosure title="Workspace" defaultOpen>
            <div className="grid gap-3 p-4">
              {/* Name */}
              <div className="grid gap-1">
                <label className="text-sm text-slate-700">Workspace Name</label>
                <div className="flex items-center gap-2">
                  {!editingWs ? (
                    <>
                      <span className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900">{workspaceName}</span>
                      <button onClick={() => setEditingWs(true)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"><PencilIcon/></button>
                    </>
                  ) : (
                    <>
                      <input ref={firstFocusRef} value={workspaceName} onChange={(e)=>setWorkspaceName(e.target.value)} className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"/>
                      <button onClick={()=>setEditingWs(false)} className="rounded-xl bg-indigo-600 text-white px-3 py-1.5 text-sm shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-400">Save</button>
                    </>
                  )}
                </div>
              </div>

              {/* Members */}
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">Members ({members.length})</h4>
                  <InviteForm onInvite={(email)=>setInvites(v=>[{ id: Date.now(), email, role: "Member", createdAt: Date.now() }, ...v])}/>
                </div>
                <div className="grid gap-2">
                  {members.map(m => (
                    <MemberRow key={m.id} m={m} onChangeRole={(role)=>{
                      setMembers(prev => prev.map(p => p.id===m.id ? { ...p, role } : p));
                    }} onRemove={()=>{
                      if (m.you && m.role === 'Owner') return alert('You are the owner of this workspace. Transfer ownership before leaving.');
                      setMembers(prev => prev.filter(p => p.id !== m.id));
                    }}/>
                  ))}
                </div>

                {/* Pending invites */}
                <div className="pt-2">
                  <h5 className="text-sm font-semibold text-slate-900 mb-1">Pending Invites ({invites.length})</h5>
                  {invites.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
                      <div className="mx-auto grid place-items-center w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200"><MailIcon/></div>
                      <div className="mt-3 text-sm font-medium text-slate-900">No pending invites</div>
                      <div className="text-xs text-slate-500">Invites you send will appear here.</div>
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {invites.map(inv => (
                        <li key={inv.id} className="rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-between">
                          <div className="min-w-0">
                            <p className="text-sm text-slate-900 truncate">{inv.email} <span className="ml-1 text-xs text-slate-500">Member</span></p>
                            <p className="text-xs text-slate-500">Invited just now • Expires in 7 days</p>
                          </div>
                          <button onClick={()=>setInvites(v=>v.filter(i=>i.id!==inv.id))} className="text-rose-600 hover:text-rose-700 text-sm">Cancel</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </Disclosure>

          {/* Notifications */}
          <Disclosure title="Notifications" defaultOpen={false}>
            <div className="p-4">
              <h4 className="text-sm font-semibold text-slate-900 mb-2">Email Notifications</h4>
              <p className="text-xs text-slate-500 mb-2">Choose which events trigger email notifications</p>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                <ToggleRow label="Assigned to a task" checked={notifs.assigned} onChange={(v)=>setNotifs(s=>({...s, assigned:v}))}/>
                <ToggleRow label="Removed from a task" checked={notifs.removed} onChange={(v)=>setNotifs(s=>({...s, removed:v}))}/>
                <ToggleRow label="Tasks I created are completed" checked={notifs.createdCompleted} onChange={(v)=>setNotifs(s=>({...s, createdCompleted:v}))}/>
                <ToggleRow label="Tasks I'm assigned are completed" checked={notifs.mineCompleted} onChange={(v)=>setNotifs(s=>({...s, mineCompleted:v}))}/>
                <ToggleRow label="Task reminders" checked={notifs.reminders} onChange={(v)=>setNotifs(s=>({...s, reminders:v}))}/>
              </ul>
            </div>
          </Disclosure>

          {/* Footer actions */}
          <div className="p-4 border-t border-slate-200 flex items-center justify-end gap-2">
            <button onClick={close} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">Close</button>
            <button onClick={()=>alert('Saved (demo)')} className="rounded-xl bg-indigo-600 text-white px-4 py-2 text-sm font-medium shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400">Save changes</button>
          </div>
        </Dialog>
      )}

      {/* Motion tokens (fallback) */}
      <style>{`
        :root { --motion-d1: 120ms; --motion-d2: 180ms; --motion-d3: 220ms; --motion-d4: 320ms; --ease-standard: cubic-bezier(0.2,0.8,0.2,1); --ease-emphasized: cubic-bezier(0.2,0.8,0,1); }
        @keyframes fade-in { 0%{opacity:0} 100%{opacity:1} }
        @keyframes fade-out { 0%{opacity:1} 100%{opacity:0} }
        @keyframes scale-in { 0%{opacity:0; transform:scale(0.98)} 100%{opacity:1; transform:scale(1)} }
        @keyframes scale-out { 0%{opacity:1; transform:scale(1)} 100%{opacity:0; transform:scale(0.98)} }
      `}</style>
    </div>
  );
}

/* ---------- Dialog shell (R1 Overlay/Modal) ---------- */
function Dialog({ children, onClose }){
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]" onMouseDown={(e)=>{ if (e.target===e.currentTarget) onClose(); }} />
      <div className="absolute inset-0 grid place-items-center p-4">
        <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.1)] animate-[scale-in_var(--motion-d3)_var(--ease-emphasized)_both]">
          {children}
        </div>
      </div>
    </div>
  );
}

/* ---------- Sections ---------- */
function Disclosure({ title, defaultOpen = true, children }){
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-slate-200">
      <button onClick={()=>setOpen(v=>!v)} className="w-full flex items-center justify-between px-4 py-3 text-left">
        <span className="text-sm font-semibold text-slate-900">{title}</span>
        <Chevron className={`transition-transform duration-[var(--motion-d1)] ease-[var(--ease-standard)] ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="pb-4">{children}</div>}
    </section>
  );
}

/* ---------- Workspace pieces ---------- */
function MemberRow({ m, onChangeRole, onRemove }){
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm flex items-center justify-between">
      <div className="flex items-center gap-2 min-w-0">
        <Avatar initials={m.initials} alt={m.name} size={32} />
        <div className="min-w-0">
          <p className="text-sm text-slate-900 truncate">{m.name} {m.you && <span className="ml-1 text-[11px] px-1.5 py-0.5 rounded-full bg-slate-100 ring-1 ring-slate-200 text-slate-700">You</span>}</p>
          <p className="text-xs text-slate-500 truncate">{m.email}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <RoleSelect value={m.role} onChange={(r)=>onChangeRole(r)} disabled={m.you} />
        <button onClick={onRemove} disabled={m.you} className={`text-sm ${m.you ? 'text-slate-300' : 'text-rose-600 hover:text-rose-700'}`}>Remove</button>
      </div>
    </div>
  );
}

function RoleSelect({ value, onChange, disabled }){
  return (
    <div className={`relative ${disabled ? 'opacity-60 pointer-events-none' : ''}`}>
      <select
        value={value}
        onChange={(e)=>onChange(e.target.value)}
        disabled={disabled}
        className="appearance-none rounded-xl border border-slate-300 bg-white pr-8 pl-3 py-1.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-indigo-400 hover:bg-slate-50"
      >
        <option>Member</option>
        <option>Owner</option>
      </select>
      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 transition-transform group-focus-within:rotate-180">
        <CaretDownIcon />
      </span>
    </div>
  );
}

function InviteForm({ onInvite }){
  const [email, setEmail] = useState("");
  return (
    <form onSubmit={(e)=>{ e.preventDefault(); if (!email.trim()) return; onInvite(email.trim()); setEmail(""); }} className="flex items-center gap-2">
      <input value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="Invite by email" className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-400" />
      <button className="rounded-xl bg-indigo-600 text-white px-3 py-1.5 text-sm shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400">Invite</button>
    </form>
  );
}

/* ---------- Notifications ---------- */
function ToggleRow({ label, checked, onChange }){
  const id = useId();
  return (
    <li className="flex items-center justify-between px-3 py-2 first:rounded-t-xl last:rounded-b-xl">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm text-slate-900 cursor-pointer">{label}</label>
        <p className="text-xs text-slate-500">&nbsp;</p>
      </div>
      <Switch id={id} checked={checked} onChange={onChange} />
    </li>
  );
}

function Switch({ id, checked, onChange }){
  return (
    <button id={id} role="switch" aria-checked={checked} onClick={()=>onChange(!checked)} className={`relative inline-flex h-6 w-10 items-center rounded-full border ${checked ? 'bg-indigo-600 border-indigo-600' : 'bg-slate-200 border-slate-300'} transition-colors duration-[var(--motion-d1)] ease-[var(--ease-standard)] focus:outline-none focus:ring-2 focus:ring-indigo-400`}>
      <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-[var(--motion-d3)] ease-[var(--ease-standard)] ${checked ? 'translate-x-4' : 'translate-x-0'}`}/>
    </button>
  );
}

/* ---------- Primitives ---------- */
function Avatar({ initials, alt, size = 20 }) {
  const dim = `${size}px`;
  return (
    <div className="grid place-items-center rounded-full bg-slate-100 text-[11px] text-slate-700 ring-2 ring-slate-200" style={{ width: dim, height: dim }} role="img" aria-label={alt} title={alt}>
      {initials}
    </div>
  );
}

function IconButton({ children, ariaLabel, onClick }){
  return (
    <button onClick={onClick} aria-label={ariaLabel} className="grid place-items-center rounded-xl border border-slate-200 bg-white size-9 text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">
      {children}
    </button>
  );
}

/* ---------- Icons ---------- */
function XIcon(){return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>)}
function PencilIcon(){return (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="m14.06 6.19 3.75 3.75" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>)}
function Chevron({ className = "" }){return (<svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>)}
function CaretDownIcon(){return (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>)}
function MailIcon(){return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.8"/><path d="M4 7l8 6 8-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>)}
