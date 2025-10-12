import React, { useState, useEffect, useRef, useMemo } from "react"
import { useInvite } from "~/hooks/useInvite"
import { useUser } from "~/hooks/useUser"
import { useWorkspace } from "~/hooks/useWorkspace"
import { useToast } from "~/hooks/useToast"

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type InviteMemberProps = {
  onClose?: () => void
}

export default function InviteMember({ onClose }: InviteMemberProps = {}) {
  const [validEmails, setValidEmails] = useState<string[]>([])
  const [invalidEmails, setInvalidEmails] = useState<string[]>([])
  const [role, setRole] = useState("member")
  const { sendInvites, loading, result } = useInvite()
  const { userDoc } = useUser()
  const { workspace: workspaceData } = useWorkspace(userDoc?.activeWorkspaceId)
  const { showToast } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // Handle successful invites
  useEffect(() => {
    if (result) {
      if (result.ok && result.failed === 0) {
        // Full success - show toast and close modal
        showToast({
          type: "success",
          message: `Successfully sent ${result.sent} invite${result.sent > 1 ? "s" : ""} as ${result.role}`,
          duration: 5000,
        })
        onClose?.()
      }
      // Partial failures are handled by informational state below
    }
  }, [result, showToast, onClose])

  // Derived state
  const allChips = useMemo(
    () => [
      ...validEmails.map((e) => ({ value: e, ok: true })),
      ...invalidEmails.map((e) => ({ value: e, ok: false })),
    ],
    [validEmails, invalidEmails]
  )

  const canSend = validEmails.length > 0 && !loading

  // Helpers
  const isEmail = (v: string) => emailRegex.test(v)
  const normalize = (v: string) => v.trim().replace(/[<>]/g, "").toLowerCase()
  const dedupe = (arr: string[]) => Array.from(new Set(arr))

  const tokenize = (raw: string) => {
    const parts = raw
      .split(/[\n,;\s]+/)
      .map(normalize)
      .filter(Boolean)
    if (!parts.length) return

    const nextValids: string[] = []
    const nextInvalids: string[] = []
    for (const p of parts) {
      if (isEmail(p)) nextValids.push(p)
      else nextInvalids.push(p)
    }
    setValidEmails((prev) => dedupe([...prev, ...nextValids]))
    setInvalidEmails((prev) => dedupe([...prev, ...nextInvalids]))
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault()
      const val = e.currentTarget.value
      if (val) {
        tokenize(val)
        e.currentTarget.value = ""
      }
    } else if (e.key === "Backspace" && !e.currentTarget.value) {
      // Backspace removes last chip
      if (invalidEmails.length) setInvalidEmails((prev) => prev.slice(0, -1))
      else if (validEmails.length) setValidEmails((prev) => prev.slice(0, -1))
    }
  }

  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const text = e.clipboardData.getData("text")
    if (text) tokenize(text)
  }

  const removeChip = (val: string) => {
    setValidEmails((prev) => prev.filter((v) => v !== val))
    setInvalidEmails((prev) => prev.filter((v) => v !== val))
  }

  const handleSend = async () => {
    if (!canSend) return

    await sendInvites({
      workspaceId: userDoc?.activeWorkspaceId!,
      workspaceName: workspaceData?.name ?? null,
      inviterName: userDoc?.displayName ?? null,
      inviterEmail: userDoc?.email ?? null,
      role,
      items: validEmails,
    })
  }

  // Show informational state if there are partial failures
  const showInformationalState = result && (result.failed > 0 || !result.ok)

  return (
    <div className="flex flex-col max-h-[80vh]">
      {/* Header */}
      <div className="pb-3 flex items-start justify-between border-b border-slate-200">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">
            Invite members
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Type emails and press Enter or paste a comma-separated list.
          </p>
        </div>
        <button
          className="grid place-items-center size-9 rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms]"
          aria-label="Close"
          onClick={onClose}
        >
          <XIcon />
        </button>
      </div>

      {/* Body */}
      <div className="py-4 grid gap-3 overflow-y-auto">
        {/* Emails chips input */}
        <label className="text-sm text-slate-700">Emails</label>
        <div className="rounded-2xl border border-slate-300 bg-white p-2 shadow-sm focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-400 min-h-[84px] transition-all duration-[120ms]">
          <div className="flex flex-wrap gap-1.5">
            {allChips.map(({ value, ok }) => (
              <Chip key={value} value={value} ok={ok} onRemove={() => removeChip(value)} />
            ))}
            <input
              ref={inputRef}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              placeholder={allChips.length ? "" : "Enter emails, separated by commas"}
              className="flex-1 min-w-[220px] px-2 py-2 outline-none text-sm placeholder:text-slate-400"
              disabled={loading}
            />
          </div>
          {invalidEmails.length > 0 && (
            <p className="mt-2 text-xs text-rose-600">
              Invalid: {invalidEmails.slice(0, 3).join(", ")}
              {invalidEmails.length > 3 ? ` +${invalidEmails.length - 3} more` : ""}
            </p>
          )}
        </div>

        {/* Role select */}
        <div className="grid gap-1">
          <label className="text-sm text-slate-700">Role</label>
          <div className="relative">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              disabled={loading}
              className="appearance-none w-full rounded-2xl border border-slate-300 bg-white pr-10 pl-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400 hover:bg-slate-50 transition-colors duration-[120ms] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 transition-transform duration-[120ms]">
              <CaretDownIcon />
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Admins can manage billing and workspace settings; Members can manage projects and tasks.
          </p>
        </div>

        {/* Informational state for partial failures */}
        {showInformationalState && (
          <div className="mt-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-medium text-slate-900">
                Invite Results
              </div>
              <div className="text-xs text-slate-500">
                {result.sent > 0 && (
                  <span className="text-emerald-700">
                    {result.sent} sent
                  </span>
                )}
                {result.sent > 0 && result.failed > 0 && (
                  <span className="mx-1">•</span>
                )}
                {result.failed > 0 && (
                  <span className="text-red-700">
                    {result.failed} failed
                  </span>
                )}
              </div>
            </div>

            <ul className="max-h-60 overflow-auto divide-y rounded-xl border border-slate-200 bg-white text-sm">
              {result.results.map((r: any) => (
                <li
                  key={r.email}
                  className="flex items-start justify-between p-3 hover:bg-slate-50 transition-colors duration-[120ms]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium break-all text-slate-900">
                      {r.email}
                    </div>
                    {r.inviteUrl && !r.ok && (
                      <a
                        href={r.inviteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-indigo-600 hover:underline inline-flex items-center gap-1 mt-1"
                        onClick={(e) => {
                          e.preventDefault()
                          navigator.clipboard.writeText(r.inviteUrl)
                          showToast({
                            type: "success",
                            message: "Invite link copied to clipboard",
                            duration: 3000,
                          })
                        }}
                      >
                        Copy invite link
                      </a>
                    )}
                    {!r.ok && r.error && (
                      <div className="text-xs text-red-600 mt-1">
                        {r.error}
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 pl-3">
                    {r.ok ? (
                      <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                        Success
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] bg-red-50 text-red-700 ring-1 ring-red-200">
                        Failed
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
        <div className="text-xs text-slate-500">
          {validEmails.length} ready • {invalidEmails.length} need fixing
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms]"
          >
            Cancel
          </button>
          <button
            onClick={handleSend}
            disabled={!canSend}
            className={`rounded-xl px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-[120ms] ${
              canSend
                ? "bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-400 active:scale-[0.98]"
                : "bg-slate-200 text-slate-500 cursor-not-allowed"
            }`}
          >
            {loading ? "Sending…" : "Send Invites"}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ====== Components ====== */
function Chip({ value, ok, onRemove }: { value: string; ok: boolean; onRemove: () => void }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-xl px-2 py-1 text-xs shadow-sm animate-[chip-in_120ms_cubic-bezier(0.34,1.56,0.64,1)_both] ${
        ok
          ? "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200"
          : "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
      }`}
    >
      {value}
      <button
        type="button"
        className={`grid place-items-center size-5 rounded-md transition-colors duration-[120ms] ${
          ok ? "hover:bg-indigo-100 text-indigo-700" : "hover:bg-rose-100 text-rose-700"
        }`}
        onClick={onRemove}
        aria-label={`Remove ${value}`}
      >
        <XIconSmall />
      </button>
    </span>
  )
}

/* ====== Icons ====== */
function XIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

function XIconSmall() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function CaretDownIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M6 9l6 6 6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
