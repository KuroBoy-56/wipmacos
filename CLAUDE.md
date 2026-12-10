# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> The process sections below (Plan Mode, Documentation After Changes, Regression Prevention, Agent Bootstrap, Electron CDP Debugging) are mirrored in `AGENTS.md`, which is the canonical copy for agent workflows. When updating one, keep the other in sync.

## Plan Mode

- When Claude Code is in Plan Mode and produces a final `<proposed_plan>`, it must also save that finalized plan as a Markdown file in the repo-root `.plans/` directory.
- Save only finalized plans. Do not write interim exploration, question turns, or draft revisions to `.plans/`.
- Use the filename pattern `YYYY-MM-DD-short-topic.md` such as `.plans/2026-03-12-channel-filtering.md`.
- If the intended filename already exists, append a numeric suffix such as `-2`, `-3`, and so on.

## Documentation After Changes

- After implementing a meaningful change, Claude Code must assess whether canonical repo docs need updates before considering the task complete.
- Meaningful changes include new or changed user-visible behavior, architecture or data-flow changes, non-obvious maintenance workflows, new setup/debugging steps, and new subsystem contracts or boundaries.
- Skip doc updates for trivial refactors with unchanged behavior, formatting-only edits, and isolated test-only changes.
- Prefer updating an existing authoritative doc before creating a new one:
    1. `README.md` for top-level developer or user workflows
    2. `docs/architecture/` for architecture, ownership, and behavior contracts
    3. the nearest module `README.md` for local usage or behavior
- Keep this file (`CLAUDE.md`) itself up to date. It is a living document: whenever a change touches something it describes — monorepo structure (new/moved/renamed apps or libs), routes, database schema/tables, stores and their features, key components, commands, environment behavior, or coding conventions — update the affected `CLAUDE.md` sections as part of the same task, and keep the mirrored process sections in `AGENTS.md` in sync.
- When adding a new feature area, check whether the Architecture or Key Features sections of `CLAUDE.md` describe the surrounding area; if they do, reflect the addition there instead of leaving the description stale.
- Do not let `CLAUDE.md` drift: a stale path or route in this file poisons the context of every future agent session. If you notice an outdated claim while working, fix it (or flag it in the final summary) even if it is unrelated to the current task.
- Repo docs are canonical even when they were originally drafted by an LLM.
- Final task summaries should state whether docs were updated and which doc changed.

## Regression Prevention And Test Updates

- Before the final summary for any feature, behavior change, bug fix, data-flow change, Electron IPC/database change, or user-visible UI workflow change, Claude Code must complete a test impact pass. Identify the affected projects and decide whether unit, integration, E2E, build, lint, or manual/CDP verification is required.
- Bug fixes must normally include regression coverage that fails on the old behavior and passes with the fix. If automated coverage is not practical, document why in the final summary and include the strongest manual validation performed.
- Feature work and behavior changes must update existing tests when assertions, fixtures, mocks, routes, or E2E flows are now stale, incomplete, or missing. Prefer extending the closest existing spec or E2E file before adding a new suite.
- Default validation ladder:
    1. Run targeted unit tests for directly affected projects with `pnpm nx test <project>` or existing scripts such as `pnpm run test:frontend`, `pnpm run test:backend`, or `pnpm run test:unit:ci` when the scope is broader.
    2. Run affected E2E coverage when changing user-visible workflows, routing, persistence, playback, portals, settings, import flows, or Electron-only behavior.
    3. Use `pnpm nx show projects --withTarget test` and `pnpm nx show projects --withTarget e2e` when project ownership or available validation targets are unclear.
    4. Prefer specific atomized E2E targets before broad suites when they cover the changed behavior, for example `pnpm nx run web-e2e:e2e-ci--src/xtream.e2e.ts` or `pnpm nx run electron-backend-e2e:e2e-ci--src/search.e2e.ts`.
- Electron-specific changes affecting IPC, SQLite, packaged runtime, external players, native file access, or Electron-only routes require Electron E2E coverage where available, or CDP/manual verification with `agent-browser` and the tracing flags documented below.
- Final task summaries must list tests added or updated, validation commands run with results, and any skipped validation with the reason. For docs-only changes, state that unit/E2E validation was not required and verify the changed Markdown instead.

## Project Overview

IPTVnator is a cross-platform IPTV player application built with Angular and Electron, supporting M3U/M3U8 playlists, Xtream Codes API, and Stalker portals.

This repository is `KuroBoy-56/wipmacos`: `main` is the Windows app. The Mac build lives on the `macos` branch and the Linux build on the `linux` branch; `main` changes reach them by merge or as their own commit, and they only add their packaging (Mac: `electron-builder.json` mac block, `pnpm run make:mac` ad-hoc signing, `.github/workflows/build-macos.yml`, which is also on `main` so it can be started by hand; it also builds embedded MPV for each arch; Linux: `.github/workflows/linux-build.yml`). Shared code sends the panel app id `macos` on a Mac and `linux` on Linux (`panelAppId()`; `windows` on Windows).

This fork ships as "MPX Player" (formerly "LatMpx TV+"; the Electron data folder and the package `name` keep the old name so updates keep the session) and is tied to the operator panel: panel device login (`/login`), panel-backed progress/favorites sync, panel fallback EPG and a sports section. There is no Firebase. See `docs/architecture/panel-integration.md`.

