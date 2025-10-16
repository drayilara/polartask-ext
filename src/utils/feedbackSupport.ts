// src/utils/feedbackSupport.ts
import { addDoc, collection, serverTimestamp, query, where, getDocs, Timestamp, doc, getDoc } from "firebase/firestore"
import { db } from "./firebase"
import type { UserDoc } from "~/hooks/useUser"

export type SupportCategory = "bug_report" | "feature_request" | "general_question" | "account_issue" | "technical_support"

export type SupportRequestMetadata = {
  user: {
    uid: string
    email: string | null
    displayName: string | null
    photoURL: string | null
  }
  workspace: {
    id: string | null
    name: string | null
    role: string | null
  }
  browser: {
    userAgent: string
    language: string
    screenResolution: string
  }
  extension: {
    version: string
  }
  context: {
    currentURL: string
    timestamp: any
  }
  system: {
    platform: string
    timezone: string
  }
}

export type SupportRequestDoc = {
  id: string
  userId: string
  type: SupportCategory
  message: string
  metadata: SupportRequestMetadata
  status: "open"
  createdAt: any
}

export type FeedbackDoc = {
  id: string
  userId: string
  message: string
  metadata: SupportRequestMetadata
  createdAt: any
}

/**
 * Collect comprehensive metadata about the current context
 */
function collectMetadata(userDoc: UserDoc | null, workspaceName: string | null, workspaceRole: string | null, contactEmail?: string): SupportRequestMetadata {
  const isAnonymous = !userDoc || !userDoc.uid

  return {
    user: {
      uid: isAnonymous ? "anonymous" : userDoc.uid,
      email: isAnonymous ? (contactEmail || null) : (userDoc.email || null),
      displayName: isAnonymous ? null : (userDoc.displayName || null),
      photoURL: isAnonymous ? null : (userDoc.photoURL || userDoc.customPhotoURL || null),
    },
    workspace: {
      id: isAnonymous ? null : (userDoc?.activeWorkspaceId || null),
      name: isAnonymous ? null : workspaceName,
      role: isAnonymous ? null : workspaceRole,
    },
    browser: {
      userAgent: navigator.userAgent,
      language: navigator.language,
      screenResolution: `${window.screen.width}x${window.screen.height}`,
    },
    extension: {
      version: chrome.runtime.getManifest().version,
    },
    context: {
      currentURL: window.location.href,
      timestamp: serverTimestamp(),
    },
    system: {
      platform: navigator.platform,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  }
}

/**
 * Check rate limiting - max 5 submissions per day
 */
async function checkRateLimit(userId: string, collectionName: "support-requests" | "feedback"): Promise<boolean> {
  const now = new Date()
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)

  const q = query(
    collection(db, collectionName),
    where("userId", "==", userId),
    where("createdAt", ">=", Timestamp.fromDate(oneDayAgo))
  )

  const snapshot = await getDocs(q)
  return snapshot.size < 5
}

/**
 * Get workspace details for a user
 */
async function getWorkspaceDetails(userDoc: UserDoc | null): Promise<{ name: string | null; role: string | null }> {
  if (!userDoc?.activeWorkspaceId) {
    return { name: null, role: null }
  }

  try {
    // Get workspace name
    const workspaceRef = doc(db, "workspaces", userDoc.activeWorkspaceId)
    const workspaceSnap = await getDoc(workspaceRef)
    const workspaceName = workspaceSnap.exists() ? (workspaceSnap.data()?.name || null) : null

    // Get user's role in workspace
    const memberRef = doc(db, `workspaces/${userDoc.activeWorkspaceId}/members`, userDoc.uid)
    const memberSnap = await getDoc(memberRef)
    const workspaceRole = memberSnap.exists() ? (memberSnap.data()?.role || null) : null

    return { name: workspaceName, role: workspaceRole }
  } catch (error) {
    console.error("Failed to fetch workspace details:", error)
    return { name: null, role: null }
  }
}

/**
 * Submit a support request
 */
