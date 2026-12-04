# Glaze Development Standard & End-to-End Architecture

## 1. Purpose & Authority

This document is the **binding engineering standard** for all development in `d:\Glaze`. Every feature, refactor, bugfix, and architectural change must follow the rules, boundaries, and verification gates defined here.

This standard reflects the **actual implemented system** in `d:\Glaze` and supersedes outdated stack assumptions in `PLAN.txt` (such as Rust/`axum`, React Three Fiber, `GradientDeck UI`, `screenshot-to-code`, `vork`, and `browser-use`).

**Locked Product Direction (Option 1 — AI Product Shoot & Label Mockup Studio):** Drop a 2D logo/label or 3D model onto built-in UV-mapped blanks or custom `.glb`/`.obj` assets, extract Brand-DNA colors offline, stage with Vibe Chips or AI Scene Director, and export 4K/transparent/marketplace-ready PNGs.

---

## 2. Locked Tech Stack & Hard Constraints

### Monorepo & Runtime
- **Runtime:** Node.js `>=24.0.0` (ESM, npm workspaces)
- **Language:** TypeScript `5.7.3` across all workspaces (`@glaze/shared`, `@glaze/server`, `@glaze/web`)
- **Tooling:** `tsx` `4.19.3` (server dev/worker), `scripts/dev.mjs` (parallel dev), `scripts/check-line-budget.mjs` (line budget enforcement)

### Workspace Packages
- **Shared (`@glaze/shared` — `packages/shared`):**
  - `zod` `3.24.2` for scene/API schemas and runtime validation
  - Deterministic clamping/normalization, spherical camera math, bounding-box normalization, and studio presets
- **Backend (`@glaze/server` — `apps/server`):**
  - `fastify` `5.2.1` with `@fastify/cors`, `@fastify/multipart`, `@fastify/static`, `@fastify/websocket`
  - Built-in `node:sqlite` (`DatabaseSync` in WAL mode with `foreign_keys = ON`, `busy_timeout = 5000`)
  - `chokidar` `4.0.3` for local watch-folder ingestion
  - Built-in `node:crypto` for AES-256-GCM secret encryption and SHA-256 asset deduplication
- **Frontend (`@glaze/web` — `apps/web`):**
  - `react` `19.0.0` + `react-dom` `19.0.0`
  - Vite + `@tailwindcss/vite` (`tailwindcss` `4.0.9`)
  - Vanilla `three` `0.173.0` (WebGL viewport, PBR materials, `.glb`/`.obj`/`.zip` loading, offscreen/tiled PNG capture)
  - `lucide-react`, `fflate` (ZIP decompression), `@oddbird/popover-polyfill`
- **AI & Headless Rendering:**
  - OpenAI-compatible HTTP client targeting local **FreeLLMAPI** (`http://127.0.0.1:31415/v1`, configurable to **OmniRoute** or compatible endpoints) with a deterministic offline heuristic fallback
  - Standalone headless **Microsoft Edge** worker (`apps/server/src/worker/headlessRender.ts`, `--headless=new --use-angle=d3d11`)
- **Testing:**
  - `vitest` `3.0.7` across all 3 workspaces
  - `@testing-library/react`, `@testing-library/jest-dom`, and `jsdom` for `@glaze/web`

### Hard Product & Environment Constraints
- **Local-First & Zero-Subscription:** All core workflows must run locally and offline without mandatory cloud accounts.
- **Intel UHD Graphics Safe:** Real-time WebGL rendering must remain smooth on integrated Intel UHD GPUs (bounded texture/geometry budgets, no Vulkan driver blockers).
- **No Video / Timeline Features:** Strictly out of scope.

---

