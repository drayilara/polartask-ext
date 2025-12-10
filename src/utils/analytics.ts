// src/utils/analytics.ts
// PostHog removed - Analytics temporarily disabled

export function initAnalytics(userId?: string) {
  // No-op: Analytics disabled
}

export function identifyUser(userId: string, properties?: {
  email?: string
  displayName?: string
  createdAt?: Date
}) {
  // No-op: Analytics disabled
}

export function setUserProperties(properties: any) {
  // No-op: Analytics disabled
}

export const track = {
  userSignedUp: () => {},
  userLoggedIn: () => {},
  workspaceCreated: (...args: any[]) => {},
  workspaceSwitched: (...args: any[]) => {},
  workspaceUpdated: (...args: any[]) => {},
  workspaceDeleted: (...args: any[]) => {},
  inviteSent: (...args: any[]) => {},
  inviteAccepted: (...args: any[]) => {},
  inviteFailed: (...args: any[]) => {},
  inviteCanceled: (...args: any[]) => {},
  memberInvited: (...args: any[]) => {},
  memberRemoved: (...args: any[]) => {},
  memberRoleChanged: (...args: any[]) => {},
  projectCreated: (...args: any[]) => {},
  projectUpdated: (...args: any[]) => {},
  projectDeleted: (...args: any[]) => {},
  projectSwitched: (...args: any[]) => {},
  taskCreated: (...args: any[]) => {},
  taskCompleted: (...args: any[]) => {},
  taskUpdated: (...args: any[]) => {},
  taskDeleted: (...args: any[]) => {},
  taskStatusChanged: (...args: any[]) => {},
  viewSwitched: (...args: any[]) => {},
  layoutSwitched: (...args: any[]) => {},
  extensionOpened: (...args: any[]) => {},
  filtersApplied: (...args: any[]) => {},
  searchPerformed: (...args: any[]) => {},
  searchUsed: (...args: any[]) => {},
  quickFilterApplied: (...args: any[]) => {},
  helpModalOpened: (...args: any[]) => {},
  supportRequestSent: (...args: any[]) => {},
  feedbackSubmitted: (...args: any[]) => {},
  feedbackModalOpened: () => {},
  errorOccurred: (...args: any[]) => {},
  operationFailed: (...args: any[]) => {},
  activationMilestoneReached: (...args: any[]) => {},
  sessionUpdated: (...args: any[]) => {},
}

export function resetAnalytics() {
  // No-op: Analytics disabled
}
