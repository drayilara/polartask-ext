// src/utils/readPolarUrl.ts
// Reads invite/workspace params from the current URL hash.
// Example handled: https://mail.google.com/.../#polartask?inviteId=AAA&workspaceId=BBB&email=alice@company.com&workspaceName=Engineering%20Team
export function readPolarParamsFromLocation() {
    const hash = window.location.hash || ""
    const qIndex = hash.indexOf("?")
    if (qIndex < 0) return { inviteId: null, workspaceId: null, email: null, workspaceName: null }

    const qs = new URLSearchParams(hash.slice(qIndex + 1))
    const inviteId = qs.get("inviteId")
    const workspaceId = qs.get("workspaceId")
    const email = qs.get("email")
    const workspaceName = qs.get("workspaceName")
    return { inviteId, workspaceId, email, workspaceName }
  }

export const POLAR_HASH = "#polartask"

// "#polartask?inviteId=..." -> "polartask"
export function hashPath(): string {
  const h = location.hash || ""
  return h.replace(/^#/, "").split("?")[0] || ""
}

// Does the current hash represent the PolarTask route (with or without query)?
export function isPolarHash(): boolean {
  return location.hash.toLowerCase().startsWith(`${POLAR_HASH}`.toLowerCase())
}

// Build the invite/workspace suffix from sessionStorage (if you saved it earlier)
export function getSavedPolarSuffix(): string {
  const inviteId = sessionStorage.getItem("pt_inviteId")
  const workspaceId = sessionStorage.getItem("pt_workspaceId")
  const email = sessionStorage.getItem("pt_email")
  const workspaceName = sessionStorage.getItem("pt_workspaceName")
  const params = new URLSearchParams()
  if (inviteId) params.set("inviteId", inviteId)
  if (workspaceId) params.set("workspaceId", workspaceId)
  if (email) params.set("email", email)
  if (workspaceName) params.set("workspaceName", workspaceName)
  const s = params.toString()
  return s ? `?${s}` : ""
}
  
  // Backward compat: if your code imports readPolarParams, forward to the new name.
  export const readPolarParams = readPolarParamsFromLocation