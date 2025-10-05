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
Handles two message types:
- `PT_GOOGLE_OAUTH`: Initiates Google OAuth flow using `chrome.identity.launchWebAuthFlow`
- `SEND_EMAIL`: Sends workspace invite emails via Resend API

### Key Hooks
- `useGmailMount`: Manages Shadow DOM lifecycle, mounts/unmounts React root in Gmail
- `useHashRoute`: Detects `#polartask` in URL to activate extension
- `useLeftNav`: Injects PolarTask link into Gmail's left navigation
- `useAuth`: Handles Google OAuth authentication and invite failures
- `useInviteCapture`: Captures workspace invite from URL parameters

### State Management
- `AppContext` (src/context/AppContext.tsx): Provides modal state (invite member dialog)
- Firebase for auth and Firestore for data persistence

### UI Flow
1. User clicks PolarTask in Gmail nav → URL changes to #polartask
2. Content script detects hash, mounts Canvas component in Shadow DOM
3. Canvas shows WelcomeScreen (unauthenticated) or Dashboard (authenticated)
4. Dashboard displays projects (DashProjects) and header with invite functionality

## Configuration

- Hash routing feature flag: `FEATURE_HASH_ROUTING` in `src/constants/routes.ts`
- OAuth client ID configured in `package.json` manifest
- Firebase config in `src/utils/firebase.ts` (note: contains public API keys)

## Extension Permissions

- `storage`: Chrome storage API
- `identity`: Google OAuth
- Host permissions for Gmail, Google APIs, and Resend API
