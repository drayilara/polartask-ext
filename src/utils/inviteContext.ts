// src/utils/inviteContext.ts
// Store the invite context so Gmail can't eat it when users bounce around.

export type InviteCtx = {
  inviteId?: string | null
  workspaceId?: string | null
  email?: string | null
  workspaceName?: string | null
  activeProjectId?: string | null
}
const KEY = "pt_invite_ctx"
const REDIRECT_FLAG_KEY = "pt_invite_redirect_completed"

function hasChromeStorage() {
  // MV3 service worker + content scripts have chrome.storage.local
  return typeof chrome !== "undefined" && !!chrome.storage?.local
}

export async function saveInviteContext(ctx: InviteCtx) {
  if (!ctx?.inviteId && !ctx?.workspaceId && !ctx?.email && !ctx?.workspaceName) {
    console.log("[PolarTask] inviteContext: saveInviteContext called with empty context, skipping")
    return
  }

  console.log("[PolarTask] inviteContext: Saving invite context:", ctx)
  if (hasChromeStorage()) {
    console.log("[PolarTask] inviteContext: Using chrome.storage.local")
    await chrome.storage.local.set({ [KEY]: ctx })
    console.log("[PolarTask] inviteContext: Context saved successfully to chrome.storage")
  } else {
    console.log("[PolarTask] inviteContext: Using localStorage fallback")
    localStorage.setItem(KEY, JSON.stringify(ctx))
    console.log("[PolarTask] inviteContext: Context saved successfully to localStorage")
  }
}

export async function getInviteContext(): Promise<InviteCtx | null> {
  console.log("[PolarTask] inviteContext: Getting invite context...")
  if (hasChromeStorage()) {
    console.log("[PolarTask] inviteContext: Using chrome.storage.local")
    const res = await chrome.storage.local.get(KEY)
    const ctx = (res?.[KEY] as InviteCtx) || null
    console.log("[PolarTask] inviteContext: Retrieved from chrome.storage:", ctx)
    return ctx
  } else {
    console.log("[PolarTask] inviteContext: Using localStorage fallback")
    const raw = localStorage.getItem(KEY)
    const ctx = raw ? (JSON.parse(raw) as InviteCtx) : null
    console.log("[PolarTask] inviteContext: Retrieved from localStorage:", ctx)
    return ctx
  }
}

export async function clearInviteContext() {
  console.log("[PolarTask] inviteContext: Clearing invite context and redirect flag")
  if (hasChromeStorage()) {
    await chrome.storage.local.remove([KEY, REDIRECT_FLAG_KEY])
    console.log("[PolarTask] inviteContext: Cleared both context and redirect flag from chrome.storage")
  } else {
    localStorage.removeItem(KEY)
    localStorage.removeItem(REDIRECT_FLAG_KEY)
    console.log("[PolarTask] inviteContext: Cleared both context and redirect flag from localStorage")
  }
}

// Redirect completion flag management
// Used to ensure auto-redirect to #polartask only happens once

export async function setRedirectCompleted() {
  console.log("[PolarTask] inviteContext: Setting redirect completed flag")
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [REDIRECT_FLAG_KEY]: true })
    console.log("[PolarTask] inviteContext: Redirect flag set in chrome.storage")
  } else {
    localStorage.setItem(REDIRECT_FLAG_KEY, "true")
    console.log("[PolarTask] inviteContext: Redirect flag set in localStorage")
  }
}

export async function hasRedirectCompleted(): Promise<boolean> {
  console.log("[PolarTask] inviteContext: Checking if redirect completed...")
  if (hasChromeStorage()) {
    const res = await chrome.storage.local.get(REDIRECT_FLAG_KEY)
    const completed = res?.[REDIRECT_FLAG_KEY] === true
    console.log("[PolarTask] inviteContext: Redirect completed?", completed)
    return completed
  } else {
    const completed = localStorage.getItem(REDIRECT_FLAG_KEY) === "true"
    console.log("[PolarTask] inviteContext: Redirect completed?", completed)
    return completed
  }
}

export async function clearRedirectCompleted() {
  console.log("[PolarTask] inviteContext: Clearing redirect completed flag")
  if (hasChromeStorage()) {
    await chrome.storage.local.remove(REDIRECT_FLAG_KEY)
    console.log("[PolarTask] inviteContext: Redirect flag cleared from chrome.storage")
  } else {
    localStorage.removeItem(REDIRECT_FLAG_KEY)
    console.log("[PolarTask] inviteContext: Redirect flag cleared from localStorage")
  }
}