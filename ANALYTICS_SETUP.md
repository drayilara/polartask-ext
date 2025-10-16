# PostHog Analytics - Setup Complete ✅

## Overview
PostHog analytics has been successfully integrated into PolarTask. This document outlines what's been implemented and what remains.

## ✅ Completed Integrations

### 1. Core Setup
- **Package installed**: `posthog-js@1.275.2`
- **Environment variables**: Added to `.env.development`
  - `PLASMO_PUBLIC_POSTHOG_KEY=phc_DrjiHYlQh583F3L8OGkn2OoWhtfJJNeJnVp6V1P6FlR`
  - `PLASMO_PUBLIC_POSTHOG_API_HOST=https://eu.i.posthog.com` (EU Cloud ingestion endpoint)
  - `PLASMO_PUBLIC_POSTHOG_UI_HOST=https://eu.posthog.com` (EU Cloud dashboard)
- **Permissions**: Added PostHog domains to `package.json` host_permissions
- **Utility file**: Created `src/utils/analytics.ts` with comprehensive tracking functions
- **Browser Extension Config**:
  - `disable_external_dependency_loading: true` to prevent loading external scripts (toolbar, session recording)
  - `advanced_disable_decide: true` to disable feature flags and `/decide/` endpoint calls
  - `api_host` set to EU ingestion endpoint (`eu.i.posthog.com`)
  - `ui_host` set to EU dashboard endpoint (`eu.posthog.com`)

### 2. Canvas.tsx (Entry Point)
✅ **Implemented**:
- PostHog initialization on app load
- User identification when authenticated
- **Session tracking**: lastActiveAt, daysSinceLastActive, totalSessions
- User properties set (email, displayName, workspaceCount, activeWorkspaceId, engagement metrics)
- Extension opened tracking with session updates
- Analytics reset on logout
- **Global error tracking** (JavaScript errors + unhandled promise rejections)

### 3. Welcome.tsx (Authentication)
✅ **Implemented**:
- User login tracking when clicking "Sign in with Google"

### 4. Dashboard.tsx (Workspace Management)
✅ **Implemented**:
- `workspace_created` - When user creates new workspace
- `workspace_switched` - When user switches between workspaces
- `workspace_updated` - When workspace name is changed
- `workspace_deleted` - When workspace is deleted
- `view_switched` - When toggling between Team View and My Tasks View

### 5. DashProjects.tsx (Team View - Task Management)
✅ **Implemented**:
- `project_created` - When user creates new project
- `project_updated` - When project details are updated
- `project_deleted` - When project is deleted
- `project_switched` - When user switches active project
- `task_created` - When task is created (with collaboration signals: hasMultipleAssignees, creatorIsAssignee, etc.)
- `task_updated` - When task is edited (tracks which fields changed)
- `task_deleted` - When task is deleted
- `task_status_changed` - When task is moved between columns (drag-and-drop or status change)
- `task_completed` - When task moves to "done" status (includes timeToCompleteMs for velocity tracking)

### 6. MyTasksView.tsx (Personal Tasks - Task Management)
✅ **Implemented**:
- All task events from DashProjects with `fromView: 'myTasks'` parameter
- Task creation, updates, deletion tracking
- Inline completion toggle tracking with time-to-complete metrics
- Status change tracking via drag or toggle method

### 7. Package.json
✅ **Implemented**:
- Added PostHog domain permissions:
  - `https://eu.i.posthog.com/*`
  - `https://eu-assets.i.posthog.com/*`
  - `https://*.posthog.com/*`

---

## 📊 Complete Event Reference

### User Lifecycle Events
| Event | Properties | Purpose |
|-------|-----------|----------|
| `user_signed_up` | - | First-time user registration |
| `user_logged_in` | - | User authentication |
| `extension_opened` | `workspaceId` | App launch tracking (DAU metric) |
| `session_updated` | `workspaceId`, `totalSessions`, `daysSinceLastActive` | Churn detection signal |

