# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PolarTask is a Chrome extension built with Plasmo that integrates task management into Gmail. The extension injects a React application into Gmail's UI using hash-based routing (#polartask) and Shadow DOM for style isolation.

## Development Commands

```bash
# Start development server with hot reload
npm run dev

# Build production bundle
npm run build

# Package extension for store submission
npm run package
```

After running `npm run dev`, load the extension from `build/chrome-mv3-dev` in Chrome's extension manager.

## Architecture

### Content Script Integration (src/content.tsx)
- Runs only on `https://mail.google.com/*`
- Activates when URL contains `#polartask` hash
- Uses Shadow DOM (via `useGmailMount` hook) to inject UI into Gmail's `.nH.bkK` container
- Hides Gmail siblings non-destructively while active
- Self-heals if Gmail swaps the DOM pane via MutationObserver

### Background Script (src/background.ts)
**IMPORTANT**: Background scripts have full API access without CORS restrictions. Always use this pattern for API calls from content scripts.

#### Message Types Handled:
- `PT_GOOGLE_OAUTH`: Initiates Google OAuth flow using `chrome.identity.launchWebAuthFlow`
- `SEND_EMAIL`: Sends workspace invite emails via Resend API
- `SEND_BATCH_EMAIL`: Sends batch workspace invites
- `SEND_TASK_NOTIFICATION`: Sends task assignment notifications
- `SEND_TASK_COMPLETION`: Sends task completion notifications
- `SEND_TASK_UPDATE`: Sends task update notifications
- `SEND_COMMENT_NOTIFICATION`: Sends comment notifications
- `SEND_MENTION_NOTIFICATION`: Sends @mention notifications
- `SEND_SLACK_NOTIFICATION`: Sends feedback/support requests to Slack webhook
- `SYNC_SUBSCRIPTION_QUANTITY`: Syncs Stripe subscription quantity with workspace member count

#### Background Script Pattern for API Calls
**When to use**: Any time you need to make API calls from content scripts or React components

**Why**: Content scripts run in the context of the web page (mail.google.com) and are subject to CORS restrictions. Background scripts have full API access.

**Pattern**:
1. Add message handler in `src/background.ts`:
```typescript
case "YOUR_MESSAGE_TYPE":
  (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/your-endpoint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msg.payload)
      })
      const data = await response.json()
      if (!response.ok) {
        sendResponse({ ok: false, error: data?.error || 'Failed' })
        return
      }
      sendResponse(data)
    } catch (e: any) {
      sendResponse({ ok: false, error: e?.message })
    }
  })()
  return true // Required for async sendResponse
```

2. Send message from content script/component:
```typescript
chrome.runtime.sendMessage(
  { type: "YOUR_MESSAGE_TYPE", payload: { /* your data */ } },
  (response) => {
    if (response?.ok !== false) {
      console.log('Success:', response)
    } else {
      console.error('Error:', response?.error)
    }
  }
)
```

**Examples**:
- Email sending: `SEND_EMAIL`, `SEND_BATCH_EMAIL`
- Notifications: `SEND_TASK_NOTIFICATION`, `SEND_COMMENT_NOTIFICATION`
- Billing: `SYNC_SUBSCRIPTION_QUANTITY`

**DO NOT**: Make direct `fetch()` calls from content scripts to external APIs - they will be blocked by CORS

### Key Hooks
- `useGmailMount`: Manages Shadow DOM lifecycle, mounts/unmounts React root in Gmail
- `useHashRoute`: Detects `#polartask` in URL to activate extension
- `useLeftNav`: Injects PolarTask link into Gmail's left navigation
- `useAuth`: Handles Google OAuth authentication and invite failures
- `useInviteCapture`: Captures workspace invite from URL parameters
- `useMyTasks`: Fetches tasks assigned to current user, organized by date sections (past due, due today, next 7 days, future, no deadline)
- `useTaskFilters`: Comprehensive filtering system with search, quick filters, and advanced filters
- `useTasks`: Manages task CRUD operations for a specific project
- `useToast`: Toast notification system for user feedback

### State Management
- `AppContext` (src/context/AppContext.tsx): Provides modal state (invite member dialog)
- Firebase for auth and Firestore for data persistence

### UI Flow
1. User clicks PolarTask in Gmail nav → URL changes to #polartask
2. Content script detects hash, mounts Canvas component in Shadow DOM
3. Canvas shows WelcomeScreen (unauthenticated) or Dashboard (authenticated)
4. Dashboard has two main views:
   - **Team View** (default): Displays projects (DashProjects) with kanban columns for each project
   - **My Tasks View**: Personal task list with date-based sections (past due, due today, next 7 days, future, no deadline)
5. Header provides view toggle, search/filter controls, settings, and help/feedback button

## Core Features

