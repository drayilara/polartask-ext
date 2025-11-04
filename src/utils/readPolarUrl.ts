// src/utils/readPolarUrl.ts
// Reads invite/workspace params from the current URL hash.
// Example handled: https://mail.google.com/.../#polartask?inviteId=AAA&workspaceId=BBB&email=alice@company.com&workspaceName=Engineering%20Team
export function readPolarParamsFromLocation() {
    const hash = window.location.hash || ""
    console.log("[PolarTask] readPolarParams: Parsing hash:", hash)

    const qIndex = hash.indexOf("?")
    if (qIndex < 0) {
      console.log("[PolarTask] readPolarParams: No query string found in hash")
      return { inviteId: null, workspaceId: null, email: null, workspaceName: null, activeProjectId: null }
    }

    const queryString = hash.slice(qIndex + 1)
    console.log("[PolarTask] readPolarParams: Query string:", queryString)

    const qs = new URLSearchParams(queryString)
    const inviteId = qs.get("inviteId")
    const workspaceId = qs.get("workspaceId")
    const email = qs.get("email")
    const workspaceName = qs.get("workspaceName")
    const activeProjectId = qs.get("projectId") // URL param is "projectId", returned as "activeProjectId"

    const result = { inviteId, workspaceId, email, workspaceName, activeProjectId }
    console.log("[PolarTask] readPolarParams: Parsed params:", result)
    return result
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