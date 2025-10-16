// src/utils/analytics.ts
import posthog from 'posthog-js'

let isInitialized = false

/**
 * Initialize PostHog analytics
 * Should be called once when the app loads
 */
export function initAnalytics(userId?: string) {
  if (typeof window === 'undefined') return
  if (isInitialized) return

  const apiKey = process.env.PLASMO_PUBLIC_POSTHOG_KEY
  const apiHost = process.env.PLASMO_PUBLIC_POSTHOG_API_HOST || 'https://eu.i.posthog.com'
  const uiHost = process.env.PLASMO_PUBLIC_POSTHOG_UI_HOST || 'https://eu.posthog.com'

  if (!apiKey) {
    console.warn('[Analytics] PostHog API key not configured')
    return
  }

  try {
    posthog.init(apiKey, {
      api_host: apiHost,
      ui_host: uiHost,
      autocapture: false, // Manual tracking for Chrome extension
      capture_pageview: false, // No traditional pageviews in extension
      persistence: 'localStorage',
      disable_external_dependency_loading: true, // Prevents loading toolbar and session recording scripts
      advanced_disable_decide: true, // CRITICAL: Disables feature flags, experiments, and /decide/ endpoint calls
      loaded: (posthog) => {
        if (userId) {
          posthog.identify(userId)
        }
      }
    })
    isInitialized = true
    console.log('[Analytics] PostHog initialized successfully')
  } catch (error) {
    console.error('[Analytics] Failed to initialize PostHog:', error)
  }
}

/**
 * Identify user with PostHog
 */
export function identifyUser(userId: string, properties?: {
  email?: string
  displayName?: string
  createdAt?: Date
}) {
  if (!isInitialized) return

  try {
    posthog.identify(userId, properties)
  } catch (error) {
    console.error('[Analytics] Failed to identify user:', error)
  }
}

/**
 * Set user properties
 */
export function setUserProperties(properties: {
  email?: string
  displayName?: string
  workspaceCount?: number
  taskCount?: number
  role?: string
  activeWorkspaceId?: string
  // Engagement metrics
  lastActiveAt?: string
  daysSinceLastActive?: number
  totalSessions?: number
  // Task metrics
  totalTasksCreated?: number
  totalTasksCompleted?: number
  taskCompletionRate?: number
  daysSinceLastCompletion?: number
  // Feature adoption
  hasUsedTeamView?: boolean
  hasUsedMyTasksView?: boolean
  hasInvitedMembers?: boolean
  // Activation stage
  activationStage?: 'workspace_created' | 'project_created' | 'task_created' | 'task_completed' | 'collaborated'
}) {
  if (!isInitialized) return

  try {
    posthog.people.set(properties)
  } catch (error) {
    console.error('[Analytics] Failed to set user properties:', error)
  }
}

/**
 * Track events throughout the application
 */
