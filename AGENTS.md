# Repository Guidelines

## Project Structure & Module Organization
- `src/` holds the extension code. `background.ts` manages alarms, identity, and outbound notifications; `content.tsx` injects Gmail helpers; UI flows live in `popup/` with reusable views under `components/`. Shared state resides in `context/` and data hooks in `hooks/`.
- `utils/` centralizes Firebase, Resend, and domain helpers (selectors, email templates). Keep cross-cutting helpers here and favor pure functions.
- `assets/` stores icons bundled by Plasmo. The `build/` directory is generated output—never edit by hand. `ui-samples/` contains design references that are not shipped.

## Build, Test, and Development Commands
- `pnpm install` syncs dependencies; run after branch changes or lockfile updates.
- `pnpm dev` launches the Plasmo dev server and writes a live bundle to `build/chrome-mv3-dev` for loading as an unpacked extension.
- `pnpm build` emits a production bundle under `build/`.
- `pnpm package` zips the latest build for marketplace upload or manual distribution.

## Coding Style & Naming Conventions
- TypeScript + React with Prettier (2-space indent, single quotes) and `@ianvs/prettier-plugin-sort-imports`. Run `pnpm prettier --write "src/**/*.{ts,tsx}"` before committing.
- Components, contexts, and modals use PascalCase filenames; hooks start with `use` and remain in `src/hooks`. Utilities stay camelCase (`sendMail.ts`), constants in descriptive lowercase (`routes.ts`).
- Tailwind classes live alongside components or in `style.css`. Prefer tokens from `utils/designTokens.ts` instead of raw values.

## Testing Guidelines
- Automated tests are not yet set up. When adding them, colocate `.test.tsx` files with their sources and cover task creation, notifications, and invite flows.
- For every change, run `pnpm dev`, reload the unpacked extension, and manually verify auth, task CRUD, Slack/email notifications, and rate-limit handling. Document scenarios in the PR checklist.

## Commit & Pull Request Guidelines
- Follow the existing imperative subject style (`Add settings modal with account management`). Reference issues with `Refs #123` when applicable and keep bodies wrapped at ~72 chars.
- PRs should: describe the user impact, list manual test steps, attach updated screenshots or recordings of the popup/background flows, and call out required env vars (`PLASMO_PUBLIC_SLACK_*`, Firebase keys).

## Environment & Permissions
- Define environment variables in a local `.env` and expose only `PLASMO_PUBLIC_*` values to the client bundle. Keep sensitive keys in the shared secret manager.
- Update `manifest.host_permissions` and OAuth scopes when adding new APIs; request only the domains required for the feature.
