// src/utils/inviteContext.ts
// Store the invite context so Gmail can't eat it when users bounce around.

export type InviteCtx = {
  inviteId?: string | null
  workspaceId?: string | null
  email?: string | null
  workspaceName?: string | null
}
const KEY = "pt_invite_ctx"

function hasChromeStorage() {
  // MV3 service worker + content scripts have chrome.storage.local
  return typeof chrome !== "undefined" && !!chrome.storage?.local
}

export async function saveInviteContext(ctx: InviteCtx) {
  if (!ctx?.inviteId && !ctx?.workspaceId && !ctx?.email && !ctx?.workspaceName) return
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [KEY]: ctx })
  } else {
    localStorage.setItem(KEY, JSON.stringify(ctx))
  }
}

export async function getInviteContext(): Promise<InviteCtx | null> {
  if (hasChromeStorage()) {
    const res = await chrome.storage.local.get(KEY)
    return (res?.[KEY] as InviteCtx) || null
  } else {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as InviteCtx) : null
  }
}

export async function clearInviteContext() {
  if (hasChromeStorage()) {
    await chrome.storage.local.remove(KEY)
  } else {
    localStorage.removeItem(KEY)
  }
}