export const track = {
  // ============================================================================
  // User Lifecycle Events
  // ============================================================================
  userSignedUp: () => {
    if (!isInitialized) return
    try {
      posthog.capture('user_signed_up')
    } catch (error) {
      console.error('[Analytics] Failed to track user_signed_up:', error)
    }
  },

  userLoggedIn: () => {
    if (!isInitialized) return
    try {
      posthog.capture('user_logged_in')
    } catch (error) {
      console.error('[Analytics] Failed to track user_logged_in:', error)
    }
  },

  // ============================================================================
  // Workspace Events
  // ============================================================================
  workspaceCreated: (workspaceId: string, name: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('workspace_created', {
        workspaceId,
        name
      })
    } catch (error) {
      console.error('[Analytics] Failed to track workspace_created:', error)
    }
  },

  workspaceSwitched: (workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('workspace_switched', {
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track workspace_switched:', error)
    }
  },

  workspaceUpdated: (workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('workspace_updated', {
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track workspace_updated:', error)
    }
  },

  workspaceDeleted: (workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('workspace_deleted', {
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track workspace_deleted:', error)
    }
  },

  // ============================================================================
  // Member Management & Invite Events
  // ============================================================================
  inviteSent: (emailCount: number, role: 'member' | 'admin', workspaceId: string, successCount?: number, failedCount?: number) => {
    if (!isInitialized) return
    try {
      posthog.capture('invite_sent', {
        emailCount,
        role,
        workspaceId,
        successCount: successCount || emailCount,
        failedCount: failedCount || 0
      })
    } catch (error) {
      console.error('[Analytics] Failed to track invite_sent:', error)
    }
  },

  inviteAccepted: (inviteId: string, workspaceId: string, userId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('invite_accepted', {
        inviteId,
        workspaceId,
        userId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track invite_accepted:', error)
    }
  },

  inviteFailed: (inviteId: string, failureCode: string, workspaceId?: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('invite_failed', {
        inviteId,
        failureCode,
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track invite_failed:', error)
    }
  },

  inviteCanceled: (inviteId: string, workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('invite_canceled', {
        inviteId,
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track invite_canceled:', error)
    }
  },

  memberInvited: (role: 'member' | 'admin', workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('member_invited', {
        role,
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track member_invited:', error)
    }
  },

  memberRemoved: (workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('member_removed', {
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track member_removed:', error)
    }
  },

  memberRoleChanged: (newRole: 'member' | 'admin', workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('member_role_changed', {
        newRole,
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track member_role_changed:', error)
    }
  },

  // ============================================================================
  // Project Events
  // ============================================================================
  projectCreated: (projectId: string, workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('project_created', {
        projectId,
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track project_created:', error)
    }
  },

  projectUpdated: (projectId: string, workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('project_updated', {
        projectId,
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track project_updated:', error)
    }
  },

  projectDeleted: (projectId: string, workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('project_deleted', {
        projectId,
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track project_deleted:', error)
    }
  },

  projectSwitched: (projectId: string, workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('project_switched', {
        projectId,
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track project_switched:', error)
    }
  },

  // ============================================================================
  // Task Events
  // ============================================================================
  taskCreated: (props: {
    taskId: string
    workspaceId: string
    projectId: string
    status: string
    priority: string
    hasAssignees: boolean
    assigneeCount: number
    hasSubtasks: boolean
    hasTags: boolean
    hasDueDate: boolean
    fromView: 'team' | 'myTasks'
    creatorIsAssignee?: boolean
    hasMultipleAssignees?: boolean
  }) => {
    if (!isInitialized) return
    try {
      posthog.capture('task_created', props)
    } catch (error) {
      console.error('[Analytics] Failed to track task_created:', error)
    }
  },

  taskCompleted: (props: {
    taskId: string
    workspaceId: string
    projectId: string
    timeToCompleteMs: number
    fromView: 'team' | 'myTasks'
  }) => {
    if (!isInitialized) return
    try {
      posthog.capture('task_completed', props)
    } catch (error) {
      console.error('[Analytics] Failed to track task_completed:', error)
    }
  },

  taskUpdated: (props: {
    taskId: string
    workspaceId: string
    projectId: string
    fieldsChanged: string[]
  }) => {
    if (!isInitialized) return
    try {
      posthog.capture('task_updated', props)
    } catch (error) {
      console.error('[Analytics] Failed to track task_updated:', error)
    }
  },

  taskDeleted: (props: {
    taskId: string
    workspaceId: string
    projectId: string
  }) => {
    if (!isInitialized) return
    try {
      posthog.capture('task_deleted', props)
    } catch (error) {
      console.error('[Analytics] Failed to track task_deleted:', error)
    }
  },

  taskStatusChanged: (props: {
    taskId: string
    workspaceId: string
    projectId: string
    fromStatus: string
    toStatus: string
    viaMethod: 'drag' | 'toggle' | 'edit'
  }) => {
    if (!isInitialized) return
    try {
      posthog.capture('task_status_changed', props)
    } catch (error) {
      console.error('[Analytics] Failed to track task_status_changed:', error)
    }
  },

  // ============================================================================
  // View & Navigation Events
  // ============================================================================
  viewSwitched: (view: 'team' | 'myTasks', workspaceId: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('view_switched', {
        view,
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track view_switched:', error)
    }
  },

  extensionOpened: (workspaceId?: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('extension_opened', {
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track extension_opened:', error)
    }
  },

  // ============================================================================
  // Filter & Search Events
  // ============================================================================
  filtersApplied: (props: {
    workspaceId: string
    activeFiltersCount: number
    hasSearchQuery: boolean
    hasQuickFilter: boolean
    hasAdvancedFilters: boolean
  }) => {
    if (!isInitialized) return
    try {
      posthog.capture('filters_applied', props)
    } catch (error) {
      console.error('[Analytics] Failed to track filters_applied:', error)
    }
  },

  searchPerformed: (workspaceId: string, queryLength: number) => {
    if (!isInitialized) return
    try {
      posthog.capture('search_performed', {
        workspaceId,
        queryLength
      })
    } catch (error) {
      console.error('[Analytics] Failed to track search_performed:', error)
    }
  },

  searchUsed: (workspaceId: string, queryLength: number) => {
    if (!isInitialized) return
    try {
      posthog.capture('search_used', {
        workspaceId,
        queryLength
      })
    } catch (error) {
      console.error('[Analytics] Failed to track search_used:', error)
    }
  },

  quickFilterApplied: (filterType: string, workspaceId: string, isEnabled: boolean) => {
    if (!isInitialized) return
    try {
      posthog.capture('quick_filter_applied', {
        filterType,
        workspaceId,
        isEnabled
      })
    } catch (error) {
      console.error('[Analytics] Failed to track quick_filter_applied:', error)
    }
  },

  // ============================================================================
  // Help & Support Events
  // ============================================================================
  helpModalOpened: (category?: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('help_modal_opened', {
        category
      })
    } catch (error) {
      console.error('[Analytics] Failed to track help_modal_opened:', error)
    }
  },

  supportRequestSent: (category: string, workspaceId?: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('support_request_sent', {
        category,
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track support_request_sent:', error)
    }
  },

  feedbackSubmitted: (workspaceId?: string) => {
    if (!isInitialized) return
    try {
      posthog.capture('feedback_submitted', {
        workspaceId
      })
    } catch (error) {
      console.error('[Analytics] Failed to track feedback_submitted:', error)
    }
  },

  feedbackModalOpened: () => {
    if (!isInitialized) return
    try {
      posthog.capture('feedback_modal_opened')
    } catch (error) {
      console.error('[Analytics] Failed to track feedback_modal_opened:', error)
    }
  },

  // ============================================================================
  // Error Events
  // ============================================================================
  errorOccurred: (props: {
    errorType: string
    errorMessage: string
    errorStack?: string
    context?: string
  }) => {
    if (!isInitialized) return
    try {
      posthog.capture('error_occurred', props)
    } catch (error) {
      console.error('[Analytics] Failed to track error_occurred:', error)
    }
  },

  operationFailed: (props: {
    operation: string
    errorMessage: string
    context?: string
  }) => {
    if (!isInitialized) return
    try {
      posthog.capture('operation_failed', props)
    } catch (error) {
      console.error('[Analytics] Failed to track operation_failed:', error)
    }
  },

  // ============================================================================
  // Activation & Churn Events
  // ============================================================================
  activationMilestoneReached: (milestone: 'first_workspace' | 'first_project' | 'first_task' | 'first_completion' | 'first_collaboration', props: {
    workspaceId?: string
    timeToMilestoneMs?: number
  }) => {
    if (!isInitialized) return
    try {
      posthog.capture('activation_milestone_reached', {
        milestone,
        ...props
      })
    } catch (error) {
      console.error('[Analytics] Failed to track activation_milestone_reached:', error)
    }
  },

  sessionUpdated: (props: {
    workspaceId?: string
    totalSessions: number
    daysSinceLastActive: number
  }) => {
    if (!isInitialized) return
    try {
      posthog.capture('session_updated', props)
    } catch (error) {
      console.error('[Analytics] Failed to track session_updated:', error)
    }
  }
}

/**
 * Reset analytics (for logout)
 */
export function resetAnalytics() {
  if (!isInitialized) return

  try {
    posthog.reset()
  } catch (error) {
    console.error('[Analytics] Failed to reset:', error)
  }
}