The Linux build lives on the `linux` branch (from `main`, Electron kept): `master`/`main` changes are merged into it, and it adds Linux x64 packaging (`electron-builder.json` `linux`/`deb`: AppImage, deb, rpm, executable `mpx-player`), `snap/snapcraft.yaml` (Snap `mpx-player`, core24, strict), `flatpak/com.latmpx.MPXPlayer.yml` (freedesktop 26.08 + Electron2.BaseApp, mpv 0.41 built in the manifest), `.github/workflows/linux-build.yml` (only on `linux-v*` tags or a push to `linux` whose message contains `[linux build]`, release `linux-v<version>`; needs the `PANEL_MASTER_KEY` secret, builds, runs `tools/linux/smoke-test.mjs` in each package and the portable mpv on Fedora/Debian/Arch, then publishes a GitHub release with AppImage/deb/rpm/snap/flatpak; never uploads to the stores). The AppImage/.deb/.rpm carry a portable mpv (`tools/linux/bundle-mpv.sh` → `resources/bin/mpv`, put first in `PATH` by `util/bundled-mpv-path.ts`). Linux sends the panel app id `linux` since 1.5.25 (`panelAppId()`; needs the panel with Linux as its own app, panelweb aa2cb99 — before that it sent `windows`). Inside Snap/Flatpak `fix-path` is skipped (it would drop the package's PATH), and the Snap's cleanup part only removes core24 files (core24's gnome extension does not put gnome-platform on `LD_LIBRARY_PATH`, so mpv needs its own copies). See `docs/LINUX_PACKAGING.md` and `docs/LINUX_MIGRATION_PROGRESS.md`.

**Dual Environment Support**: The application is designed to work in both Electron and as a Progressive Web App (PWA). The architecture uses a factory pattern to inject environment-specific services at runtime, ensuring the same codebase works in both contexts.

## Development Commands

### Agent Bootstrap

```bash
pnpm install --frozen-lockfile
pnpm nx show projects
```

- Run the install step in a fresh worktree before relying on Nx discovery, lint, test, or build commands. Without `node_modules`, local Nx modules are unavailable.
- Use scoped path aliases from `tsconfig.base.json` such as `@iptvnator/services`, `@iptvnator/shared/interfaces`, and `@iptvnator/ui/components`.
- Do not add new imports from legacy bare aliases such as `services`, `shared-interfaces`, `components`, `m3u-state`, or `database`.
- Every Nx project should keep `scope:*`, `domain:*`, and `type:*` tags in `project.json`.
- See `docs/architecture/nx-workspace-boundaries.md` for the current Nx tag and alias policy.
- Repository-specific skills are committed under `.codex/skills/`. If Claude Code does not load skills directly, treat those files as concise ownership docs.

### Building and Serving

```bash
# Serve the Angular web app only (development mode, baseHref="/")
pnpm run serve:frontend
# or
nx serve web

# Serve with PWA configuration (optimized, baseHref="/")
pnpm run serve:frontend:pwa
# or
nx serve web --configuration=pwa

# Serve the Electron app (starts both frontend and backend)
pnpm run serve:backend
# or
nx serve electron-backend

# Build frontend for Electron (baseHref="./")
pnpm run build:frontend
# or
nx build web

# Build frontend for PWA deployment (baseHref="/")
pnpm run build:frontend:pwa
# or
nx build web --configuration=pwa

# Build backend (Electron)
pnpm run build:backend
# or
nx build electron-backend

# Package the app (creates distributable without installers)
pnpm run package:app
# or
nx run electron-backend:package

# Create installers/executables (EXE / NSIS on Windows, output dist/executables)
pnpm run make:app
# or
nx run electron-backend:make

# Microsoft Store package (AppX x64, Windows only, output dist/store; needs the Partner Center
# identity in APPX_IDENTITY_NAME / APPX_PUBLISHER / APPX_PUBLISHER_DISPLAY_NAME / APPX_APPLICATION_ID)
pnpm run make:store
# runs tools/packaging/make-store.mjs -> nx run electron-backend:make-store (see docs/MICROSOFT-STORE.md)
```

### Electron CDP Debugging

- Start Electron in dev mode with: `nx serve electron-backend`
- Package-script equivalent: `pnpm run serve:backend`
- The workspace is configured to always launch Electron with: `--remote-debugging-port=9222`
- Use CDP clients (Chrome DevTools Protocol tools) against: `127.0.0.1:9222`
- When the task is Electron automation/debugging, use the `electron` skill
- Do not auto-open DevTools during normal CDP automation. In development, DevTools is opt-in via `ELECTRON_OPEN_DEVTOOLS=1`.
- If DevTools is open, `agent-browser --cdp 9222 ...` may attach to the DevTools page instead of the IPTVnator window (symptoms: `tab list` shows `about:blank`, empty snapshots, black screenshots). Inspect targets with `curl http://127.0.0.1:9222/json/list` and connect directly to the app page's `webSocketDebuggerUrl`.

For startup tracing or white-screen debugging:

```bash
IPTVNATOR_TRACE_STARTUP=1 nx serve electron-backend
```

Useful narrower flags:

- `IPTVNATOR_TRACE_IPC=1` traces renderer `window.electron.*` bridge calls
- `IPTVNATOR_TRACE_DB=1` traces DB worker requests and DB progress events
- `IPTVNATOR_TRACE_SQL=1` traces SQLite statements in both main and worker connections
- `IPTVNATOR_TRACE_WINDOW=1` traces BrowserWindow navigation/load lifecycle
- `IPTVNATOR_TRACE_PLAYER=1` traces external-player launch/reuse/polling debug output
- `IPTVNATOR_TRACE_RENDERER_CONSOLE=1` mirrors renderer console logs into the Electron terminal

For GPU/compositor debugging:

```bash
IPTVNATOR_DISABLE_HARDWARE_ACCELERATION=1 nx serve electron-backend
```

If the Nx daemon gets into a bad state before rerunning Electron:

```bash
pnpm nx reset
```

Use global `agent-browser` (preferred):

```bash
# Verify CDP targets
agent-browser --cdp 9222 tab list

# Switch to the app tab and inspect interactive elements
agent-browser --cdp 9222 tab 1
agent-browser --cdp 9222 snapshot -i -c -d 4

# Capture debug artifacts
agent-browser --cdp 9222 screenshot /tmp/iptvnator-cdp.png
agent-browser --cdp 9222 trace start /tmp/iptvnator.trace.zip
agent-browser --cdp 9222 wait 1500
agent-browser --cdp 9222 trace stop /tmp/iptvnator.trace.zip
```

If `agent-browser` is not in PATH, use:

```bash
npx --yes agent-browser --cdp 9222 tab list
```

### Testing

```bash
# Run frontend tests
pnpm run test:frontend
# or
pnpm nx test web

# Run backend tests
pnpm run test:backend
# or
pnpm nx test electron-backend

# Run targeted E2E tests (Playwright)
pnpm nx run web-e2e:e2e-ci--src/xtream.e2e.ts
pnpm nx run electron-backend-e2e:e2e-ci--src/search.e2e.ts

# Run broad E2E suites only when the impact justifies it
pnpm nx e2e web-e2e
pnpm nx e2e electron-backend-e2e

# Run tests with coverage when needed
pnpm nx test web --configuration=ci
```

Before finishing behavior changes or bug fixes, follow `Regression Prevention And Test Updates` above and report the test impact decision in the final summary.

### Linting

```bash
# Lint all projects (what CI enforces on every PR)
pnpm run lint

# Lint a single project
nx lint web
nx lint electron-backend
```

CI runs lint for every project (`.github/workflows/ci.yml`). This enforces the
Nx module-boundary tags, the legacy bare-alias ban, and a `max-lines` ESLint
rule (hard maximum 400 lines per TypeScript file). Pre-existing oversized files
are baselined in `tools/eslint/max-lines-baseline.mjs`; regenerate the baseline
with `node tools/eslint/generate-max-lines-baseline.mjs` after splitting a file.
Never add new files to the baseline.

## Architecture

### Monorepo Structure (Nx Workspace)

This is an Nx monorepo with the following structure:

- **apps/web** - Angular application (frontend, shared by Electron and PWA); panel login UI in `src/app/panel-login/` + `login.component.*`, sports section in `src/app/sports/` (agenda + Tablas/Selecciones/Equipos tabs), profiles screen and route gate in `src/app/profiles/`, panel cache rebuild in `src/app/services/panel-cache-sync.service.ts`
- **apps/electron-backend** - Electron main process
- **apps/web-backend** - HTTP backend for the self-hosted PWA (`/parse`, `/parse-xml`, `/xtream`, `/stalker` CORS proxy endpoints)
- **apps/remote-control-web** - Mobile remote-control web app served by the Electron backend
- **apps/web-e2e** - Playwright E2E tests against the web app
- **apps/electron-backend-e2e** - Playwright E2E tests against the Electron app
- **apps/stalker-mock-server** - Mock Stalker/Ministra portal for dev and E2E
- **apps/xtream-mock-server** - Mock Xtream Codes API for dev and E2E
- **apps/website** - Astro + Tailwind landing page and blog
- **libs/** - Shared libraries:
    - **epg/data-access** - EPG services, runtime bridge, program normalization
    - **m3u-state** - NgRx state management for M3U playlists
    - **playlist/import/feature** - Playlist import flows (file/URL/text upload, Xtream and Stalker import dialogs)
    - **playlist/m3u/feature-player** - M3U video player page and `/workspace/playlists/:id` routes
    - **playlist/shared/{ui,util}** - Shared playlist UI and utilities
    - **portal/xtream/{data-access,feature}** - XtreamStore, services, data sources; routed Xtream components
    - **portal/stalker/{data-access,feature}** - StalkerStore and routed Stalker components
    - **portal/catalog/feature** - Portal catalog UI
    - **portal/downloads/feature** - Download manager UI
    - **portal/shared/{data-access,ui,util}** - Cross-portal shared code
    - **services** - Abstract DataService contract and shared app services (incl. the TMDB metadata enrichment module in `lib/tmdb/` the panel sync client/sports matcher in `lib/panel-sync/` and the panel profiles + kids filter in `lib/profiles/`)
    - **shared/interfaces** - TypeScript interfaces and types (incl. `ElectronBridgeApi`)
    - **shared/database** - Canonical Drizzle schema and DB connection (used by the Electron backend)
    - **shared/m3u-utils** - M3U playlist utilities
    - **shared/testing** - Shared test helpers
    - **ui/components** - Reusable UI components (incl. channel list)
    - **ui/epg** - EPG UI (timeline ribbon, multi-EPG, progress panel, program dialogs)
    - **ui/playback** - Player UI (video/audio players)
    - **ui/pipes** - Angular pipes
    - **ui/remote-control** - Remote-control UI pieces
    - **ui/shared-portals** - Shared portal types (`LiveEpgPanelSummary`)
    - **ui/styles** - Shared styles/theme
    - **workspace/{shell,dashboard}** - Workspace shell (layout/navigation) and dashboard

### Frontend Architecture (Angular)

**State Management**: Uses NgRx for playlist state management:

- Store configuration in `apps/web/src/app/app.config.ts`
- Playlist state, actions, effects, and reducers in `libs/m3u-state/`
- Entity adapter pattern for managing playlists collection
- Router store integration for route-based state

**XtreamStore Architecture** (Signal Store with Feature Composition):

The Xtream Codes module uses NgRx Signal Store with a layered architecture:

```
┌─────────────────────────────────────────────────────────────────┐
│                        PRESENTATION LAYER                        │
│              Components use XtreamStore (facade)                 │
└─────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────┐
│                         FACADE LAYER                             │
│                         XtreamStore                              │
│            (Composes feature stores, unified API)                │
└─────────────────────────────────────────────────────────────────┘
                                  │
        ┌────────────┬────────────┼────────────┬────────────┐
        ▼            ▼            ▼            ▼            ▼
┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐
│  withPortal│ │withContent │ │withSelection│ │ withSearch │ │ withPlayer │
└────────────┘ └────────────┘ └────────────┘ └────────────┘ └────────────┘
        │                           │              │
        └───────────────────────────┼──────────────┘
                                    ▼
┌─────────────────────────────────────────────────────────────────┐
│                    DATA SOURCE LAYER                             │
│                   IXtreamDataSource                              │
│         ┌───────────────────┬───────────────────┐               │
│         ▼                   ▼                                    │
│  ElectronDataSource    PwaDataSource                            │
│  (DB-first + API)      (API-only)                               │
└─────────────────────────────────────────────────────────────────┘
```

File structure:

```
libs/portal/xtream/
├── data-access/src/lib/
│   ├── stores/
│   │   ├── features/
│   │   │   ├── with-portal.feature.ts             # Playlist & portal status
│   │   │   ├── with-content.feature.ts            # Categories & streams
│   │   │   ├── with-selection.feature.ts          # UI selection & pagination
│   │   │   ├── with-search.feature.ts             # Search functionality
│   │   │   ├── with-epg.feature.ts                # EPG data
│   │   │   ├── with-player.feature.ts             # Stream URLs & player
│   │   │   ├── with-playback-positions.feature.ts # Resume/playback positions
│   │   │   └── index.ts
│   │   ├── xtream.store.ts                        # Facade composing all features
│   │   └── index.ts
│   ├── services/
│   │   ├── xtream-api.service.ts                  # Xtream Codes API calls
│   │   ├── xtream-url.service.ts                  # Stream URL construction
│   │   ├── favorites.service.ts                   # Favorites persistence
│   │   ├── epg-queue.service.ts                   # EPG fetch queueing
│   │   ├── xtream-xmltv-fallback.service.ts       # XMLTV fallback EPG
│   │   └── index.ts
│   ├── data-sources/
│   │   ├── xtream-data-source.interface.ts        # Abstract interface + types
│   │   ├── electron-xtream-data-source.ts         # DB-first implementation
│   │   ├── pwa-xtream-data-source.ts              # API-only implementation
│   │   └── index.ts                               # provideXtreamDataSource() factory
│   ├── with-favorites.feature.ts                  # Favorites feature
│   └── with-recent-items.ts                       # Recently viewed feature
└── feature/src/lib/                               # Routed components
    ├── xtream-feature.routes.ts                   # createXtreamRoutes(): /workspace/xtreams/:id tree
    ├── live-stream-layout/, vod-details/, serial-details/, ...
    └── global-search-results/                     # Global search (Electron-only route)
```

Key patterns:

- **Feature stores**: Each `with*.feature.ts` uses `signalStoreFeature()` for focused functionality
- **Facade pattern**: `XtreamStore` composes all features, maintaining backward compatibility
- **Data source abstraction**: `IXtreamDataSource` interface with environment-specific implementations
- **Factory injection**: `provideXtreamDataSource()` selects Electron or PWA implementation at runtime

Data strategies by environment:
| Environment | Strategy |
|-------------|----------|
| **Electron** | DB-first: Check DB → fetch API if missing → cache to DB |
| **PWA** | API-only: Always fetch from API, store in memory |

**M3U Playlist Module Architecture**:

The M3U playlist module handles traditional M3U/M3U8 playlists with support for 90,000+ channels.

```
┌─────────────────────────────────────────────────────────────────────┐
│                         VIDEO PLAYER PAGE                            │
│        libs/playlist/m3u/feature-player/src/lib/video-player/       │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌───────────────────────────────────────────────┐│
│  │   Sidebar   │  │        Video Player (ArtPlayer/Video.js)      ││
│  │ ┌─────────┐ │  │                                               ││
│  │ │Channel  │ │  ├───────────────────────────────────────────────┤│
│  │ │List     │ │  │  EPG timeline ribbon (app-epg-timeline)       ││
│  │ │Container│ │  │  horizontal, under the player                 ││
│  │ └─────────┘ │  └───────────────────────────────────────────────┘│
│  └─────────────┘                                                    │
└─────────────────────────────────────────────────────────────────────┘
```

The live EPG panel is a horizontal **timeline ribbon** under the player (`app-epg-timeline`, `libs/ui/epg/src/lib/epg-timeline/`), not a right-side drawer (reworked in PR #1102). See `docs/architecture/m3u-playlist-module.md` for the timeline's controllers and scroll behavior.

**Radio Channel Layout** (when `channel.radio === 'true'`):

```
┌─────────────────────────────────────────────────────────────────────┐
│  ┌─────────────┐  ┌────────────────────────────────────────────────┐│
│  │   Sidebar   │  │  Blurred backdrop (station logo)              ││
│  │             │  │  ┌──────────┐                                 ││
│  │             │  │  │ Artwork  │  ← cinematic hero layout        ││
│  │             │  │  └──────────┘                                 ││
│  │             │  │  Station Name                                 ││
│  │             │  │  [LIVE] badge                                 ││
│  │             │  │  ⏮  ▶/⏸  ⏭   ← transport controls          ││
│  │             │  │  🔊 ━━━━━━━━━  ← volume slider               ││
│  │             │  │  (no EPG panel)                               ││
│  └─────────────┘  └────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────┘
```

Key radio behavior:

- Detection: `channel.radio === 'true'` (string from M3U `radio` attribute)
- The audio player always renders inline — `shouldShowInlinePlayer` is bypassed for radio
- EPG panel is conditionally hidden in the template when radio is active
- Volume is shared with video player via `localStorage` key `'volume'`
- Keyboard: ArrowUp/Down adjusts volume by 5%, M toggles mute
- Component: `libs/ui/playback/src/lib/audio-player/audio-player.component.ts`

Channel List Component Structure (parent coordinator pattern):

```
libs/ui/components/src/lib/channel-list-container/
├── channel-list-container.component.ts   # Parent - shared state coordinator
├── all-channels-view/                     # Virtual scroll + debounced search
├── groups-view/                           # Expansion panels + infinite scroll
├── favorites-view/                        # CDK drag-drop reordering
├── recent-view/                           # Recently viewed channels
└── channel-list-item/                     # Individual channel display
```

Key patterns:

- **EnrichedChannel**: Pre-computed EPG data attached to channels for performance
- **Parent coordinator**: Manages shared signals (`channelEpgMap`, `progressTick`, `favoriteIds`)
- **Virtual scrolling**: CDK virtual scroll for 90,000+ channel lists
- **Infinite scroll**: IntersectionObserver in groups view loads 50 items at a time
- **Global progress tick**: Single 30s interval instead of per-item intervals

State management via NgRx (`libs/m3u-state/`):

- `PlaylistActions`: loadPlaylists, addPlaylist, removePlaylist, parsePlaylist
- `ChannelActions`: setChannels, setActiveChannel, setAdjacentChannelAsActive
- `EpgActions`: setActiveEpgProgram, setCurrentEpgProgram, setEpgAvailableFlag
- `FavoritesActions`: updateFavorites, setFavorites

See `docs/architecture/m3u-playlist-module.md` for complete documentation.

**Routing**: Lazy-loaded routes in `apps/web/src/app/app.routes.ts`. All user-facing routes are nested under the workspace shell (`/workspace/...`) behind `AuthGuard`; `/` redirects to `/login` (panel device login), which enters the workspace once the panel session is active. `/workspace` and `/workspace/dashboard` open the first Xtream playlist's `home` when one exists (`WorkspaceStartupPreferencesService.resolveXtreamHomePath`).

- Dashboard: `/workspace/dashboard`; sources overview: `/workspace/sources`
- M3U player: `/workspace/playlists/:id` (children: `favorites`, `recent`, `:view`) — routes in `libs/playlist/m3u/feature-player`
- Xtream Codes: `/workspace/xtreams/:id` (children: `home`, `explore`, `continue-watching`, `my-list`, `live`, `vod`, `series`, `search`, `actor/:personId`, `recently-added`, `favorites`, `recent`, `downloads`; `''` redirects to `home`) — `libs/portal/xtream/feature/src/lib/xtream-feature.routes.ts`. `home` (Inicio), `explore` (grid with `type`/`platform`/`genre`/`category`/`sort`/`q` query params) and the `vod`/`series` roots are the Netflix pages in `libs/portal/xtream/feature/src/lib/nf/`; `vod/:categoryId` keeps the old category grid
- Stalker portal: `/workspace/stalker/:id` (children: `itv`, `vod`, `radio`, `series`, `favorites`, `recent`, `search`, `actor/:personId`, `downloads`) — `libs/portal/stalker/feature/src/lib/stalker-feature.routes.ts`
- Global collections: `/workspace/global-favorites`, `/workspace/global-recent`
- Global search: `/workspace/search` (Electron-only; a guard redirects the PWA to `/workspace/sources`)
- Downloads: `/workspace/downloads`
- Sports (panel agenda + "TV en vivo"): `/workspace/sports` — `apps/web/src/app/sports/`
- Owner's review theme («Tema de prueba», panel Pantalla Falsa, only with Omitir): `/review` (outside the workspace, no `AuthGuard`; only after `review_login`) — `apps/web/src/app/panel-login/review/`
- Profiles («¿Quién está viendo?», only with profiles on in the panel): `/profiles` (`?manage=1` = Administrar perfiles, `?next=` = where to go after choosing; behind `AuthGuard`, outside the workspace) — `apps/web/src/app/profiles/`; every workspace child goes through `profilesGateGuard`
- Only the panel line opens: every workspace child also goes through `panelSourceGuard` (`apps/web/src/app/panel-login/panel-source.guard.ts`): `/workspace/xtreams/:id` only for the panel line (`session_token` = `panel-<id>`), `/workspace/playlists/:id` (M3U) and `/workspace/stalker/:id` never
- Settings: `/workspace/settings` (`/settings` redirects there)

**Service Architecture** (Factory Pattern):

- Abstract `DataService` class in `libs/services/src/lib/data.service.ts` defines the contract
- Two environment-specific implementations:
    - `ElectronService` (`apps/web/src/app/services/electron.service.ts`) - Uses IPC to communicate with Electron backend
    - `PwaService` (`apps/web/src/app/services/pwa.service.ts`) - Uses HTTP API and IndexedDB for standalone web version
- Factory function `DataFactory()` in `apps/web/src/app/app.config.ts` determines which implementation to inject:
    ```typescript
    if (window.electron) {
        return inject(ElectronService);
    }
    return inject(PwaService);
    ```

**Data Storage (Environment-Specific)**:

- **Electron**: SQLite database via Drizzle ORM (`better-sqlite3` driver)
    - Location: `~/.iptvnator/databases/iptvnator.db` (Linux: `$SNAP_USER_COMMON/iptvnator` in the Snap, `$XDG_DATA_HOME/iptvnator` in the Flatpak, else an existing `~/.iptvnator` or `~/.local/share/iptvnator` — `resolveDefaultDataRoot` in `libs/shared/database/src/lib/path-utils.ts`)
    - Full-featured relational database with foreign keys and indexes
    - Canonical schema and connection live in `libs/shared/database`
- **PWA (Web)**: IndexedDB via `ngx-indexed-db`
    - Browser-based NoSQL storage
    - Same schema structure but implemented in IndexedDB
    - Limited by browser storage quotas

**TypeScript File Size Rule**:

Keep TypeScript files under **300 lines**. Hard maximum is **350–400 lines**.

- When creating new files, design them to stay within this limit from the start.
- When adding a feature to an existing file that would push it past 350 lines, **refactor first**: extract helpers, sub-services, or feature modules before adding the new code.
- When you notice a file already exceeds 350 lines, **proactively suggest a refactoring** (or perform it if the change is straightforward) — even if the immediate task is small.

Typical split strategies:

- Angular components: extract child components, move logic to a dedicated service or store feature
- Signal store features: split into smaller `with*` feature functions in separate files
- Services: split by responsibility (e.g. separate API, transformation, and state concerns)
- Utility files: group by domain and export from a barrel `index.ts`

This rule exists to keep the codebase navigable and reviewable. A 150-line file is always preferable to a 500-line file.

---

**Angular Coding Standards**:

This project uses modern Angular signal-based APIs and patterns. **ALWAYS** use the following:

- **Component Queries**: Use `viewChild()`, `viewChildren()`, `contentChild()`, `contentChildren()` instead of `@ViewChild`, `@ViewChildren`, `@ContentChild`, `@ContentChildren` decorators

    ```typescript
    // ✅ Correct - Signal-based
    readonly menu = viewChild.required<MatMenu>('menuRef');
    readonly items = viewChildren<ElementRef>('item');

    // ❌ Incorrect - Old decorator syntax
    @ViewChild('menuRef') menu!: MatMenu;
    @ViewChildren('item') items!: QueryList<ElementRef>;
    ```

    **Important**: When using signals in templates with properties that expect non-signal values, unwrap the signal by calling it:

    ```html
    <!-- ✅ Correct - Unwrap the signal -->
    <button [matMenuTriggerFor]="menu()">Open Menu</button>

    <!-- ❌ Incorrect - Signal not unwrapped -->
    <button [matMenuTriggerFor]="menu">Open Menu</button>
    ```

- **Component Inputs/Outputs**: Use `input()` and `output()` functions instead of `@Input()` and `@Output()` decorators

    ```typescript
    // ✅ Correct - Signal-based
    readonly title = input.required<string>();
    readonly size = input<number>(10); // with default value
    readonly clicked = output<string>();

    // ❌ Incorrect - Old decorator syntax
    @Input({ required: true }) title!: string;
    @Input() size = 10;
    @Output() clicked = new EventEmitter<string>();
    ```

- **Reactive State**: Use signal primitives for reactive state management

    ```typescript
    // ✅ Use signal(), computed(), effect(), linkedSignal()
    readonly count = signal(0);
    readonly doubled = computed(() => this.count() * 2);

    constructor() {
        effect(() => {
            console.log('Count changed:', this.count());
        });
    }
    ```

- **Host Bindings**: Use `@HostBinding()` and `@HostListener()` decorators (these don't have signal equivalents yet)

    ```typescript
    @HostBinding('class.active') get isActive() { return this.active(); }
    @HostListener('click') onClick() { /* ... */ }
    ```

- **Control Flow**: Use `@if`, `@for`, `@switch` instead of `*ngIf`, `*ngFor`, `*ngSwitch`

    ```typescript
    // ✅ Correct - Modern syntax
    @if (isLoggedIn()) {
        <p>Welcome!</p>
    }

    @for (item of items(); track item.id) {
        <li>{{ item.name }}</li>
    }

    // ❌ Incorrect - Old syntax
    <p *ngIf="isLoggedIn">Welcome!</p>
    <li *ngFor="let item of items; trackBy: trackById">{{ item.name }}</li>
    ```

### Backend Architecture (Electron)

**Main Entry**: `apps/electron-backend/src/main.ts`

- Bootstraps Electron app and initializes database
- Registers event handlers for IPC communication

**Database**:

- **ORM**: Drizzle ORM with `better-sqlite3` (local SQLite file)
- **Location**: `~/.iptvnator/databases/iptvnator.db` (avoids spaces in path; Linux follows XDG / Snap / Flatpak, see Data Storage)
- **Schema** (`libs/shared/database/src/lib/schema.ts` — canonical; `apps/electron-backend/src/app/database/schema.ts` is a backwards-compat re-export shim):
    - `playlists` - Playlist metadata (M3U, Xtream, Stalker)
    - `categories` - Content categories (live, movies, series)
    - `content` - Streams/VOD/series items
    - `favorites` - User favorites
    - `recentlyViewed` - Watch history
    - `epgChannels`, `epgPrograms` - Persisted EPG data
    - `playbackPositions` - Resume positions
    - `downloads` - Download manager state
    - `appState` - Key-value app state (also tracks one-off data migrations)
    - `tmdbMetadata` - TMDB enrichment cache (details payloads + search match resolutions, keyed by media type/lookup key/language)
- **Connection**: `libs/shared/database/src/lib/connection.ts`
    - `createTables()` auto-creates tables on init (`CREATE TABLE IF NOT EXISTS`)
    - Provides full read-write access for `electron-backend` and a read-only mode
    - A root `drizzle.config.ts` configures Drizzle Kit tooling (points at the schema via the compat shim)

**IPC Communication**:

- **Preload script**: `apps/electron-backend/src/app/api/main.preload.ts`
    - Exposes `window.electron` API via `contextBridge`
    - All IPC channels defined here (playlist operations, EPG, database CRUD, external players, etc.)
    - The canonical TypeScript contract is `ElectronBridgeApi` in `libs/shared/interfaces/src/lib/electron-api.interface.ts`; `global.d.ts`, `apps/web/src/typings.d.ts`, and `main.preload.ts` must reference this shared type instead of maintaining separate method lists.
- **Event handlers**: `apps/electron-backend/src/app/events/`
    - `database.events.ts` - Database CRUD operations
    - `playlist.events.ts` - Playlist import/update
    - `epg.events.ts` - EPG IPC registration and freshness/fetch orchestration; worker lifecycle lives in `epg-worker.service.ts`, DB lookups in `epg-query.service.ts`
    - `xtream.events.ts` - Xtream Codes API
    - `stalker.events.ts` - Stalker portal API
    - `player.events.ts` - External player IPC registration; MPV/VLC lifecycle logic lives in `mpv-session.service.ts`, `vlc-session.service.ts`, and shared `external-player-*` helpers
    - `settings.events.ts` - App settings
    - `electron.events.ts` - App version, etc.
- **Panel** (`apps/electron-backend/src/app/panel/`): device id, AES-GCM login crypto (`PANEL_LOGIN_REQUEST`), master-key loading (`PANEL_MASTER_KEY` env or git-ignored `assets/panel-key.json` written by `tools/panel/write-panel-key.mjs`; never commit the key), DNS button IPC `SECURE_DNS_GET/SET` (choice stored as `SECURE_DNS_MODE`): «Automático» = automatic fallback in `services/smart-dns.service.ts` (DoH servers by IP first, `SecureDnsOption.ip`) (system resolver first, DoH Cloudflare → Google on DNS-type failures, route remembered in the store as `DNS_ROUTE`), any provider (Cloudflare, Google, Quad9, AdGuard, NextDNS, OpenDNS) = always that DoH server; remote cache clear `panel-cache-clear.ts` (`PANEL_CLEAR_CACHE_RESTART`: HTTP caches + re-downloadable SQLite tables, then `app.relaunch()`); bridge in `panel.preload.ts`, contract `PanelBridgeApi`

**Workers** (`apps/electron-backend/src/app/workers/`):

- EPG parsing: `epg-parser.worker.ts`; main-process worker lifecycle is coordinated from `apps/electron-backend/src/app/events/epg-worker.service.ts`
- Non-EPG SQLite work: `database.worker.ts` (see `docs/architecture/sqlite-db-worker.md`)
- Playlist refresh: `playlist-refresh.worker.ts`

### Key Features

**Playlist Support**:

- M3U/M3U8 files (local or URL)
- Xtream Codes API (`username`, `password`, `serverUrl`)
- Stalker portal (`macAddress`, `url`)

**Video Players**:

- Built-in HTML5 player with HLS.js or Video.js
- External players: MPV, VLC (via IPC to Electron backend); VLC is offered only on Windows (`RuntimeCapabilitiesService.supportsVlc`: Settings and the command palette hide it on macOS/Linux, and `SettingsStore` turns a saved VLC choice into MPV there); on Linux the Flatpak runs its bundled `/app/bin/mpv` inside the sandbox and the Snap only its `$SNAP/usr/bin/mpv` (`external-player-launch-context.ts`); VLC is not available in the Snap/Flatpak
- Embedded MPV (experimental, macOS/Windows/Linux): renders mpv video inside the Electron window through a native addon. macOS uses the libmpv render API in an `NSOpenGLView`; Windows uses in-process libmpv with `--wid` against an app-owned child `HWND`; Linux spawns an out-of-process `mpv --wid=<x11-window>` controlled over a JSON IPC socket (X11/XWayland only, requires system `mpv` on PATH; subtitles/speed/aspect/recording are not exported there). mpv's own screensaver inhibition does not apply to any of these paths, so `EmbeddedMpvNativeService` holds an Electron `powerSaveBlocker` (`prevent-display-sleep`) whenever any session's status is `playing`, and releases it on pause, dispose, or shutdown. Service: `apps/electron-backend/src/app/services/embedded-mpv-native.service.ts`; full architecture: `docs/architecture/embedded-mpv-native.md`. The native addon is only compiled with `IPTVNATOR_BUILD_EMBEDDED_MPV=1` (`tools/embedded-mpv/build-native-addon.cjs`), which `.github/workflows/build-macos.yml` sets (LGPL runtime built per arch and cached); other builds ship without it.
- Automatic recovery in `WebPlayerViewComponent` (`libs/ui/playback/src/lib/web-player-view/playback-recovery.ts`): a failing stream is retried once on the other scheme (http ↔ https, `stream-scheme.util.ts` in `@iptvnator/shared/interfaces`; a scheme that plays is remembered per host for the session), then a format failure (`externalFallbackRecommended`) switches that stream to embedded MPV when `EmbeddedMpvAvailabilityService` says it works (bridge + `prepareEmbeddedMpv().supported`), without changing the saved player; otherwise the diagnostic banner stays and that stream stops trying (no reload loop)
- Default player (`defaultVideoPlayer()` in `libs/services/src/lib/default-player.ts`, used by `SettingsStore` defaults): MPV on Windows and Linux (shipped in `resources/bin/mpv`: `bin/` on Windows, the portable mpv of `tools/linux/bundle-mpv.sh` on Linux; Snap and Flatpak bring their own), MPV integrado (`EmbeddedMpv`) on macOS (the Mac app ships libmpv, not the mpv program), Video.js in the PWA. Saves holding the old Video.js default move once (`migrateDefaultPlayer`, localStorage `mpx:player-mpv-v1`); a default MPV integrado that does not work on that Mac goes back to Video.js (`SettingsStore.checkEmbeddedDefault`); a player chosen by hand is kept
- Mixed player mode: with MPV/VLC selected, movies and series open in MPV/VLC but live channels play inline with Video.js (`PlayerService.isEmbeddedLivePlayer`, `WebPlayerViewComponent.selectedPlayer`), unless Settings › "Canales en vivo también con MPV/VLC" (`liveExternalPlayer`) is on
- Audio/subtitle track menus (embedded MPV, ArtPlayer HLS audio) show only the language ("Español latino", "Inglés"; repeated ones numbered "Inglés 2"), never codecs or the provider's technical title — `libs/ui/playback/src/lib/track-language.util.ts`, same rules as the TV/mobile apps
- Inline players do not cap quality (hls.js `capLevelToPlayerSize: false` + 120 MB buffer, VHS `limitRenditionByPlayerDimensions: false`; `libs/ui/playback/src/lib/playback-quality/`)

**VOD/Series Detail Pages (two-state layout)**:

- Xtream and Stalker detail pages use the shared `PortalDetailShellComponent` (`libs/ui/components/src/lib/portal-detail-shell/`) with two states: **Browse** (hero with poster/metadata/actions, episodes below) and **Watch** (hero collapses with a ~300ms morph, the inline player takes the full content width, metadata moves to an About block below the episodes)
- Watch state derives from `inlinePlayback() !== null` only; external MPV/VLC playback keeps the browse layout. Esc and "Close player" exit to browse without navigation; the now-playing back arrow is route-level back (straight to the list via the host's `goBack()`). In the inline web player the back arrow and "Close player" first ask "¿Salir del video?" (`PortalInlinePlayerComponent.askExit`)
- Netflix-style next episode (same as the TV and phone apps): during the last 15 s the inline player shows a card with the countdown (`nextSeconds`); "Ver ahora" plays the next episode, "Cancelar" lets the end play and the series autoplay (`playbackEnded`) moves on; an `ended` far from the real end (cut stream) is ignored so it never jumps to the next episode
- Hosts pass hero chips/meta/actions as `*appDetailTags`/`*appDetailMeta`/`*appDetailActions` templates; the shell stamps them into both the hero and the About block
- Seasons are tabs (`SeasonTabsComponent`, dropdown beyond 6 seasons) with auto-selection (playing episode's season → resume season → first) that fires the same `seasonSelected` lazy-load/enrichment hooks as manual clicks; grid/list episode view toggle persists to localStorage; season descriptions come from `get_series_info` (Xtream) or TMDB (Stalker)
- See `docs/architecture/embedded-inline-playback.md` ("Two-State Detail Layout")

**Radio Player**:

- Dedicated audio player for channels with `radio="true"` M3U attribute
- Cinematic layout: blurred station logo as backdrop, floating artwork card, transport controls
- Always uses the built-in inline player — external player settings (MPV/VLC) are ignored for radio
- EPG panel is hidden for radio channels (radio streams have no EPG data)
- Volume synced with video player via shared `localStorage` key `'volume'`
- Keyboard shortcuts: ArrowUp/ArrowDown (volume), M (mute)
- Component: `libs/ui/playback/src/lib/audio-player/audio-player.component.ts`

**EPG (Electronic Program Guide)**:

- XMLTV format support
- Background parsing in worker thread
- Stored in database for quick lookup

**TMDB Metadata Enrichment** (opt-in):

- Enriches Xtream and Stalker VOD/series detail views with TMDB data (plot, cast with avatar chips, director, genres, rating, artwork, YouTube trailers) via a field-level merge — the provider stays authoritative for stream data and any field TMDB can't fill; Cyrillic titles are searched with `ru-RU` so exact-title matching works
- "Similar" rail in ALL detail views: TMDB recommendations matched against the provider catalog by normalized title, two-tier — exact form first, year-stripped fallback gated on year compatibility (`libs/portal/xtream/feature/src/lib/tmdb-similar.util.ts`, `normalizeTitleKeys`); cross-portal matches from other imported Xtream playlists supplement the Xtream rail and fully power the Stalker rail (`CrossPortalSimilarService` in `libs/services`, batched `DB_MATCH_TITLES`, Electron only); detail components re-initialize on route param changes since the router reuses them for detail→detail navigation
- Season/episode enrichment: opening a season lazily fetches `/tv/{id}/season/{n}` and overlays real episode names, overviews and stills via `mergeEpisodesWithTmdb` (Xtream: `XtreamStore.enrichSelectedSerialSeason`; Stalker: overlay in the series view's `mappedSeasons`)
- Dashboard: opt-in "Trending this week" rail (weekly TMDB trending matched against imported Xtream playlists via one batched `DB_MATCH_TITLES` request; Electron-only, `dashboardRails.tmdbTrending` toggle) and hero TMDB extras (backdrop fallback, rating + genre badges, memoized per session; series heroes show the tracked S/E badge from playback positions) — `DashboardTrendingService` in `libs/workspace/dashboard/data-access`, `DashboardHeroTmdbService` in `libs/workspace/dashboard/feature`; both load async after first paint
- Actor pages: cast avatar chips are clickable (TMDB person id) and open `actor/:personId` inside the current portal — TMDB person bio + full filmography; Xtream matches titles against the loaded catalog (direct navigation), unmatched titles and all Stalker titles open the portal search prefilled (`?q=`); shared UI in `libs/ui/shared-portals` (`ActorViewComponent`)
- Actor page "All portals" scope (Electron only): batched `DB_MATCH_TITLES` worker op (trigram FTS over all imported Xtream playlists, `apps/electron-backend/src/app/database/operations/title-match.operations.ts`); `normalizeTitle` is shared renderer/worker via `libs/shared/interfaces/src/lib/title-normalization.util.ts`
- Opt-in via `Settings > Metadata (TMDB)` (sends titles to TMDB); optional user API key overrides the embedded default (`DEFAULT_TMDB_API_KEY` in `libs/services/src/lib/tmdb/tmdb-config.ts` — an empty placeholder in the repo by design; the real key lives in the `TMDB_API_KEY` GitHub Actions secret and is injected at CI build time by `tools/tmdb/inject-tmdb-key.mjs`); with the panel's key (`readPanelTmdbKey`) `TmdbApiService.request` goes through the panel's `api/tmdb.php` (its key and 24 h cache) and only straight to TMDB when the panel does not answer or with a key typed in Settings
- Match confidence: provider `tmdb_id` trusted fully; otherwise normalized-title + year (±1) search with a strict gate — no confident match means no enrichment. `buildSearchTitleVariants` also searches the title cleaned like the panel, Roku and Android do (`tmdbSearchTitle` in `@iptvnator/shared/interfaces`: «NETFLIX - …», «|LAT| …», seasons, emojis; same 24 cases as the panel's `tools/title_clean_vectors.json`) and its first part
- Detail views render provider data immediately; enrichment patches the selection asynchronously (staleness-guarded)
- Cached in SQLite `tmdb_metadata` (Electron, via DB worker ops `DB_GET/SET_TMDB_METADATA`) or in-memory (PWA); localized via the app language setting
- Service layer: `libs/services/src/lib/tmdb/`; store glue: `libs/portal/xtream/data-access/src/lib/stores/xtream-tmdb-enrichment.ts` and `libs/portal/stalker/data-access/src/lib/stores/stalker-tmdb-enrichment.ts` (hooked in `withStalkerSelection().setSelectedItem`)
- TMDB attribution (logo + disclaimer) is required and shown in the settings TMDB section and About
- See `docs/architecture/tmdb-metadata-enrichment.md`

**Favorites and Recently Viewed**:

- Per-playlist favorites and global favorites
- Recently viewed tracks watch history

**Panel integration** (see `docs/architecture/panel-integration.md`):

- Only source (1.6.8): the app plays only the line the panel gives the device — `panelSourceGuard` on the workspace routes, `PanelSessionService.removeOtherLines` removes every other playlist (M3U and Stalker too) on each session start, and there is no add-playlist dialog (`AppWorkspaceShellActionsService.openAddPlaylistDialog` goes back to the panel line), no "add" commands in the Ctrl+K palette, no file drop on the window and no Settings backup import/export; see "The panel line is the only source" in `panel-integration.md`
- Login: `/login` uses `check_mac` / `fetch_dns` / `submit_url` / `auto_demo` against panel `login.php` (encrypted in the Electron main process); the password eye (`login.component.html`, also the line password of «¿Olvidaste el PIN?» in `profile-pin.component.ts`) shows the password and hides it again (eye / crossed eye, «Mostrar / Ocultar contraseña»); «Cerrar sesión» (profile menu, `/login?out=1`, `PanelSignOutService`) leaves the login without `check_mac` or automatic entry until the app is opened again, the login has «Verificar activación» (`check_mac` on demand) and typed credentials send `replace: 1` in `submit_url` (the panel leaves the MAC with the new user only); the line becomes one Xtream playlist plus `session_*` localStorage keys; `check_mac` / `auto_demo` ask for the encrypted line (`enc: 1`); a reseller demo code typed in the password box goes as `reseller` (`isResellerCode`); TLS: the panel and public APIs always need a valid certificate, IPTV servers do not (`apps/electron-backend/src/app/util/tls-policy.ts`); every payload carries `platform` (`windows` / `macos` / `linux`, `panelAppId()`), `lang` (app language, so panel texts come translated) and `ts` (unix seconds, the panel's anti-replay check; a 401 `ts_*` reply with `server_time` retries once with the clock corrected and a 401 `replay` once with a new `ts`, `panel-login.service.ts`); when the panel domain does not answer the panel is reached through its public door `https://mpxplayer.work/api/` (the door that answered is remembered across starts for 6 h in `panel-door.ts`, a fixed DNS provider starts on the door, the first door waits at most 8 s, and the renderer follows it through `publicDoor`, see "Public door" in `panel-integration.md`); unregistered devices may get the panel «Pantalla Falsa» (`apps/web/src/app/panel-login/fake-screen/`); while the first device check runs the login shows only a dark spinner (`.nf-login-checking`), so an active fake screen is the first thing seen; the login poster wall comes from the panel's `api/tmdb.php?path=movie/now_playing` (distributor key, or the owner's with Omitir; no key or no answer = no wall, nothing cached, `login-posters.service.ts`); the Auto-Demo button follows the `features` action (`features.demo`, fallback `tenant_config` / shown with Omitir when the panel does not know it); `check_mac` carries `cc` and its `cache_clear` reply triggers the remote cache clear + restart (`cache-clear.util.ts`, IPC `PANEL_CLEAR_CACHE_RESTART`, see "Remote cache clear"): with nothing stored, an order whose `cache_clear_at` is under 3 days old clears too; with a video open (inline player, embedded MPV, MPV/VLC — `playback-open.util.ts` in `@iptvnator/shared/interfaces`) it waits until it closes; the 10-minute re-check sends `poll: 1`; errors go encrypted to `api/report.php` (`panel-report.service.ts`, `PanelErrorHandler`); while the app runs `PanelSessionGuardService` ends a demo at `demo_expires` and re-asks `check_mac` every 10 min (a line the panel gave this device and no longer gives → back to `/login`; typed credentials the panel never gave back stay open; a fatal distributor answer is confirmed with a second `tenant_config` before wiping)
- Posters: the Netflix cards go through the panel image cache like Roku, Vega and Android (`TmdbPosterDirective` with `posterSrc`: `api/imgc/<sha1>.jpg` → `api/img.php` → original → TMDB search; `panel-img.ts`, switch `"img"` of `progress.php ?v=2`)
- Sync: `PanelSyncService` (`libs/services/src/lib/panel-sync/`) — token-only auth against `api/progress.php`, keyed per line (`user@host`, scheme-insensitive); "Mi lista" items are matched with the local catalog by `panelFavoritesToItems` (`libs/portal/shared/data-access`); the panel is the source of truth for progress and favorites, local DB rows are a cache rebuilt by `PanelCacheSyncService`; MPV/VLC progress is saved via `external-playback.service.ts`
- EPG: provider first, then `XtreamPanelEpgFallbackService` batches (≤400 channels) to `api/epg.php`
- Alert: `api/alerta.php?format=json` welcome / expiry notice (panel "Alertas" page) shown once per app start by `WorkspacePanelAlertComponent` in the workspace shell; several panel images (`images`) change every `interval` s (3) in the same place
- Sports: `api/sports.php` agenda plus the **Tablas / Selecciones / Equipos** tabs when the panel offers them; with a chosen profile a **Finalizados** day tab next to Hoy / Mañana holds today's ended events (device zone, emptied at 00:00) and Hoy keeps only live and upcoming ones (`eventsForDay`); the live ones come favorites first — the «Eventos favoritos» leagues, then the rest of the «Deporte preferido», then everything else, each group in its usual order (`favoritesFirst` in `sports-schedule.util.ts`, from `LiveSportsService`; nothing is removed) (`tables.on`, `fixtures.on`, `fixtures.nat`): `api/sports_tables.php` standings with region/division/league chips and the team card from `api/sports_team.php` (`SportsTablesComponent`), `api/sports_fixtures.php` 21-day fixtures for the team/country search (last 5 kept) and the national teams list (`SportsFixturesState`, `sports-extra.util.ts`); requests in `libs/services/src/lib/panel-sync/panel-sports.api.ts`; events may carry `tv` (broadcast channels, name without the country since the panel of 26 Nov: «ESPN 2 Honduras» → `{n:"ESPN 2",c:"Honduras"}`; among the client's channels with that name the one of the broadcast country wins, by its name or its folder: `findBroadcastChannel` + `pickByCountry` in `libs/services/src/lib/panel-sync/sports-country.ts`) and, without `tv`, `tvh` (where its home team / league was usually broadcast); as webOS / Vega / Roku, `SportsDataService.matchEvents` matches every match once against the client's visible live channels (no parental-hidden or hidden categories): broadcast channels by name (`channelKey`/`findChannelByName`; a bare name is its first channel, «ESPN» = «ESPN 1»; «+» is «plus» and is dropped as a second try, number words count as digits, HDR/FD/2160p/1080i/East/West/ENG/RAW are noise, and the last resort is `fuzzyChannel`: Levenshtein ratio of the sorted words with the same numbers and a stricter threshold for short names, as the IPTV channel matchers like Stream-Mapparr do — same rules in Roku, webOS/Tizen/VIDAA/Vega and Android), the panel guide, then `findSportsChannel` (panel `match` rules on teams / event name), and last the `tvh` channels (`SportsTvOption.usual`, «suele transmitirlo»; `guess: true`, so the Home live row leaves them out); the card shows the channel and **Ver canales** opens the webOS menu on every playable match of that row / league at once (`SportsComponent.menus`, each with its own channels; the grids use `align-items: start`) (`sports-menu.util.ts`: automatic, each broadcast channel green when owned, guide / teams channels, channel search `searchChannels`; panel `chan: "iptv"` = only the client's channels); the channel plays in the live view even when it is newer than the saved list (`LiveStreamAutoOpenStateService.fallbackItem`; a later navigation without the request never drops it, and it always starts playback), and without an exact one the first event-folder channel plays (never the list); hours and Today/Tomorrow use the computer's time zone: since 27 Nov the panel sends only `s` (UTC seconds; TheSportsDB dates read as UTC with `sp_utc_ts`) and no `tz` / `tzo` / `o`, so a viewer in another country than the panel never sees a shifted hour (`sportsDayKey` in `apps/web/src/app/sports/sports-schedule.util.ts` is always the computer's day; a `tz` / `tzo` an old panel still sends is ignored); the agenda search (`matchesSportsQuery`) looks at teams, event, league, sport and broadcast channels, accent-insensitive, every word
- Blacklist: `login.php` answers 403 `{"code":"device_blocked"}` (check_mac / submit_url / auto_demo / set_pin) for a device on the panel's blacklist: `PanelLoginService` returns status `blocked` (`isDeviceBlocked`), the login shows the panel's text without fake screen or Auto-Demo, and `PanelSessionGuardService` closes an open session on the 10-minute re-check
- En vivo ahora (Home, only with profiles on, a non-kids profile and Deportes on): a row right after the Top 10 (the platform tiles keep their usual place above, and with live matches only when «Habilitar tarjetas de plataformas» is on; until the panel answers, what it said last time for the line decides — `LiveSportsService.hidesPlatforms`, `mpx:live_avail|<line>` — so the tiles never show and then vanish) with up to 20 matches from `api/sports_live.php?next=1` (`LIVE_ROW_MAX`: live ones with score and minute first, then the next ones of 24 h with their hour, `soon`; an ended one leaves the row) and an «Ir a Deportes» card at the end (asked every 30 s only while Home is open; the panel answers `enabled: false` without a paid TheSportsDB key of the owner's own or the distributor's own — never the owner's for a distributor). `LiveSportsService` + `LiveSportsRowComponent` / `LiveFieldComponent` in `apps/web/src/app/sports/`, hooked into `NfHomeComponent` through the `NF_HOME_LIVE` token (`libs/services/src/lib/nf-home-live.ts`, provided in `app.config.ts`); only matches with an exact channel of the client's list (`matchEvents` with the payload's `match`), card menu = `sportsMenu(…, iptv = true)`, Back returns with the focus on the card; Settings › «Deporte preferido» per line and profile, listing every discipline the panel gives (`api/sports.php` `sports`, plus the fixed `LIVE_SPORT_CHOICES`) (`settings-live-sports-section.component.ts`) «Eventos favoritos» under it (several at once, from the agenda's `li` / `lg` / `lb`, the 21-day fixtures leagues and the panel's international cups `cups` of `api/sports.php` — Champions, Libertadores, CONCACAF, World Cup… even when they do not play that week —, the ones playing today first with their count and badge, only the favorite sport's; without a favorite sport it asks to pick one first — `leagueChoices` in `settings-live-sports.util.ts`; `mpx:live_lg|<line>|<profile>`, `LiveSportsService.leagues` / `setLeagues`, `liveCards(…, leagues)` keeps only those leagues' matches, and choosing a sport drops the other sports' leagues; sport and leagues are also in the panel cloud per line and profile — `api/alerts.php` `prefs` / `set_prefs`, `LiveSportsService.pullPrefs` every 5 min with Home open, at once on another profile and when Settings opens, `savePrefs` after each change; the cloud wins, and when it never saved them (`at = 0`) the computer uploads its own — so what is picked on Roku, Android or the phone shows here and the other way round) and «Habilitar tarjetas de plataformas» (only when the distributor has platforms; `LiveSportsService.platformCards`, `NfHomeLive.platformCards`: the platform tiles come back in their usual place). Events without two teams or of a sport without a score (`isSoloEvent`: fights, boxing, WWE, motorsport, golf…) show the sport, the event name and its poster (`th`), no score. See "En vivo ahora" in `panel-integration.md`
- Match alerts + bell (same as Android): Settings › «Equipos favoritos» under «Deporte preferido» (sport → league or national teams → team from `api/sports_fixtures.php`, `settings-live-sports-section.component.ts` + `settings-live-sports.util.ts`) and, in Deportes, a held click or right click on a card (`match-alert.directive.ts`) toggles the alerts of that match (only a match that has not started; a live one opens nothing unless it is already marked, to remove it — `MatchAlertDirective.canAsk`). `MatchAlertsService` (`libs/services/src/lib/match-alerts/`, started by `provideAppInitializer`) checks every 20 s while the app is open and warns 30 min before, 10 min before and at kick-off (each once, 5-min grace so a closed app never warns late); every alert goes to the header bell (`nf-bell.component.ts`, 24 h, red dot when unread) and a system `Notification` only when the window has no focus; an alert can only be turned on more than 5 min before kick-off (`alertTooLate`, the panel answers 409 `too_late` too) (Windows needs `app.setAppUserModelId` in `main.ts`, skipped in the Store build). Teams/marked matches per line + profile in localStorage and in the panel cloud (`api/alerts.php` through `PanelSyncService.alertsRequest`: every change is sent, `pull()` at start and every 10 min brings what the phone or the TV marked; a change that did not reach the panel is resent whole next time), so the phone app warns in its notification bar too; everything (bell, held click, alerts, cloud) only with a chosen non-kids profile (`MatchAlertsService.on`); no alerts with the app closed
- Sports background (only with profiles: `ProfilesService` sets `<html data-prof>`): `sports.component.scss` paints `apps/web/src/app/sports/sports-bg.webp` (original 4K stadium art without people) under a gradient of `--nf-bg` (distributor or owner colours) that keeps the page readable; the event cards (`--sp-card`) are slightly translucent so the stadium shows through
- Choosing a profile: `ProfileEnterService` / `<app-profile-enter>` (`apps/web/src/app/profiles/profile-enter.component.ts`, in `app.component.html`) moves the avatar to the centre with a spinner and the percentage (`pct`: a third per kind from `contentLoadStateByType`) until `XtreamStore` has the catalog (min 5 s like the TV apps, max 90 s, `PROFILE_MAX_MS`, as Roku), so Home and the kids filter load behind it; then the avatar flies to the header avatar (`.nf-header--prof .nf-avatar`, `leavingTo`) while the background fades (`PROFILE_EXIT_MS`) and the content shows
- Top 10 de la semana: `PanelWeekTopService` / `weekTop10` / `weekTop10Home` (`libs/services/src/lib/panel-sync/panel-week-top.ts`) read the panel's `api/top10.php` (TMDB weekly trending, 12 h per distributor in localStorage) and match it with the catalog by title + year ±1, the rest filled with the best rated (different each ISO week); used by `NfHomeComponent` and `NfBrowseComponent`
- Parental control: adult categories (`ADULT_CATEGORY_RE`, `parental.util.ts` in `@iptvnator/shared/interfaces`) are hidden until unlocked with the device PIN the panel sends in `check_mac` (`pin`, 0000 by default); `ParentalControlService` (`libs/services/src/lib/parental/`) filters `injectNfCatalog` and `getCategoriesBySelectedType`; Settings › «Control parental» (`settings-parental-section.component.ts`, as in Roku) hides/shows adult channels and categories, «Bloquear categorías» (with the PIN, `"vod|series|live:<id>"` keys in `parental_blocked_cats`, `ParentalControlService.toggleBlocked`), «Contenido protegido en esta sesión» (unlock with the PIN until the app closes) and changes the PIN with `login.php` `set_pin`; «Ocultar…» and the blocked categories are kept per line (`|<user@server>` keys, `ParentalControlService.reload()` on each session start) and the stored PIN is removed when a session ends, so another user on the device starts from scratch (the panel keeps the previous line 7 days, see "Sign out" in `panel-integration.md`)
- Review theme: `features.review` (Omitir only) turns the login simple (no DNS button or device code); Auto-Demo or a theme account (`review_login`) opens `/review` with Movies / Series / Settings and the panel's player videos (`ReviewThemeService`, nothing saved or registered); with the theme on, Ingresar never falls back to an IPTV line. Theme off = real login: DNS button, and Auto-Demo only when `features.demo` is true (`showsAutoDemo`, `panel-login/login-demo.util.ts`; with Omitir and no `features` answer there is no button)
- Sports channel by the panel guide: `SportsDataService.matchEvents` asks `api/sports_epg.php` once (`sportsEpgChannels`, ≤600 sports channels, 10-min cache); a guide channel is the best one when none of the broadcast channels is in the client's list. The guide never holds the channels back: `matchEvents` waits for it at most 2.5 s (`EPG_WAIT_MS`), and when it arrives later `SportsComponent.matchChannels` matches again (`guidePending()`), so the broadcast / teams channels show at once and the guide ones join after
- Audio/subtitle languages are never sent to the panel's `tracks.php` from Windows/macOS: MPV / VLC read the tracks themselves
- About (Settings, last section, `id="about"`): `SettingsMpxAboutSectionComponent` (`apps/web/src/app/settings/settings-mpx-about-section.component.ts`) shows the version and «Ver términos», which opens `MpxTermsDialogComponent` with MPX Player's terms and conditions (only a player: no playlists or content; each distributor answers for what it streams and complaints go to that server; `MPX.ABOUT.*` in es/en/pt/fr, the same text as Roku, Android, iOS and the TV apps). The inherited IPTVnator `SettingsAboutSectionComponent` is not rendered
- Any script in titles, synopses, cast and bios: Noto fonts (SIL OFL, `apps/web/src/fonts/intl/`, the same set the panel serves to Android/Roku in its `fonts/` folder) declared with `unicode-range` in `apps/web/src/_intl-fonts.scss` and added after DM Sans / Roboto in the body stack (`$mpx-intl-fonts`): they only load for letters those fonts lack (CJK, Hangul, Arabic, Hebrew, Indic, Thai… and since 1.9.2 also Tibetan, Mongolian, Syriac, Thaana, N'Ko, Tifinagh, Vai, Adlam, Bamum, Cherokee, Canadian syllabics, Yi, Ol Chiki, Javanese, Balinese, Sundanese, Meetei, Tai Viet, Cham, Tai Le, New Tai Lue, Tai Tham, Lepcha, Limbu, Buginese and Batak); the app languages do not change
- Profiles (Netflix style, contract `docs/PERFILES.md` of the panel): everything new only when the owner turns profiles on in the panel and the line has 2+ connections (not a demo); otherwise the app is the usual one. `ProfilesService` (`libs/services/src/lib/profiles/`) asks `api/profiles.php` once per app start (`max` = `user_info.max_connections` remembered by `with-portal.feature.ts` as the fallback); if they were off last time for the line (`pf_on|<line>` = 0) it still waits up to 1.5 s (`PROFILES_RECHECK_MS`), so profiles the owner just turned on show in that same start; a later answer only counts for the next start (never a jump mid-session); otherwise it waits at most 6 s. `profilesGateGuard` (`apps/web/src/app/profiles/profiles.guard.ts`) sends the workspace to `/profiles` until a profile is chosen (each app start asks again; the last one used has the focus). The chosen profile goes as `profile` on every `progress.php` call (`panel-profile.ts`, `PanelProgressClient`; snapshot cache per line + profile) and a 410 `profile_gone` sends the app back to `/profiles`; `ProfilesWatchService` rebuilds the local cache when the profile changes. PIN of 4 digits checked by the panel (`pin_check`, never stored), «¿Olvidaste el PIN?» with the line password (`pin_reset`), add / edit / delete in `profile-edit.component.ts`. Kids profile (chosen only when created, «Perfil infantil» switch): `KidsFilterService` filters the Netflix catalog (`injectNfCatalog`; its categories, platform tiles, rows and genres keep only categories with kids titles, and the billboard has its own cache key `|kids` so the main profile's never shows) with the panel `kidsRules` (v3 with the `kids_titles` list; factory copy `kids-rules.ts` generated from the panel's `includes/kids_rules.php`, helpers `kids-filter.util.ts` in `@iptvnator/shared/interfaces`) plus TMDB verdicts from `api/kids_rate.php` (batches of 400 in the background), live TV only kids categories (gone when none, `with-selection.feature.ts`), no Sports, search, favorites/recent, downloads or old category grids (the guard sends them to `/workspace`), and a detail the filter rejects does not open. Header with profiles on: on Inicio / Películas / Series and their category lists (`prof-here.ts`) the profile avatar on the left («Cambiar perfil», «Administrar perfiles»), the menu centred and the logo on the right (`workspace-nf-header`, `nf-header--prof`). The profiles screen: profiles in a column on the left, title top centre, «Salir» top left (closes the app in Electron), logo top right, version bottom left, as the web player 2.7.4: background = 15 to 20 of the week's TMDB highlights, 10 s each with a fade, full screen with the theme colour fading in from the left (`profiles-highlight.ts`, `profiles-backdrop.component.ts`), only name and rating bottom right; a distributor palette repaints it through the `--pf-*` variables of `buildTenantThemeCss`; with Omitir the owner's palette (`palette` of the `features` answer) repaints only those variables (`applyOwnerProfilesTheme`)
- Demo lines: Auto-Demo, `check_mac` `"demo": true` or `progress.php` `"demo": true` turn on `setSessionDemo()` (`panel-demo.util.ts` in `@iptvnator/shared/interfaces`): the UI shows "DEMO" instead of the user, and no progress or favorites are saved or shown; the account dialog shows only the panel's `demo_expires` (exact time) and `demo_duration` (`setSessionDemoTimes`, `demoEndText`, `demoLengthText`) (`PanelSyncService`, favorites, playback positions); see "Demo lines" in `docs/architecture/panel-integration.md`
- Account info dialog (profile menu, `AccountInfoComponent` in `libs/portal/xtream/feature/src/lib/account-info/`): only what is needed — the counts of live channels, movies and series, the user, the line's start and expiry dates (`created_at` / `exp_date`, no server name), and «Lo último agregado» (the 25 newest movies and series of the loaded line, mixed, with the same parental / kids filter as Home, `account-latest.ts`; a card opens its detail and closes the dialog). No protocol, time zone, server time, ports, formats, connections or dates; a demo line still shows only DEMO and its end
- Distributor (multi-tenant): first launch asks "Número de distribuidor" (Continuar / Omitir) on `/login` (the uninstaller deletes the app data, and the login always shows a "Cambiar distribuidor" link back to that step); with a code every panel call carries `tenant` + `app=windows` (`macos` on a Mac, `linux` on Linux), branding (name, logo, palette via `applyTenantTheme`) comes from `tenant_config`, and `PanelTenantService` (`apps/web/src/app/panel-login/panel-tenant.service.ts`) re-checks it in the background; Omitir keeps the old behaviour byte for byte. `features.platforms === false` hides the platform tiles/rows (Inicio) and the `?platform=` filter (Explorar); the billboard kicker shows the brand initial (distributor name, else "M") instead of the Netflix "N", and keyboard focus uses `--nf-focus` (accent with a palette, white without). A live channel without logo (or whose logo fails) shows the brand logo: the app's with Omitir, the distributor's with a code, the generic `live_tv` icon if the distributor has none (`ChannelListItemComponent.brandLogo`). Shared helpers: `panel-tenant.util.ts` / `panel-tenant-theme.util.ts` in `@iptvnator/shared/interfaces`, `PanelBrandingService` in `libs/services/src/lib/panel-sync/`
- DNS button (login and Settings, `apps/web/src/app/panel-login/secure-dns-picker.component.ts`, a `mat-menu` that never gets cut by the window and works with arrows/Enter/Esc, as in the other apps): «Automático» (default) or a fixed DNS-over-HTTPS provider; no server picker. Automático works in the Electron main process — system resolver first, then DNS-over-HTTPS (Cloudflare, then Google) on DNS-type failures of panel login and main-process line requests, remembered across starts (`smart-dns.service.ts`); the login picks the line's server from `fetch_dns` by probing the credentials one DNS at a time, as `docs/LOGIN-SERVIDORES.md` of the panel says (`line-server.util.ts`: this user's last good DNS first, `login_dns|<user>`; once per host + port; https only when http did not answer; the rest at once after 20 s; a report to the panel when none answers); does not cover external MPV/VLC. Streams that fail are retried once on the other scheme (http ↔ https) in the inline players and embedded MPV; the working scheme is remembered per host until the panel session changes (see "Provider DNS scheme" in `panel-integration.md`)
- Theme: dark only (no theme picker; `SettingsService.changeTheme` always applies `dark-theme`) with the web player palette and `#e50914` accent (`apps/web/src/m3-theme.scss`); a distributor palette repaints the `--nf-*` and app tokens at runtime
- Netflix UI (same design as the web player and TV app): the workspace shell shows a top bar (`workspace-nf-header`: Inicio, Series, Películas, TV en vivo, Deportes, Explorar, the magnifier (and Ctrl+F) → Explorar with the cursor in «Filtrar por título…» (router state `nfFocusFilter`), clock, profile menu with "Idioma de la app") instead of the rail/toolbar; the context sidebar only appears for live TV, settings and sources. Pages: `NfHomeComponent` (billboard, platform tiles, Continuar viendo / Mi lista from the panel, Top 10, platform and genre rows), `NfBrowseComponent` (Películas/Series), `NfExploreComponent` (the web player's `browse.php` in landscape: title + subtitle over the accent gradient, Todo/Películas/Series capsule, no category select (a server folder only arrives through its row's «Ver todo», `?type=&category=`), the sort select (Agregados recientemente / A - Z / Z - A / Mejor valorados, `?sort=recent|az|za|rating`; every «Ver todo» opens Explorar with its row's filter, e.g. Top 10 = `sort=rating`), «Filtrar por título…», total, genre chips, platform chips, divider, poster grid; `?platform=` and `?genre=` combine (the platform by the title's category name, the genre by title as the web player's `wp_filter`: a genre category in `category_id`/`category_ids`, a keyword in the title's `genre` field, the same normalized name in a genre category, or «anime» in the name — `nfGenreItems` in `nf/nf-filters.ts`, so Netflix + Acción is not empty — and, when none of that says it, the title's TMDB genres from the panel's `api/genres.php`: `GenreRateService` in `libs/services/src/lib/panel-sync/genre-rate.service.ts` asks them in the background for the whole type when Explorar opens, batches of 400, kept 30 days per distributor in localStorage `genre_rate`, same title key as the kids filter; the genre chips also count the genres TMDB gave, and «Buscando más títulos en TMDB…» shows while it asks); on `?platform=` pages the name filter is a top-right magnifier, `NfTitleSearchComponent`), `NfLibraryPageComponent` (`continue-watching` / `my-list`: "Ver todo" of the panel rows). Panel lists are newest first by `ts` (`panelNewestFirst`). Global `.nf-*` styles live in `apps/web/src/_netflix.scss`; platform/genre keyword tables in `nf/nf-filters.ts` mirror the web player's `includes/core.php`; horizontal rows never scroll vertically (`overflow-y: hidden` + padding for the hover zoom: the wheel over a row scrolls the page) and the rows without their own arrows (platform tiles, genre chips, Deportes chips / live row / Tablas chips) are wrapped in `HScrollComponent` (`app-hscroll`, `libs/ui/components/src/lib/hscroll/`): left/right arrows on mouse hover (hover + fine pointer, never with touch or pen), only on the side that can still move