### Workspace Events
| Event | Properties | Purpose |
|-------|-----------|----------|
| `workspace_created` | `workspaceId`, `name` | Activation milestone |
| `workspace_switched` | `workspaceId` | Context switching behavior |
| `workspace_updated` | `workspaceId` | Workspace management |
| `workspace_deleted` | `workspaceId` | Churn signal |

### Project Events
| Event | Properties | Purpose |
|-------|-----------|----------|
| `project_created` | `projectId`, `workspaceId` | Activation milestone |
| `project_switched` | `projectId`, `workspaceId` | Navigation patterns |
| `project_updated` | `projectId`, `workspaceId` | Project management |
| `project_deleted` | `projectId`, `workspaceId` | Content cleanup |

### Task Lifecycle Events
| Event | Properties | Purpose |
|-------|-----------|----------|
| `task_created` | `taskId`, `workspaceId`, `projectId`, `status`, `priority`, `hasAssignees`, `assigneeCount`, `hasSubtasks`, `hasTags`, `hasDueDate`, `fromView`, `creatorIsAssignee`, `hasMultipleAssignees` | Activation milestone + collaboration signals |
| `task_updated` | `taskId`, `workspaceId`, `projectId`, `fieldsChanged[]` | Task refinement patterns |
| `task_deleted` | `taskId`, `workspaceId`, `projectId` | Task cleanup |
| `task_status_changed` | `taskId`, `workspaceId`, `projectId`, `fromStatus`, `toStatus`, `viaMethod` | Workflow progression |
| `task_completed` | `taskId`, `workspaceId`, `projectId`, `timeToCompleteMs`, `fromView` | Velocity metric (KEY for engagement) |

### Navigation Events
| Event | Properties | Purpose |
|-------|-----------|----------|
| `view_switched` | `view` ('team' \| 'myTasks'), `workspaceId` | Feature adoption tracking |

### Member Management Events
| Event | Properties | Purpose |
|-------|-----------|----------|
| `member_invited` | `role`, `workspaceId` | Collaboration signal (activation) |
| `member_removed` | `workspaceId` | Team churn |
| `member_role_changed` | `newRole`, `workspaceId` | Permission changes |

### Error & Health Events
| Event | Properties | Purpose |
|-------|-----------|----------|
| `error_occurred` | `errorType`, `errorMessage`, `errorStack`, `context` | Product quality monitoring |
| `operation_failed` | `operation`, `errorMessage`, `context` | Failed user actions |

### Activation Milestones
| Event | Properties | Purpose |
|-------|-----------|----------|
| `activation_milestone_reached` | `milestone` ('first_workspace' \| 'first_project' \| 'first_task' \| 'first_completion' \| 'first_collaboration'), `workspaceId`, `timeToMilestoneMs` | Activation funnel tracking |

---

## 🎯 MVP Analytics Dashboard (PostHog)

### Key Insights to Track

1. **User Activation Funnel**
   - Event sequence: `extension_opened` → `workspace_created` → `task_created` → `task_completed`
   - Measures: Time to first task, completion rate

2. **Daily Active Users (DAU)**
   - Unique users who trigger `extension_opened`
   - Breakdown by workspace activity

3. **Feature Adoption**
   - `view_switched` - % using My Tasks vs Team View
   - Task creation by view type
   - Filter usage (from `filters_applied` events)

4. **Task Lifecycle**
   - Average time to completion (`task_created` → `task_completed`)
   - Completion rate by priority level
   - Tasks created vs completed ratio

5. **Collaboration Metrics**
   - `member_invited` count
   - Tasks with assignees vs solo tasks
   - Workspace size distribution

6. **Error Monitoring**
   - `error_occurred` events grouped by errorType
   - Failed operations (`operation_failed`)

### Recommended PostHog Setup

#### Dashboards to Create:

**1. Health Dashboard**
- DAU/WAU/MAU trend
- Active workspaces
- Tasks created (daily)
- Error rate

