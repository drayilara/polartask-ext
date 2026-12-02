# PolarTask

> A team task manager that lives *inside* Gmail — a Chrome extension that overlays a kanban board, assignments, comments, and @mentions onto the inbox, so work happens where the email already is.

**Live:** [Chrome Web Store](https://chromewebstore.google.com/detail/polartask/mcfeeoofpneohdbgcohjpkbnbfceoand) · **Status:** Published

<!-- Add a screenshot of the PolarTask board open inside Gmail here:
![PolarTask inside Gmail](.github/polartask-gmail.png) -->

PolarTask mounts a full React application into Gmail's own layout. Click **PolarTask** in the Gmail sidebar and a workspace of projects, kanban columns, and tasks takes over the main pane — without navigating away from email. The engineering is in doing that cleanly: injecting UI into an app you don't control, keeping secrets out of a client bundle, and syncing a team in real time.

## Architecture

```mermaid
flowchart TB
  subgraph Gmail [Gmail tab · mail.google.com]
    CS[Content script<br/>Shadow-DOM board overlay]
    BG[Background worker<br/>API gateway]
  end
  CS -->|chrome.runtime messages| BG
  CS <-->|onSnapshot realtime| FS[(Firestore<br/>workspaces / projects / tasks)]
  BG -->|chrome.identity OAuth| G[Google]
  BG -->|signInWithCredential| FA[Firebase Auth]
  BG -->|email · Slack · Stripe| API[polar-task-api backend]
```

The system is the extension (this repo) plus a Next.js backend, [polar-task-api](https://github.com/drayilara/polar-task-api), that holds the email/Slack/Stripe secrets.

## Why these choices

| Choice | Why for this use case | Alternative considered |
|--------|----------------------|------------------------|
| **Plasmo** extension framework | MV3 content scripts + React + bundling + HMR + store packaging in one toolchain | Vanilla MV3 — hand-roll content scripts, bundling, and reload |
| **Shadow-DOM overlay inside Gmail** | Mounts the board into Gmail's `.nH.bkK` container with fully isolated styles, hides Gmail's panes non-destructively, and self-heals via a `MutationObserver` when Gmail swaps the DOM | A separate web app (pulls users out of the inbox) or an iframe (messaging + styling friction) |
| **Background worker as the API gateway** | Content scripts are CORS-bound and would leak keys. Routing every privileged call — OAuth, email, Slack, Stripe — through the background worker keeps secrets server-side and requests unblocked | Direct `fetch` from the content script — CORS failures and exposed keys |
| **`chrome.identity` → Firebase Auth** | Reuses the user's existing Google session (`launchWebAuthFlow`) and bridges the token into Firebase with `signInWithCredential` — no new password | Email/password — extra friction and another credential to manage |
| **Firestore (`onSnapshot`, `collectionGroup`)** | Realtime multi-user board sync, plus cross-project "My Tasks" via collection-group queries — no server to run for data | Custom REST + websockets — build sync and presence yourself |
| **Tiptap** | Rich task comments with @mentions inside a constrained Shadow-DOM surface | Plain textarea — no mentions or formatting |

## How it works

1. **Mount** — on `mail.google.com`, the content script watches for the `#polartask` hash; when active it mounts a React root in a Shadow DOM inside Gmail and injects a PolarTask link into the left nav.
2. **Auth** — the background worker runs the Google OAuth flow via `chrome.identity`, then signs the user into Firebase with the resulting credential.
3. **Data** — projects and tasks live in Firestore under `workspaces/{id}/projects/{id}/tasks`; `onSnapshot` listeners keep every teammate's board live, and `collectionGroup` queries power the personal "My Tasks" view (past due / today / next 7 days / later).
4. **Side effects** — assignment, completion, comment, and @mention emails (Resend), Slack feedback, and Stripe seat-count sync all go through the background worker to the `polar-task-api` backend, rate-limited to 5 notifications/user/day.

## Tech stack

- **Extension:** Plasmo, React, TypeScript, Shadow DOM (MV3)
- **Auth:** `chrome.identity` → Firebase Auth (Google OAuth)
- **Data:** Cloud Firestore (realtime `onSnapshot`, `collectionGroup`)
- **Editor:** Tiptap (mentions, rich text)
- **Billing:** Stripe (seat-based, synced to workspace members)
- **Backend:** [polar-task-api](https://github.com/drayilara/polar-task-api) — Next.js, Resend, Slack
- **Design:** a formalized token system (see `DESIGN.md`)

## Running locally

```bash
npm install
npm run dev          # builds to build/chrome-mv3-dev with HMR
```

Then load the unpacked extension from `build/chrome-mv3-dev` in Chrome's extension manager, open Gmail, and click **PolarTask** in the sidebar. Requires a Firebase project, a Google OAuth client ID (in the Plasmo manifest), and the `polar-task-api` backend for notifications.

## Contact

Sodiq Ayilara — [ayilarasodiq1@gmail.com](mailto:ayilarasodiq1@gmail.com) · [LinkedIn](https://linkedin.com/in/sodiq-ayilara-76b25b156)