**Touch screens and pens (Windows)**:

- `apps/web/src/app/touch/input-modality.ts` (installed in `main.ts`) sets `<html data-input="mouse|touch|pen">` from Pointer Events (last input; no event is replaced or duplicated)
- `apps/web/src/_touch.scss` only adapts interaction: hides the hover-only row arrows and shows «Ver todo» with touch (rows swipe and snap), ~44 px hit areas around small controls without changing their look, wider resize handle (`touch-action: none` only there, never global), `touch-action: manipulation` on links/buttons/cards; search inputs carry `inputmode="search"` + `enterkeyhint="search"` for the Windows touch keyboard. Limits of the native MPV / VLC windows are in `docs/MICROSOFT-STORE.md`

**Internationalization**:

- Uses `@ngx-translate` with 18 language files in `apps/web/src/assets/i18n/`
- MPX Player supports es (default/fallback), en, pt (Brazil, `pt.json`) and fr; the MPX/Netflix UI keys live under `MPX` in those four files (the other 14 fall back to Spanish). `Settings.language` is `auto` (system language, first two letters; anything but es/en/pt/fr → Spanish) or a fixed language, chosen in the top bar profile menu ("Idioma de la app") or Settings › General and applied at once by `AppComponent` (follows `SettingsStore.language()`); helpers in `libs/shared/interfaces/src/lib/app-language.util.ts`. Panel requests carry `lang` (encrypted `login.php` payload, `?lang=` on the other panel APIs); TMDB search/matching stays `es-MX`, details use the app language (their "Similar" recommendations and the actor filmography are fetched separately in `es-MX`, `TmdbApiService`, because they are matched against the Spanish catalog). See "App language" in `docs/architecture/panel-integration.md`