### My Tasks View (src/components/MyTasksView.tsx)
Personal task view showing tasks assigned to current user, organized by due date:
- **Date Sections**: Past Due, Due Today, Next 7 days, Future (>7 days), No Deadline
- **Filtering**: Supports search, quick filters, and advanced filters via `useTaskFilters`
- **Project Filter**: Filter tasks by specific projects
- **"Only Mine" Toggle**: Show only tasks where user is sole assignee
- **Inline Actions**: Mark complete, edit, delete directly from list view
- Uses `collectionGroup` queries to fetch tasks across all projects in workspace

### Search & Filtering System
Comprehensive task filtering with multiple dimensions:

#### SearchFilterBar Component (src/components/SearchFilterBar.tsx)
- **Text Search**: Debounced search across task titles, descriptions, and tags
- **Quick Filters**: Pre-configured filters (My Tasks, Unassigned, Due This Week, Past Due, High Priority)
- **Advanced Filters**: Status, Priority, Assignee, Project, Tags, Date range
- **Show Completed Toggle**: Control visibility of completed tasks
- **Active Filter Count**: Badge showing number of active filters

#### ActiveFilterBadges Component (src/components/ActiveFilterBadges.tsx)
- Displays active filters as removable chips
- "Clear all" action to reset filters
- Shows filtered/total task counts

#### Filter Hook (src/hooks/useTaskFilters.ts)
- Centralized filter state management
- Type-safe filter operations
- Filter persistence across view changes
- Type definitions in `src/types/filters.ts`

### Task Notifications System
Email notifications for task lifecycle events:
- **Assignment Notifications**: Sent when users are assigned to tasks
- **Completion Notifications**: Notify task creator and assignees when task completed
- **Update Notifications**: Alert assignees of task changes (title, priority, due date, etc.)
- **Rate Limiting**: Max 5 emails per user per day to prevent spam
- Change detection logic in `src/utils/taskNotifications.ts`
- Email templates use Resend API via background script

### Feedback & Support System
Built-in help and feedback submission:

#### Components
- **FeedbackSupportButton** (src/components/FeedbackSupportButton.tsx): Floating "Get Help" button
- **GetHelpModal** (src/components/GetHelpModal.tsx): Support request form with categories
- **GiveFeedbackModal** (src/components/GiveFeedbackModal.tsx): General feedback submission

#### Backend (src/utils/feedbackSupport.ts)
- **Support Categories**: Bug Report, Feature Request, General Question, Account Issue, Technical Support
- **Metadata Collection**: Captures user, workspace, browser, and context information
- **Rate Limiting**: Max 5 submissions per day per user
- **Dual Storage**: Saves to Firestore + sends to Slack webhook
- **Keyboard Shortcuts**: Cmd/Ctrl+Enter to submit, Esc to close

### Settings Management (src/components/SettingsDrawer.tsx)
Three-section settings interface in a drawer:
- **Account**: Profile information, avatar upload, account deletion
- **Workspace**: Workspace name, member management, invite system
- **Notifications**: Toggle email notifications for assignments, completions, mentions

### Design System (src/utils/designTokens.ts)
Formalized design tokens following PolarTask design philosophy:
- **Colors**: Slate neutrals, indigo brand, semantic accents (emerald/amber/rose)
- **Motion**: 4-tier duration system (120ms, 180ms, 220ms, 320ms) with custom easing curves
- **Typography**: Inter font family, 5 size scales
- **Spacing**: 8pt grid system
- **Elevation**: 3-level shadow system
- **Border Radius**: Consistent rounded corners (8px to 16px)

See `DESIGN.md` for complete design philosophy and specifications.

### UI Components
Key reusable components:
- **TaskCard** (src/components/TaskCard.tsx): Displays task with priority, assignees, due date, completion toggle
- **MyTaskCard** (src/components/MyTaskCard.tsx): Variant for My Tasks view
- **CreateTaskModal**: Task creation/editing form with subtasks, links, email attachments
- **CompletionToast**: Undo-able task completion notification
- **CompletionBurst**: Celebratory animation on task completion
- **ConfirmDialog**: Reusable confirmation dialog for destructive actions
- **InviteMember**: Workspace invitation modal with email validation

## Data Model & Type System

### Type Definitions (src/types/)
Centralized TypeScript type definitions:
- **filters.ts**: Filter state types, quick filter presets, date filter presets
  - `TaskFilterState`: Complete filter state shape
  - `QuickFilterPreset`: Union type for quick filter options
  - `DateFilterPreset`: Date range filter options

### Firestore Collections
- **workspaces**: Workspace documents with name, owner, settings
- **workspaces/{workspaceId}/members**: Workspace member documents
- **workspaces/{workspaceId}/projects**: Project documents
- **workspaces/{workspaceId}/projects/{projectId}/tasks**: Task documents
- **support-requests**: User support submissions (rate-limited)
- **feedback**: User feedback submissions (rate-limited)