## 3. End-to-End Architecture & Workspace Map

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ BROWSER: apps/web (@glaze/web)                                               │
│  ├─ components/ (TopBar, ViewportStage, InspectorSidebar, Drawers/Dialogs)   │
│  ├─ state/      (useStudioStore, history, useEngineLifecycle, useServerSync) │
│  ├─ api/        (apiClient.ts HTTP, wsClient.ts WebSocket)                   │
│  └─ engine/     (StudioEngine, Three.js WebGL, capturePipeline, pixelCritique)│
└───────────────────────────────┬─────────────────────────┬────────────────────┘
                                │ REST (/api/*)           │ WebSocket (/ws/jobs)
┌───────────────────────────────▼─────────────────────────▼────────────────────┐
│ SERVER: apps/server (@glaze/server)                                          │
│  ├─ middleware/ (errors.ts, rateLimit.ts, security.ts)                       │
│  ├─ routes/     (health, scenes, assets, stage, jobs, renders, settings,     │
│  │               maintenance)                                                │
│  ├─ ws/         (WsHub — broadcasts job:updated, watch:new_asset,            │
│  │               render:created, server:pong)                                │
│  ├─ services/   (StorageService, WatchService, fileSecurity, zipInspector,   │
│  │               ssrfGuard, secretVault, ai/AiDirector, ai/critiqueEngine,   │
│  │               ai/fallbackStager, ai/llmClient)                            │
│  └─ db/         (GlazeStore, migrations.ts, *Repo.ts → node:sqlite)          │
└───────────┬───────────────────┬─────────────────────────┬────────────────────┘
            │                   │                         │
            │                   ▼                         ▼
            │      ┌─────────────────────────┐  ┌──────────────────────────────┐
            │      │ LOCAL STORAGE (data/)   │  │ EXTERNAL / LOCAL WORKERS     │
            │      │ • glaze.db (+ WAL/SHM)  │  │ • FreeLLMAPI / OmniRoute     │
            │      │ • uploads/              │  │   (http://127.0.0.1:31415/v1)│
            │      │ • renders/              │  │ • Headless Edge Worker       │
            │      │ • watch/                │  │   (worker:headless)          │
            │      └─────────────────────────┘  └──────────────────────────────┘
            │
┌───────────▼──────────────────────────────────────────────────────────────────┐
│ SHARED CONTRACT: packages/shared (@glaze/shared)                             │
│  └─ sceneSchema.ts, apiSchema.ts, clamp.ts, math.ts, presets.ts              │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Strict Layer Boundaries
1. **`packages/shared/src`**: Pure TypeScript types, Zod schemas (`sceneSchema.ts`, `apiSchema.ts`), deterministic math (`math.ts`), clamping (`clamp.ts`), and presets (`presets.ts`). **Zero** DOM, Three.js, React, or Node `fs`/`sqlite` dependencies.
2. **`apps/server/src`**:
   - `db/`: SQLite connection, schema migrations (`migrations.ts`), and repository classes (`assetRepo.ts`, `jobRepo.ts`, `renderRepo.ts`, `sceneRepo.ts`, `settingsRepo.ts`).
   - `middleware/`: Error normalization, tiered rate limiting, security headers, and optional LAN auth guard.
   - `routes/`: Fastify route handlers validating input/output against `@glaze/shared` schemas.
   - `services/`: Business logic, security guards (`fileSecurity.ts`, `zipInspector.ts`, `ssrfGuard.ts`, `secretVault.ts`), atomic storage (`storageService.ts`), folder watcher (`watchService.ts`), and AI pipeline (`services/ai/*`).
   - `ws/hub.ts` & `worker/headlessRender.ts`: Real-time event hub and headless Edge worker launcher.
3. **`apps/web/src`**:
   - `engine/`: All Three.js scene management, asset loading, lighting, pedestals, gizmos, capture, and pixel critique — strictly isolated from React JSX.
   - `state/`: Studio store, undo/redo history, engine lifecycle, server sync, hotkeys, and toasts.
   - `api/`: Typed HTTP and WebSocket clients.
   - `components/` & `styles/`: Presentational UI and CSS (`tokens.css`, `layout.css`, `overlays.css`).

---

## 4. End-to-End Runtime Workflows

### A. Asset Ingestion & Watch Folder
1. User drops/uploads a `.glb`, `.obj`, or `.zip` file in the UI, or drops a file into `data/watch` (`WatchService`).
2. `fileSecurity.ts` + `zipInspector.ts` validate extensions, size limits, and magic bytes/archive safety.
3. `sha256Hex` deduplicates identical assets; `StorageService.writeAtomicWithRollback` writes to `data/uploads` and inserts into SQLite `assets`.
4. Watch-folder additions enqueue a `watch_render` job and broadcast `watch:new_asset` via `WsHub`.
5. On the client, `assetLoader.ts` loads the geometry and `computeNormalizationTransform` (`math.ts`) centers, scales, and frames the model cleanly.

### B. AI Staging & Fallback Chain
1. User submits a prompt (with optional brand palette) from `PromptCard.tsx` → `POST /api/stage`.
2. `AiDirector.stageScene` calls `LlmClient.chatCompletion` with `response_format: { type: 'json_object' }`.
3. Response passes through `stripMarkdownFences` and `JSON.parse`; on parse failure, a 1-shot JSON repair completion is attempted.
4. Parsed JSON is sanitized through `clampAndNormalizeSceneConfig` (`clamp.ts`) so all camera, lighting, pedestal, and material values remain within safe bounds.
5. If the LLM endpoint is offline, blocked, or fails, `deterministicFallbackStage` (`fallbackStager.ts`) produces a valid studio `SceneConfig` so the UI never breaks.

### C. 4-Variation Batch & WebSocket Sync
1. User triggers **Generate 4 Variations** in `ExportActionBar.tsx` → `POST /api/jobs/variations`.
2. `AiDirector.generateVariationConfigs` fans out 4 concurrent variation blueprints (using live LLM when online, or deterministic heuristics when offline).
3. Jobs are persisted in SQLite `jobs` and streamed over `/ws/jobs` (`job:updated`, `render:created`).
4. Client `renderQueue.ts` / `renderJobRunner.ts` executes queued renders in WebGL and persists outputs via `POST /api/renders`.

### D. 4K PNG Export & Self-Critique Loop
1. `capturePipeline.ts` renders 4K (`3840×2160`) or 2K (`2560×1440`) PNGs with either Studio Backdrop or Transparent + Shadow Catcher mode.
2. `analyzeRenderedPixels` (`pixelCritique.ts`) computes `clippedEdges`, `fillRatio`, `medianLuminance`, and `highlightClipRatio`.
3. `POST /api/critique` runs `critiqueEngine.ts` (deterministic framing/exposure rules + optional vision LLM inspection) and returns a `suggestedPatch` that the user can apply in one click.

---

## 5. Absolute Development Standards (Mandatory Rules)

1. **220-Line File Budget (Hard Limit):** Every non-test `.ts`, `.tsx`, and `.css` file under `packages/shared/src`, `apps/server/src`, and `apps/web/src` MUST stay at or below **220 lines** (enforced by `npm run lint:budget` / `scripts/check-line-budget.mjs`). Split cohesive helpers/components proactively before approaching 220 lines.
2. **Single Source of Truth & Schema Versioning:** All shared data contracts and Zod schemas live in `@glaze/shared`. Any breaking change to `SceneConfig` must increment `version` and provide a deterministic upgrader so existing persisted scenes remain valid.
3. **Zero Placeholders & Complete Code:** Never commit `TODO`, stubbed handlers, or truncated functions. Every edit must be production-ready and complete.
4. **Explicit Resource Lifecycle:** Every Three.js geometry, material, texture, and WebGLRenderer, plus every DOM/window listener, WebSocket client, `chokidar` watcher, and timer, must have explicit cleanup/disposal on unmount or shutdown.
5. **Defensive Security by Default:**
   - Validate all external/API payloads with Zod.
   - Preserve SSRF protection (`ssrfGuard.ts`), AES-256-GCM API key encryption (`secretVault.ts`), magic-byte/ZIP upload validation (`fileSecurity.ts`, `zipInspector.ts`), log redaction, loopback-only CORS defaults, and rate limiting.
6. **Offline-First AI & Intel UHD Safety:**
   - AI outputs must only mutate constrained JSON fields (never raw JS or arbitrary unvalidated 3D coordinates).
   - Every AI feature must have a deterministic offline fallback.
   - Keep geometry/texture footprints bounded so Intel UHD WebGL rendering stays responsive.
7. **Accessibility & UX Baseline:** Preserve `LiveAnnouncer`, roving toolbar tabindex, IME-safe Enter submit, keyboard hotkeys, and Undo/Redo history on all new UI controls.

---

## 6. Current Development & Verification Workflow

### Root Scripts (`package.json`)
- `npm run dev` — Starts `@glaze/server` (`tsx watch`) and `@glaze/web` (`vite`) concurrently via `scripts/dev.mjs`.
- `npm run build` — Builds `@glaze/shared`, `@glaze/web`, and `@glaze/server` in dependency order.
- `npm run start` — Runs compiled server (`node apps/server/dist/index.js`).
- `npm run typecheck` — Runs `tsc --noEmit` across all 3 workspaces.
- `npm test` — Runs `vitest run` across all 3 workspaces.
- `npm run lint:budget` — Runs `scripts/check-line-budget.mjs` (220-line check).
- `npm run worker:headless -w @glaze/server` — Launches the headless Microsoft Edge render worker.

### Mandatory Definition of Done
Before any code change is considered complete, all four checks must pass:
1. `npm run typecheck`
2. `npm test`
3. `npm run lint:budget`
4. `npm run build`

---

## 7. Standard Evolution Protocol

- Update this document whenever a locked stack choice, workspace boundary, schema version, or verification gate changes.
- Before expanding `SceneConfig` or adding major capabilities, align on the core product/service direction first, then update `@glaze/shared` contracts and this standard together.