**2. Activation Dashboard**
- New user signups (`user_signed_up` or first `extension_opened`)
- Users who created first workspace
- Users who created first task
- Time to first value (signup → first task)

**3. Engagement Dashboard**
- View mode distribution (Team vs My Tasks)
- Feature usage heatmap
- Task completion rate
- Session duration

**4. Retention Dashboard**
- D1, D7, D30 retention cohorts
- Returning users
- Workspace abandonment rate

### Churn Detection & Risk Cohorts

**Critical Churn Signals to Monitor:**

1. **Engagement Decline Cohort** (At-Risk Users)
   - User property filter: `daysSinceLastActive > 7`
   - Shows users who haven't opened the extension in over a week
   - Action: Trigger re-engagement campaign

2. **Inactive Task Completers** (Stalled Users)
   - User property filter: `daysSinceLastCompletion > 14` AND `totalTasksCreated > 5`
   - Users who created tasks but stopped completing them
   - Indicates: Workflow breakdown or blocked tasks
   - Action: Investigate task blockers, send productivity tips

3. **Low Completion Rate** (Struggling Users)
   - User property filter: `taskCompletionRate < 20%` AND `totalTasksCreated > 10`
   - Users creating many tasks but not completing them
   - Indicates: Overwhelm or unclear prioritization
   - Action: Feature education, task management guidance

4. **Solo Users** (Collaboration Risk)
   - User property filter: `hasInvitedMembers = false` AND `daysSinceCreation > 14`
   - Users who haven't invited team members after 2 weeks
   - Indicates: Not experiencing collaboration value
   - Action: Highlight team features, show collaboration benefits

5. **Stuck in Activation** (Activation Failure)
   - User property filter: `activationStage = 'workspace_created'` AND `daysSinceCreation > 3`
   - Users who created workspace but no projects/tasks
   - Indicates: Onboarding friction
   - Action: Onboarding improvements, guided setup

6. **Workspace Deletion Spike**
   - Event trend: `workspace_deleted` count increasing
   - Leading indicator of user churn
   - Action: Exit surveys, identify pain points

**PostHog Cohort Configuration:**

Navigate to **People > Cohorts > New Cohort** and create:

```
Cohort: "At-Risk Users"
Filters:
- User property: daysSinceLastActive > 7
- User property: totalSessions > 3
```

```
Cohort: "Power Users"
Filters:
- User property: totalTasksCompleted > 20
- User property: taskCompletionRate > 50%
- User property: hasInvitedMembers = true
```

```
Cohort: "Stuck Users"
Filters:
- User property: activationStage = 'workspace_created' OR 'project_created'
- User property: daysSinceCreation > 7
```

### PostHog Column Configuration

To view event properties in PostHog's Activity tab:

1. Navigate to **Activity > Live Events** or **Activity > All Events**
2. Click the **Columns** button (top right)
3. Add custom columns for key properties:
   - `workspaceId`
   - `projectId`
   - `taskId`
   - `priority`
   - `status`
   - `fromView`
   - `timeToCompleteMs`
   - `hasMultipleAssignees`
   - `fieldsChanged`

4. For user exploration (**People > Persons**), add columns:
   - `daysSinceLastActive`
   - `totalSessions`
   - `taskCompletionRate`
   - `activationStage`
   - `hasInvitedMembers`

### Key Queries for Analysis

**Activation Funnel Query:**
```
Event: extension_opened (all users)
→ workspace_created (% converted)
→ task_created (% converted)
→ task_completed (% converted)
→ member_invited (% converted)
```

**Average Time to Complete Query:**
```
Event: task_completed
Aggregate: Average of timeToCompleteMs
Group by: priority
```

**Churn Risk Query:**
```
Insight: Unique users
Filter: User property daysSinceLastActive > 7
Trend: Over time (weekly)
```

**Collaboration Adoption:**
```
Event: task_created
Filter: hasMultipleAssignees = true
Trend: Over time
```

---

## 🔍 Testing Checklist

Before beta launch, test these event flows:

**Core User Flows:**
- [ ] User signup → workspace creation → task creation
- [ ] Task drag-and-drop between columns (status changes)
- [ ] Task completion via toggle in My Tasks view
- [ ] Task editing and deletion
- [ ] Workspace switching
- [ ] View mode toggling (Team View ↔ My Tasks)
- [ ] Project creation, switching, and deletion
- [ ] Member invitation (if testing collaboration features)

**Analytics Verification:**
- [ ] Browser console shows "[Analytics] PostHog initialized successfully"
- [ ] PostHog Live Events shows events in real-time (https://eu.posthog.com/project/94524/activity/live)
- [ ] Event properties are populated correctly (workspaceId, taskId, priority, etc.)
- [ ] User properties update after session (daysSinceLastActive, totalSessions)
- [ ] Task completion events include timeToCompleteMs
- [ ] Session tracking updates on each app open

**Error Handling:**
- [ ] Network failures don't break the app
- [ ] Invalid data handled gracefully
- [ ] Errors tracked via error_occurred events

**PostHog Dashboard Setup:**
- [ ] Custom columns configured for event properties
- [ ] User property columns configured for People view
- [ ] "At-Risk Users" cohort created
- [ ] "Power Users" cohort created
- [ ] "Stuck Users" cohort created

---

## 📊 PostHog Configuration

### Project Settings
- **API Key**: `phc_DrjiHYlQh583F3L8OGkn2OoWhtfJJNeJnVp6V1P6FlR`
- **API Host**: `https://eu.i.posthog.com` (EU Cloud ingestion endpoint)
- **UI Host**: `https://eu.posthog.com` (EU Cloud dashboard)
- **Project URL**: https://eu.posthog.com/project/94524/
- **Autocapture**: Disabled (manual tracking only)
- **Persistence**: localStorage
- **External Dependencies**: Disabled (critical for browser extensions to avoid CSP violations)
- **Feature Flags/Decide**: Disabled via `advanced_disable_decide: true` (critical for browser extensions)

### User Properties Tracked

**Core Identity:**
- `email` - User email address
- `displayName` - User's display name
- `workspaceCount` - Number of workspaces user belongs to
- `activeWorkspaceId` - Currently active workspace

**Engagement & Churn Metrics:**
- `lastActiveAt` - ISO timestamp of last session
- `daysSinceLastActive` - Days since last app open (KEY churn signal)
- `totalSessions` - Lifetime session count
- `totalTasksCreated` - Cumulative tasks created
- `totalTasksCompleted` - Cumulative tasks completed
- `taskCompletionRate` - Percentage of created tasks that are completed
- `daysSinceLastCompletion` - Days since last task completion (engagement decay signal)

**Feature Adoption:**
- `hasUsedTeamView` - Boolean: Used Team View at least once
- `hasUsedMyTasksView` - Boolean: Used My Tasks View at least once
- `hasInvitedMembers` - Boolean: Invited at least one member (collaboration signal)

**Activation Stage:**
- `activationStage` - Current activation level: `workspace_created`, `project_created`, `task_created`, `task_completed`, or `collaborated`

**Account Info:**
- `createdAt` - Account creation date

### Event Properties (Common Patterns)
- `workspaceId` - Which workspace the action occurred in
- `projectId` - Which project the action occurred in
- `taskId` - Specific task identifier
- `priority` - Task priority level (`low`, `normal`, `high`, `urgent`)
- `status` - Task status (`not_started`, `in_progress`, `done`)
- `fromView` - Which view initiated the action (`team` or `myTasks`)
- `viaMethod` - How the action was performed (`drag`, `toggle`, `edit`)
- `timeToCompleteMs` - Time from task creation to completion (velocity metric)
- `fieldsChanged` - Array of field names that were modified
- `hasAssignees`, `assigneeCount` - Collaboration indicators
- `creatorIsAssignee`, `hasMultipleAssignees` - Collaboration patterns

---

## 🚀 Next Steps

### 1. Test Event Flow (~15 minutes)
✅ **Implementation Complete** - All tracking has been added to the codebase.

Now test the event flow:
- [ ] Perform all user actions from testing checklist above
- [ ] Check PostHog Live Events feed (https://eu.posthog.com/project/94524/activity/live)
- [ ] Verify all event properties are captured correctly
- [ ] Check user properties in People view

### 2. Configure PostHog Dashboards (~45 minutes)
- [ ] Configure custom columns for events (see "PostHog Column Configuration" section)
- [ ] Create the 3 cohorts (At-Risk, Power Users, Stuck Users)
- [ ] Set up Health Dashboard (DAU/WAU, task creation, error rate)
- [ ] Set up Activation Dashboard (funnel, time-to-value)
- [ ] Set up Engagement Dashboard (view distribution, completion rate)
- [ ] Set up Retention Dashboard (D1/D7/D30 cohorts)

### 3. Connect PostHog to Claude via MCP (~10 minutes)
- [ ] Follow PostHog MCP integration guide
- [ ] Test querying events and cohorts via Claude
- [ ] Set up automated churn risk alerts

### 4. Launch Beta 🎉
- [ ] Deploy extension with analytics enabled
- [ ] Monitor PostHog dashboard daily
- [ ] Track activation funnel completion rates
- [ ] Watch for at-risk user cohort growth
- [ ] Iterate based on user behavior data

---

## 📝 Notes

- All analytics calls are wrapped in try-catch to prevent tracking failures from breaking the app
- Console logs show `[Analytics]` prefix for debugging
- PostHog will gracefully handle missing API key (logs warning instead of crashing)
- Events are batched and sent asynchronously (non-blocking)

### Browser Extension Specific Considerations

**Critical Configuration for Chrome Extensions:**
- **`advanced_disable_decide: true`**: **THE MOST CRITICAL SETTING** - Completely disables feature flags, experiments, surveys, and all `/decide/` and `/flags/` endpoint calls. Without this, PostHog will make unauthorized API calls that cause 401 errors.
- **`disable_external_dependency_loading: true`**: Prevents PostHog from loading external scripts (toolbar, session recording) which would violate Chrome's Content Security Policy (CSP)
- **Correct API endpoints**: Use `eu.i.posthog.com` for `api_host` (event ingestion) and `eu.posthog.com` for `ui_host` (dashboard links). **IMPORTANT**: Match your PostHog cloud region (EU vs US) - check your PostHog URL to determine which one you're using.
- **Host permissions**: Include `https://eu.i.posthog.com/*` and `https://*.posthog.com/*` in manifest's host_permissions
- **No CSP modifications needed**: Chrome Manifest V3 doesn't allow external URLs in content_security_policy, so we rely solely on host_permissions

**Common Errors Resolved:**
- ❌ **Events sending but not visible in PostHog dashboard**: Fixed by matching cloud region - events were being sent to US cloud but dashboard was viewing EU cloud. Check your PostHog URL (`eu.posthog.com` vs `us.posthog.com`) and configure endpoints accordingly.
- ❌ **401 Unauthorized on `/flags/` endpoint**: Fixed by adding `advanced_disable_decide: true` to disable feature flag fetching
- ❌ **401 Unauthorized on event capture**: Fixed by using correct `api_host` (matching your PostHog cloud region)
- ❌ **404 Not Found on `/array/` endpoint**: Fixed by adding `advanced_disable_decide: true` to disable remote config loading
- ❌ **CSP script-src violations**: Fixed by setting `disable_external_dependency_loading: true`
- ❌ **"Insecure CSP value" errors**: Fixed by removing content_security_policy from manifest (Manifest V3 doesn't support external script URLs)

---

## 🔗 Resources

- **PostHog Dashboard**: https://eu.posthog.com/project/94524/
- **Live Events**: https://eu.posthog.com/project/94524/activity/live
- **Analytics Utility**: `src/utils/analytics.ts`
- **PostHog Docs**: https://posthog.com/docs