### Task Document Schema (src/utils/db.ts)
```typescript
TaskDoc {
  id: string
  workspaceId: string
  projectId: string
  title: string
  description: string
  status: "not_started" | "in_progress" | "done"
  priority: "low" | "normal" | "high" | "urgent"
  assignees: string[] // user IDs
  tags: string[]
  startDate: Timestamp | null
  startTime: string | null
  endDate: Timestamp | null
  endTime: string | null
  subtasks: SubtaskDoc[]
  links: LinkDoc[]
  mailAttachments: MailAttachmentDoc[]
  createdBy: string
  createdAt: Timestamp
  isArchived: boolean
}
```

## Utilities & Helper Functions

### Task Filtering (src/utils/taskFilters.ts)
Pure functions for filtering task lists:
- `applyAllFilters()`: Main filtering function that combines all filter types
- `countActiveFilters()`: Counts non-default filters for badge display
- Handles search queries, quick filters, status/priority/assignee filtering
- Date-based filtering (due today, this week, past due, custom ranges)

### Task Notifications (src/utils/taskNotifications.ts)
Email notification system for task events:
- `sendAssignmentNotifications()`: Notify users when assigned/removed from tasks
- `sendTaskCompletionNotifications()`: Alert on task completion
- `sendTaskUpdateNotifications()`: Notify on task field changes
- `detectAssigneeChanges()`: Detect added/removed assignees
- `detectTaskChanges()`: Track field-level changes for notifications
- Rate limiting: 5 emails per user per day

### Design Tokens (src/utils/designTokens.ts)
Centralized design system constants:
- Color palette (neutrals, brand, semantic colors)
- Motion system (durations, easing curves, scale values)
- Typography scales and weights
- Spacing scales (8pt grid)
- Elevation (shadow) system
- Component tokens (buttons, inputs, panels, badges)

### Database Utilities (src/utils/db.ts)
Firestore CRUD operations:
- `createTask()`, `updateTask()`, `deleteTask()`
- `createProject()`, `updateProject()`, `deleteProject()`
- `createWorkspace()`, `updateWorkspace()`
- Type-safe with TypeScript interfaces

## Configuration

- Hash routing feature flag: `FEATURE_HASH_ROUTING` in `src/constants/routes.ts`
- OAuth client ID configured in `package.json` manifest
- Firebase config in `src/utils/firebase.ts` (note: contains public API keys)

## Extension Permissions

- `storage`: Chrome storage API for local data persistence
- `identity`: Google OAuth flow for authentication
- Host permissions for:
  - `https://mail.google.com/*`: Gmail integration
  - `https://www.googleapis.com/*`: Google APIs
  - `https://api.resend.com/*`: Email sending (invites, notifications)
  - Slack webhook URL: Feedback/support submissions

## Development Notes

### Component Architecture Patterns
- **Shadow DOM Isolation**: All styles scoped to prevent Gmail conflicts
- **Modal Pattern**: Fixed positioning with backdrop, keyboard shortcuts (Esc to close, Cmd/Ctrl+Enter to submit)
- **Toast Pattern**: Bottom-left positioning with auto-dismiss and undo actions
- **Filter Pattern**: Uncontrolled search input with debouncing (300ms), controlled filter state

### Animation Guidelines
Follow PolarTask motion system (see DESIGN.md):
- **Micro transitions** (120ms): Hovers, chip add/remove
- **UI changes** (180ms): Menus, list items
- **Overlays** (220ms): Modals, structural shifts
- Use `cubic-bezier(0.2, 0.8, 0.2, 1)` for standard transitions
- Use `cubic-bezier(0.34, 1.56, 0.64, 1)` for springy effects

### Performance Considerations
- **Firestore Queries**: Use `collectionGroup` for cross-project queries in My Tasks
- **Real-time Updates**: Firestore `onSnapshot` listeners for live data sync
- **Debouncing**: Search input debounced at 300ms to reduce query load
- **Rate Limiting**: 5 emails/day per user, 5 support requests/day per user

### Testing in Gmail
1. Run `npm run dev`
2. Load unpacked extension from `build/chrome-mv3-dev`
3. Navigate to Gmail
4. Click PolarTask in left nav or add `#polartask` to URL
5. Check browser console for errors (extension runs in Shadow DOM context)

### Common Issues
- **Firebase Errors**: Check that `.env.development` has correct Firebase config
- **OAuth Failures**: Verify `package.json` has correct OAuth client ID
- **Gmail DOM Changes**: If UI doesn't inject, Gmail may have changed selectors (check `.nH.bkK` container)
- **Shadow DOM Styles**: Styles must be injected into Shadow root, not document head
- do not build the application unless i tell you to do so