## Development Notes

### Environment Detection and Dual-Mode Architecture

The app determines whether it's running in Electron or as a PWA by checking:

```typescript
window.electron; // truthy in Electron, undefined in browser
```

**Why Dual Mode?**
IPTVnator supports both Electron (desktop app) and PWA (web browser) to provide flexibility:

- **Electron**: Full-featured desktop experience with local database, external player support (MPV/VLC), and native file system access
- **PWA**: Lightweight web version that runs in any browser without installation

**Environment-Specific Behavior**:

- `app.config.ts` - `DataFactory()` selects DataService implementation based on environment
- `app.routes.ts` - Same `/workspace/...` route tree in both environments; guards keep Electron-only routes (e.g. global search) out of the PWA
- Storage layer switches automatically:
    - Electron → SQLite/Drizzle ORM → `~/.iptvnator/databases/iptvnator.db`
    - PWA → IndexedDB → Browser storage
- External player support (MPV/VLC) only available in Electron
- File system operations only available in Electron (uploading playlists from disk)

**Base Href Configuration**:
The app uses different base href values depending on the build target:

- **Development & PWA**: `baseHref="/"` (from `index.html`)
    - Used by: `pnpm run serve:frontend`, `pnpm run build:frontend:pwa`
    - For web servers with proper routing