export async function submitSupportRequest(
  category: SupportCategory,
  message: string,
  userDoc: UserDoc | null,
  contactEmail?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Validate input
    const trimmedMessage = message.trim()
    if (trimmedMessage.length < 10) {
      return { success: false, error: "Please provide at least 10 characters" }
    }

    const userId = userDoc?.uid || "anonymous"

    // Check rate limit
    const canSubmit = await checkRateLimit(userId, "support-requests")
    if (!canSubmit) {
      return { success: false, error: "You've reached the maximum of 5 support requests per day. Please try again later." }
    }

    // Get workspace details
    const { name: workspaceName, role: workspaceRole } = await getWorkspaceDetails(userDoc)

    // Collect metadata
    const metadata = collectMetadata(userDoc, workspaceName, workspaceRole, contactEmail)

    // Save to Firestore
    const docRef = await addDoc(collection(db, "support-requests"), {
      userId,
      type: category,
      message: trimmedMessage,
      metadata,
      status: "open",
      createdAt: serverTimestamp(),
    })

    // Send to Slack
    try {
      await sendToSlack("support", {
        category,
        message: trimmedMessage,
        metadata,
        requestId: docRef.id,
      })
    } catch (slackError) {
      console.error("Failed to send to Slack:", slackError)
      // Don't fail the whole operation if Slack fails
    }

    return { success: true }
  } catch (error: any) {
    console.error("Failed to submit support request:", error)
    return { success: false, error: error?.message || "Failed to submit request" }
  }
}

/**
 * Submit feedback
 */
export async function submitFeedback(
  message: string,
  userDoc: UserDoc | null
): Promise<{ success: boolean; error?: string }> {
  try {
    // Validate input
    const trimmedMessage = message.trim()
    if (trimmedMessage.length < 10) {
      return { success: false, error: "Please provide at least 10 characters" }
    }

    const userId = userDoc?.uid || "anonymous"

    // Check rate limit
    const canSubmit = await checkRateLimit(userId, "feedback")
    if (!canSubmit) {
      return { success: false, error: "You've reached the maximum of 5 feedback submissions per day. Please try again later." }
    }

    // Get workspace details
    const { name: workspaceName, role: workspaceRole } = await getWorkspaceDetails(userDoc)

    // Collect metadata
    const metadata = collectMetadata(userDoc, workspaceName, workspaceRole)

    // Save to Firestore
    const docRef = await addDoc(collection(db, "feedback"), {
      userId,
      message: trimmedMessage,
      metadata,
      createdAt: serverTimestamp(),
    })

    // Send to Slack
    try {
      await sendToSlack("feedback", {
        message: trimmedMessage,
        metadata,
        feedbackId: docRef.id,
      })
    } catch (slackError) {
      console.error("Failed to send to Slack:", slackError)
      // Don't fail the whole operation if Slack fails
    }

    return { success: true }
  } catch (error: any) {
    console.error("Failed to submit feedback:", error)
    return { success: false, error: error?.message || "Failed to submit feedback" }
  }
}

/**
 * Send notification to Slack via background script
 */
async function sendToSlack(type: "support" | "feedback", data: any): Promise<void> {
  try {
    const response = await chrome.runtime.sendMessage({
      type: "SEND_SLACK_NOTIFICATION",
      payload: { type, data },
    })

    if (!response?.ok) {
      console.warn(`[Feedback] Failed to send to Slack: ${response?.error || "Unknown error"}`)
      // Don't throw - we don't want to fail the whole operation if Slack fails
    }
  } catch (error) {
    console.warn(`[Feedback] Failed to send to Slack:`, error)
    // Don't throw - we don't want to fail the whole operation if Slack fails
  }
}

/**
 * Get category display name
 */
export function getCategoryLabel(category: SupportCategory): string {
  const labels: Record<SupportCategory, string> = {
    bug_report: "Bug Report",
    feature_request: "Feature Request",
    general_question: "General Question",
    account_issue: "Account Issue",
    technical_support: "Technical Support",
  }
  return labels[category]
}
