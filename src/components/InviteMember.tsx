import React, { useState, useEffect } from "react"
import { useInvite } from "~/hooks/useInvite"
import { useUser } from "~/hooks/useUser"
import { useWorkspace } from "~/hooks/useWorkspace"

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function InviteMember() {
  const [emails, setEmails] = useState("")
  const [role, setRole] = useState("member")
  const { sendInvites, loading, error, result } = useInvite()
  const [inputError, setInputError] = useState<string | null>(null)
  const { userDoc } = useUser()
  const [payloadData, setPayloadData] = useState<any>(null)

  const { workspace: workspaceData } = useWorkspace(userDoc?.activeWorkspaceId)

  useEffect(() => {
    if (userDoc) setPayloadData(userDoc)
  }, [userDoc])

  const handleSend = () => {
    setInputError(null)

    if (!emails.trim()) {
      setInputError("Please enter at least one email.")
      return
    }

    // Split and clean
    const parsed = emails
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)

    if (!parsed.length) {
      setInputError("No valid emails found.")
      return
    }

    // Validate each
    const invalid = parsed.filter((e) => !emailRegex.test(e))
    if (invalid.length > 0) {
      setInputError(`Invalid email(s): ${invalid.join(", ")}`)
      return
    }

    // Remove duplicates
    const unique = Array.from(new Set(parsed))

    void sendInvites({
      workspaceId: payloadData?.activeWorkspaceId,
      workspaceName: workspaceData?.name ?? null,
      inviterName: payloadData?.displayName ?? null,
      inviterEmail: payloadData?.email ?? null,
      role,
      items: unique
    })
  }

  return (
    <div className="space-y-4">
      <textarea
        className="w-full border rounded-md p-2 text-sm"
        rows={3}
        placeholder="Enter emails, separated by commas"
        value={emails}
        onChange={(e) => {
          setEmails(e.target.value)
          if (inputError) setInputError(null)
        }}
      />

      <select
        className="w-full border rounded-md p-2 text-sm"
        value={role}
        onChange={(e) => setRole(e.target.value)}
      >
        <option value="member">Member</option>
        <option value="admin">Admin</option>
      </select>

      <button
        onClick={handleSend}
        disabled={loading}
        className="w-full bg-blue-600 text-white rounded-md py-2 text-sm hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? "Sending…" : "Send Invites"}
      </button>

      {/* Validation feedback */}
      {inputError && <div className="text-sm text-red-600">❌ {inputError}</div>}
      {error && <div className="text-sm text-red-600">❌ {error}</div>}

      {/* Results */}
      {result && (
        <>
          {/* All good → keep your original summary */}
          {result.ok && result.failed === 0 ? (
            <div className="text-sm text-green-600">
              ✅ Sent {result.sent} invite(s) as {result.role}.
            </div>
          ) : (
            // Mixed or all failed → show breakdown
            <div className="space-y-2">
              <div className="text-sm">
                {result.sent > 0 ? (
                  <span className="text-emerald-700">
                    ✅ {result.sent} sent
                  </span>
                ) : null}
                {result.failed > 0 ? (
                  <span className="ml-2 text-red-700">
                    ❌ {result.failed} failed
                  </span>
                ) : null}
                <span className="ml-2 text-gray-500">
                  (role: {result.role})
                </span>
              </div>

              <ul className="max-h-40 overflow-auto divide-y rounded-md border text-sm">
                {result.results.map((r: any) => (
                  <li key={r.email} className="flex items-start justify-between p-2">
                    <div className="min-w-0">
                      <div className="font-medium break-all">{r.email}</div>
                      {r.inviteUrl && r.ok && (
                        <a
                          href={r.inviteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-blue-600 hover:underline"
                        >
                          Copy/open invite link
                        </a>
                      )}
                      {!r.ok && r.error && (
                        <div className="text-xs text-red-600 mt-0.5">
                          {r.error}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 pl-3">
                      {r.ok ? (
                        <span className="inline-flex items-center rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          Success
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                          Failed
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  )
}