- **Electron Production**: `baseHref="./"` (overridden in build config)
    - Used by: `pnpm run build:backend`, `pnpm run make:app`
    - Required for `file://` protocol in Electron

Build configurations in `apps/web/project.json`:

- `production`: Electron build with `baseHref="./"`
- `pwa`: Web deployment with `baseHref="/"`
- `development`: Dev mode with `baseHref="/"` from index.html

**Factory Pattern Implementation**:
The factory pattern ensures a single codebase works in both environments without conditional checks scattered throughout the application. All environment-specific logic is encapsulated in the service implementations.

### Testing Strategy

- **Unit tests**: Jest with `jest-preset-angular` and `ng-mocks`
- **E2E tests**: Playwright testing the web app and Electron app
- Backend tests use standard Jest
- Bug fixes should add focused regression coverage unless there is a documented reason not to.
- Use the impact-based validation policy in `Regression Prevention And Test Updates` to choose targeted unit tests, atomized E2E targets, broad suites, or CDP/manual verification.

### Nx Commands

Use `nx` CLI for better performance:

```bash
pnpm nx run <project>:<target>
# Example: pnpm nx run web:build
# Example: pnpm nx run electron-backend:serve
```

To run multiple projects:

```bash
pnpm nx run-many --target=test --all
```

### Electron Build Process

Two independent Windows distributions since 1.5.22 (see `docs/MICROSOFT-STORE.md`):

- **EXE** (`pnpm run make:app`): `electron-builder.json` (NSIS), unchanged.
- **Microsoft Store** (`pnpm run make:store`): `electron-builder.store.json` is applied on top of `electron-builder.json` by `tools/packaging/prepare-store.mjs` (Nx target `electron-backend:prepare-store`; arrays replace instead of the concatenation Electron Builder's `extends` does) and written resolved to `dist/store-config/electron-builder.store.resolved.json`; `electron-backend:make-store` runs the same `nx-electron:make` executor with `makerOptionsPath: apps/electron-backend/src/app/options/maker.store.options.json` and `outputPath: dist/store`. AppX images are generated with Sharp into `apps/electron-backend/store/appx/` from `apps/web/src/assets/icons/icon-1024.png`. The identity comes only from env vars (validated in `tools/packaging/store/store-identity.mjs`, never `com.fourgray.iptvnator`); the package is unsigned (signing env vars are dropped) and `publish: null`. MPV / VLC (`bin/`) are checked before and after the build (`store-players.mjs`); inside the AppX they start with the user folder as working directory (`external-player-cwd.ts`, `process.windowsStore`). Tests: `node --test tools/packaging/store/store-packaging.test.mjs`.
- **No built-in updater**: the inherited IPTVnator updater (GitHub releases, `electron-updater`, `APP_UPDATE_*` IPC, update panels in Settings) was removed in 1.5.22; Microsoft Store updates the Store build and the EXE will get its own updater later.

The Electron backend depends on the web app being built first:

- `electron-backend:build` depends on `web:build`
- Output goes to `dist/apps/electron-backend` (backend) and `dist/apps/web` (frontend)
- Packaging combines both into distributable

### Database Migrations

No formal migration system yet. Schema changes are applied via raw SQL in the `createTables()` function in `libs/shared/database/src/lib/connection.ts` using `CREATE TABLE IF NOT EXISTS`. One-off data migrations run guarded by keys stored in the `appState` table.

### Common Patterns

**IPC Communication**:

1. Define handler in appropriate events file (e.g., `database.events.ts`)
2. Register with `ipcMain.handle()` in the event bootstrap function
3. Expose in preload script via `contextBridge.exposeInMainWorld()`
4. Call from Angular via `window.electron.<methodName>()`

**Adding New Playlist Source**:

1. Add type to `libs/shared/interfaces/src/lib/playlist.interface.ts`
2. Create event handler in `apps/electron-backend/src/app/events/`
3. Add the import flow in `libs/playlist/import/feature/` (add-playlist dialog + per-source import components) and surface it on the dashboard (`libs/workspace/dashboard/`) if needed
4. Update database schema if needed

**State Management**:

- Use NgRx for global application state (M3U playlists, `libs/m3u-state`)
- Use NgRx Signal Store with `signalStoreFeature()` composition for portal/feature state (XtreamStore, StalkerStore)
- Use NgRx signals for reactive data streams

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

## General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first when it is available - it has patterns for querying projects, targets, and dependencies. If it is unavailable, use `pnpm nx show projects`, `pnpm nx graph`, and project `project.json` files directly.
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->
