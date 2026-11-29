# Status

Updated 2026-11-14. The `reorg` branch (unmerged, unpushed) moves the starter to
`starter/`; see Repository reorg. Before it: `main` includes the app foundations, the encapsulation audit,
ARCH-01/02/03, the service layering, the services and state docs, and the components
and handlers rules. `origin` (`andwrobs/app-template`, private) has everything up to
the services and state docs; the handler rules commit isn't pushed, and neither are
the `v0.1.0` tag or other branches. The latest release tag is `v0.1.0`; these changes
are unreleased.

## Repository reorg — 2026-11-14

Branch `reorg`, one commit per phase. The starter moved from `examples/react-router-spa`
to `starter/`; skills, `.codex`, and `.github` returned to their owners; `maintainers/`
and the loose notes moved up; `state-reference` was deleted; root CI and Dependabot
cover `starter/` and `references/app-reference/`. app-reference moved route
capabilities under `lib/` and gained a lockfile. The starter split every route into
`.route.ts` + `.page.tsx` with route-private code under `lib/`, kebab-cased
`lib/app` and `lib/url-state`, renamed `.query.ts` to `.queries.ts`, removed barrels,
and replaced service interfaces with types. Biome now enforces kebab-case file names,
named exports, `type` definitions, and no imports of a route's files from outside it.

Run with Node 23.7.0; npm 10.9.2 in `starter/`, npm 11.19.0 (`npx npm@11.19.0`) in
app-reference, where npm 10 crashes in arborist.

| Check | Result |
| --- | --- |
| `starter/`: `npm ci && npm test` | Biome clean, typecheck clean, 70 tests in 25 files, SPA build |
| CLI tests (`npx vitest run bin/`) | 3 pass |
| `maintainers/` tests from `starter/` | 5 pass |
| Generated app, full / `--no-examples` | 67 tests in 24 files / 27 tests in 13 files; both build |
| "Keep apps clean" grep | Empty |
| app-reference: `npm ci && npm run check` | 65 snippets in sync, 8 tests in 4 files, Framework build |
| Rendered, dev server | `/` and all five examples render their `h1` and title; `/examples/query?scenario=error` shows the boundary; `/no/such` shows not-found; no console errors after Vite's first dependency optimization |
| Relative links in every `AGENTS.md`, `SKILL.md`, `README.md` | 0 broken |

Example services and their schemas then moved from route `lib/` folders to
`src/lib/demo`, so `src/services.ts` imports no route code and the cross-route rule
covers it; app-reference conventions now say services live in a `src/lib` domain
folder. `src/services.ts` in both then switched from module-level instances to
getters (`getXService = once(() => createXService(deps))`), built on first call.
The repository root has its own `lefthook.yml`, which runs the starter's Biome check
on staged starter files; `node maintainers/check-upstream.mjs` ran live against the
new paths.

## Verified state

Run on 2026-09-27 with Node 23.7.0 and npm 10.9.2, not the preferred Node 24 and npm
11.19.0. npm warns that vitest, jsdom, and some transitive packages don't list Node 23
in their engines.

| Check | Result |
| --- | --- |
| Fresh clone of `app-foundations` | `npm ci` and `npm test` pass: Biome, typegen + tsc, 60 tests in 18 files, SPA build (Vite warns about the 681 kB `/examples/components` chunk; the entry chunk is unchanged). A generated full app passes 52 tests; a `--no-examples` app passes 21. |
| `new-route` skill, followed in a generated bare app | Added `/things` with query options, loader, error boundary, nav entry, and 3 tests; `npm test` passed |
| Rendered, dev server | Skip link is the first Tab stop and moves focus to the content; header navigation focuses the new `h1` and sets the title; typing in the table's search keeps focus; unknown URLs show the not-found page; the sidebar layout (swapped in temporarily) marks the current page, collapses to icons, and at 390 px opens a sheet that closes after a choice, with focus on the new heading. Earlier checks of the examples and components still apply. |
| Rendered, `npm run preview` | Direct loads of `/no/such/page` and `/examples/table?status=done&page=2` render with their titles; no console errors |
| `VITE_API_URL=ftp://…` build | Fails with the setting and fix named; a normal build passes |
| Upstream report, live | 52 of 52 registry components and the Router skill source unchanged; 27 packages behind ([report](reports/upstream-2026-09-27.md)) |
| "Keep apps clean" grep; relative-link check over every `.md` | Empty; 0 broken links |

The starter has the Framework SPA shell with titles, route focus, a skip link, and
not-found and error pages; header and sidebar layouts; the aria-nova catalog;
`lib/api`, `lib/env`, `lib/form`, `lib/meta`, `lib/theme`, and `lib/url-state`; five
removable examples; the `new-route` and `react-router` app skills; the CLI; and the
monthly upstream report.

Not verified: reduced motion in a browser (QUALITY-01), screen-reader speech, the
scheduled report's first run (due 2026-10-01), Node 24 or npm 11, a real static host,
and hosted CI (pushed; its runs haven't been checked).

## Encapsulation audit verification — 2026-09-28

Repository-only guidance and audit; application source unchanged. Global Codex
instructions were checked after the interrupted write and remain empty/unchanged.

- `npm test`: exit 0; Biome, route typegen/TypeScript, 60 tests in 18 files, and SPA
  build passed on Node 23.7.0/npm 10.9.2. The build emitted the large components-chunk
  warning and `EMFILE` file-watcher errors but completed and generated index.html.
  Chart dimension warnings also appeared in jsdom tests.
  This does not establish a warning-free build or preferred-runtime verification.
- Keep apps clean: no matches. Relative Markdown links: 65 checked, no missing
  targets. `git diff --check`: passed.
- `quick_validate.py .agents/skills/new-route`: passed using a temporary Python
  environment with PyYAML (system Python lacked it). No rendered check needed for this
  documentation-only change. No new behavior tests were added or failure scenarios
  reproduced; the audit distinguishes source findings from coverage gaps.

## Encapsulation refactors — 2026-09-28

ARCH-01/02/03 on `encapsulation-refactors`, Node 23.7.0/npm 10.9.2.

- Form: `ProjectRequestForm` (connected entry, view, `useProjectRequestForm`) owns the
  scenario, mutation, parse-save-clear, and `resetRequest`. The route only composes.
- Table: `TaskTable` owns Query/URL/Table wiring and every Aria translation (page
  selection merge, column visibility, sort descriptor, status key, search draft).
  The view binds Aria callbacks straight to named actions and renders with the
  standalone `FlexRender`. URL helpers and columns moved into the feature folder.
- Pacer: connected `DebouncedSearch` and `ThrottledAutosave` entries; barrels export
  only them; tests import timing constants from the hooks.
- Autosave contract, reproduced first with a scratch test against the old code:
  Discard was disabled with an edit queued behind a leading save, which then saved;
  with a trailing save running, Discard left the queued edit to save; Save now
  started a second concurrent save (`maxInFlight` 2) and saved the text twice. Fix:
  each request gets a revision; waiting is derived from requested versus started
  (`save.variables`) or discarded; the save skips discarded revisions; Save now is
  enabled only while nothing saves. Added a failing-server checkbox and Try again,
  which returns focus to the note.
- `npm test`: exit 0; Biome (146 files), typegen + tsc, 62 tests in 18 files, build
  (the large components-chunk warning; jsdom chart-size warnings as before).
  New: discard behind leading and trailing saves; failure, continued failure, retry.
  Pacer file passed 3 consecutive runs. Keep apps clean: no matches.
  `git diff --check`: passed.
- Relative links: 65 checked, 1 missing: the dated audit links the old
  `table/table-url-state.ts`, now `table/components/TaskTable/`. Left as a record.
- Rendered, dev server, 1440×900: form failure keeps answers, Reset clears them,
  pending disables Submit and Reset, success trims and clears; table deep link,
  typing keeps focus and replaces history, empty-state recovery, keyboard selection
  kept across Next and Back, Columns menu hides Priority and returns focus; autosave
  with real timers shows "Saving… Newer edits are waiting.", Discard leaves 2 saves
  and "Unsaved changes." after 3 s, failure alert, retry saves; debounced search
  unchanged. 390×844: no page overflow on the three routes; failure state renders.
  No console or server errors.
- Not verified: at 390×844 (touch emulation) pointer clicks didn't toggle either the
  new checkbox or the form's existing one; keyboard did. Automation or a real
  `lib/ui` touch issue, so it belongs to QUALITY-01. From Pacer's source, not
  reproduced: a save longer than the 1 s interval stops the throttler waiting and
  can start a second save. The search's Try again may drop focus the same way the
  autosave's did (not checked).

## Service layering — 2026-09-29

Adopted the owner's layering: components → feature hooks, stores, query options →
services → clients, with `createXService` factories and one composition root. Folder
rules stay as they were. Node 23.7.0/npm 10.9.2.

- `lib/api`: `createApiClient({ baseUrl })` returns an `ApiClient`; `api()` and the
  `env` import are gone, so the root decides each client's base URL.
- `src/services.ts` builds every service; example services sit beside their routes.
  Query, table, and search read fixtures through a `/demo` client; the form and
  autosave fake servers are `createDemo…Service` implementations. The form's fake
  server no longer keeps an ID counter (IDs are random). Schemas and types moved to
  `projects.ts`, `tasks.ts`, and `task-search.ts`.
- Biome: service files can't import React, router, TanStack, Zustand, UI, routes,
  query or route modules, or `~/services`; outside `src/services.ts` and tests,
  nothing imports a `*.service` module. Biome replaces a rule's options per override,
  so each override carries its full list. Each rule was shown to fire on a scratch
  violation, then removed.
- CLI: `--no-examples` strips the example lines from `src/services.ts`, leaving
  `export {};` and the root's comment; a new assertion checks that.
- Docs: `Layers` section in code organization, store rules (selectors, no
  store-to-store writes or subscriptions, `getState()` only in actions or handlers,
  context-scoped only for independent instances), store reset on identity change,
  service tests with typed fakes, and the new-route data step. 3,656 → 4,380 words in
  app-inherited docs.
- `npm test`: exit 0; Biome (155 files), typegen + tsc, 64 tests in 19 files (2 new
  service tests), build (the large components-chunk warning as before). The example
  routes share a 68 kB `services` chunk, mostly Zod they already loaded.
- Generated apps: full, 56 tests pass; `--no-examples`, 21 pass. In the bare app,
  followed new-route to add `/things` with a service, a real `VITE_API_URL` client in
  the root, and tests: 23 pass, and the route requests `/api/things`.
- Keep apps clean: no matches. Links: 62 checked; only the dated audit's old
  `table-url-state.ts` link is missing, as before. `git diff --check`: passed.
  `quick_validate.py` not run (no PyYAML); only the new-route description changed.
- Rendered, dev server, 1440×900: query projects, table deep link
  (`?status=done&page=2`, 11–12 of 12), pacer search (16 results for "sample"),
  autosave ("All changes saved"), and form submit ("Saved REQ-A58988") all work;
  no console errors. Not checked at 390×844; layout didn't change.

## Services and state docs — 2026-09-29

The owner asked for parity with their service and state architecture doc and skill.
`docs/services-and-state.md` now covers every section of both: a layer diagram and
a request sequence diagram (Mermaid, both rendered with Mermaid 11 before commit),
services, the composition root, a state ownership table extended to Router, Form,
Table, and Pacer, stores, cross-store coordination, per-layer testing, exceptions,
and the review checklist, with the skill's six templates as examples. The layer
rules moved out of code organization, and docs that restated them now link there.

Kept where the template differs: views reach services through feature hooks, query
files export `queryOptions` rather than hooks so loaders share them, only stores with
user data need `initialState` and `reset`, and tests swap services with `vi.spyOn`
rather than module mocks. `lib/theme` is a listed exception, with a comment.

- `npm test`: exit 0; 64 tests in 19 files. Keep apps clean: no matches. Links: 70
  checked, only the dated audit's known one missing. A `--no-examples` app gets the
  doc without its Examples section. App-inherited docs: 4,380 → 5,730 words.

## Components and handlers — 2026-09-29

Synced with the owner's doc at rev 11: components never import services, handlers
come from hooks and are bound by reference with no parameters, and action hooks join
the state layer, the composition root, and the testing table. Their ESLint rule
became a Biome override on non-test `.tsx` (route and `lib`), shown to fire on a
scratch file in each. No inline handlers anywhere in app components: the owner
rejected an allowance for local state and event adapters, because an inline handler
is uncovered code in the component while a hook's handler is covered with
`renderHook`. Biome's nursery `noJsxPropsBind` enforces it on non-test `.tsx` outside
`lib/ui`; it also rejects functions declared in a component body.

- Code: the query route's inline `refetch` became `useProjects().refresh` (binding
  `refetch` directly would pass the `PressEvent` as its options); the autosave's Try
  again moved its focus call into the hook, which owns the note's ref. All 24 inline
  handlers moved to hooks: `lib/form/handlers.ts` (select change, form submit),
  `useDarkTheme` in `lib/theme`, `useCloseMobileSidebar` and `useReloadPage` in
  `lib/app`, the search's key and composition handlers, and the catalog's
  `useOverlayDemos`, `usePendingDemo`, and `usePlaceDemo`. The calendar and slider
  bind state setters. Each new hook has a `renderHook` test. `renderEmptyState` render
  props are memoized with `useCallback`.
- `lib/ui` keeps 9 inline functions: vendored registry code, refreshed by diff.
- `npm test`: exit 0; 75 tests in 26 files. Keep apps clean: no matches. Links: 71,
  only the dated audit's known one missing. Both Mermaid diagrams render.
- Rendered, dev server: Refresh projects sends one request and settles; with the
  failing server, Try again returns focus to Notes and the note saves after the
  failure is switched off. Catalog: pending button, place select, toast, command
  palette (closes and returns focus), calendar pick, and theme toggle all work;
  search Enter writes the URL. No console errors.

## Documentation visuals — 2026-11-18

On `docs/state-visual-guide`, added 17 Mermaid diagrams to the app-reference docs:
a visual glossary for store, slice, command, transition/step, and port; sequences
for command execution, unmount, subscription cleanup, routing, cache refresh, and
viewer-scoped hydration; and maps of ownership, slice wiring, capabilities,
Framework SPA boundaries, and persistence. The overview and glossary link the new
reading path. Existing rules and every source-code listing are unchanged. Only
Markdown files changed; no application source, dependencies, or starter docs changed.

Validation used the existing dependencies with Node 23.7.0 and npm 10.9.2:

| Check | Result |
| --- | --- |
| Mermaid syntax | All 17 final diagrams parse |
| Browser rendering | All 17 rendered in neutral/light and dark themes; saved renders inspected. Final label shortening in Commands and horizontal layout within the glossary's slice boxes were syntax-checked only: the final browser rerender was declined during the interrupted session. |
| Relative doc links | 117 checked; no missing files or anchors |
| Source snippets | 65 in sync; every existing code fence outside diagrams unchanged |
| app-reference `npm run check` | Snippet check, Data Mode typecheck, 9 tests in 5 files, Framework typecheck passed. Sandbox blocked the build's preview port; `npm run build --workspace app-reference-framework` then passed outside the sandbox. |
| starter `npm test` | Biome, typecheck, 71 tests in 26 files passed. Sandbox blocked the build's preview port; `npm run build` then passed outside the sandbox. Existing chart-dimension and large-chunk warnings remain; sandbox build also reported an `EMFILE` watcher error. |
| Maintainer tests | 5 passed |
| Keep apps clean | No matches |
| `git diff --check` | Passed |

Architecture decisions left for the owner: the starter still documents global
stores by default, while app-reference describes subject-scoped stores and slices.
The existing observer-count rule for choosing a command slice is also unchanged.
These visuals document the reference's current model rather than reconciling those
policies. Next optional check: rerender the final layout tweaks when browser
execution is authorized; the temporary checker was at
`/private/tmp/template-docs-visual-check/render.mjs`.

## Completed

| Work | Result | Evidence |
| --- | --- | --- |
| Documentation visuals | Visual glossary and 17 diagrams for the reference architecture, execution, and lifetime; architecture and source preserved | Documentation visuals section above |
| Components and handlers | Handler rules, lint for component service imports and inline handlers, every app handler moved into a tested hook | Section above |
| Services and state docs | Parity with the owner's architecture doc and skill in `docs/services-and-state.md` | Section above |
| Service layering | Layered services with one composition root, Biome rules, docs, and new-route steps; examples migrated | Section above |
| ARCH-01, ARCH-02, ARCH-03 | `ProjectRequestForm`, `TaskTable`, and connected Pacer entries own their workflows; routes compose. Autosave discard drops edits queued behind a running save, Save now can't overlap a save, and failed saves recover. | 21 form/table/URL tests unchanged, 10 Pacer tests (2 new), refactor section above |
| Encapsulation audit and guidance | [Audit](reports/encapsulation-2026-09-28.md), repository ownership rules, and new-route skill updated. Application refactors remain ARCH-01/02/03. | Verification above |
| Intake audit fixes | Every audit finding resolved except the MAINT-02 row (Zustand mock, Lefthook) | Source inspection and `npm test`, 2026-09-26 |
| DEMO-01 Form | `/examples/form`: text, email, select, textarea, and checkbox fields; Zod schema; errors after blur or submit; a Query mutation owns submission; duplicate-submit guard; recoverable failure; reset. `lib/form` provides `useAppForm` with Aria-wired fields, `Form`, and `SubmitButton`. | 4 route tests, checks above |
| DEMO-02 Table v9 | `/examples/table`: `useTable` with registered features, row IDs, sort, search, status filter, paging, and page size in the URL; selection with indeterminate state across pages; column visibility; empty and past-the-end states; loader skipped for search-only changes. | 7 route tests, 2 URL tests, checks above |
| UI-01 Aria catalog | All 52 installable aria-nova components with hashes, dependencies, licenses, and local changes in the [inventory](ui-inventory.md). `drawer` (Base UI) left out for `sheet`. `/examples/components` shows every family with keyboard, focus return, disabled, validation, dark theme, and long content; `lib/theme` adds the theme toggle and head script; `index.css` adds reduced motion. | 4 route tests, checks above |
| DEMO-03 Pacer | `/examples/pacer`: a debounced URL search (Query results, stale answers never win, IME, clearing, Enter to flush, Cancel, unmount and Back cancel) and a throttled autosave through a Query mutation (Save now, Discard, flush on unmount). Components use the view-plus-hook pattern. | 8 controlled-time tests, checks above |
| DIST-01 and DIST-02 | [Decision 0002](decisions/0002-distribution.md): own repository, private, MIT, SemVer tags. `bin/create-react-spa.mjs` copies an allowlist, renames package and lockfile, records provenance, and supports `--no-examples`, `--no-install`, and `--offline`. create-react-router's `--template` was ruled out (copies starter files, adds the upstream skill). | 3 CLI tests, fresh-clone checks above |
| APP-01, APP-02, APP-03 | Titles from `lib/meta` on every route and in `index.html`; a catch-all not-found route and a styled root error boundary; `RouteFocus` and a skip link in the layouts | 9 tests, checks above |
| APP-04 Sidebar shell | `SidebarLayout` swaps in for `AppLayout` in `root.tsx`; both read `lib/app/nav.ts`; `SidebarInset` renders a `div` | 3 tests, checks above |
| APP-05, API-02 | `lib/env` schema checked by `vite.config.ts`, `.env.example` for apps; `lib/api` with `ApiError` kinds, used by the examples | 6 tests, checks above |
| AGENT-01 `new-route` skill | App skill for adding a page; `AGENTS.md` points to it and the CLI copies it | Followed in a generated app |
| MAINT-01 Upstream report | `maintainers/check-upstream.mjs` and the "Starter upstream report" scheduled task (1st of the month, 09:00, new worktree and branch, never pushes) | 5 tests, one live report |
| Starter/app split | Starter tracking moved to `maintainers/` and the `template-*` skills. Apps get `AGENTS.md`, `README.md`, and three docs. `docs/README.md` removed. Markdown cut from 8,227 to 5,848 words (app-inherited docs: 3,728 to 2,444) with hedges removed. | Checks above |

## Store lifetime decision — 2026-11-29

Shared project UI state lives in a route store keyed by project ID. Theme and
work whose progress must survive navigation have app lifetime. The starter's
instructions, route skill and state guide now agree with the reference on that
choice. The [alignment audit](reports/alignment-audit-2026-11-29.md) records
the remaining decisions for a broader downstream review.

Starter lint, types and 71 tests passed. The reference typechecks, 9 Data Mode
tests, 3 Framework tests and 65 synchronized snippets passed. Both prerender
builds completed with preview-port access. Both generator variants delivered
the revised guide and route skill. The Keep apps clean check returned no
matches. A temporary provider integration test confirmed that rerender retained
A’s selection, switching to B created fresh state, and resolving A’s write
invalidated only A’s query key and preserved B’s selection and request state.

## Architecture handoff export — 2026-11-29

[START-HERE.md](../START-HERE.md) is the entry point for an audit in another
checkout. The maintainer exporter builds the ignored transfer ZIP on demand.
Its freshness check compares the packaged paths, contents, modes and base
revision with the current checkout. The maintainer suite covers local edits,
new and removed source files, repeatable exports and a failed snippet check.

## Active

None.

## Next

1. Prepare `v0.2.0` when requested (see maintenance.md, Releases). The scheduled
   upstream report can now use the script on `main`.
2. DIST-03 once the owner says go.
3. QUALITY-01, now including the not-found URL, route focus, the sidebar layout, and
   checkbox pointer input at phone width.
4. MAINT-02, starting from the upstream report: Vitest 5 (fixes the advisory),
   TypeScript 7, jsdom 30, and the rest.
5. DEMO-04, then MAINT-03 and API-01.

Install Node 24 locally (`nvm install 24`) so checks run on the preferred runtime.

## Architecture alignment verification

The reference and starter now agree on keyed project stores, late writes, JSX
callback attributes, TSX service imports, and validation at external boundaries.
The [enforcement guide](../references/app-reference/docs/state/enforcement-and-review.md)
distinguishes executable checks from review. Service contracts are explicit.
Pages and hooks can infer return types, and comments describe non-obvious contracts.

Local checks used Node 23.7. The project-switch, details focus return, sign-in
submission, malformed responses, preference migration and safe return path are
covered in the 19 Data Mode tests. Three Framework handler tests passed and 67
source listings matched. The starter and reference production builds passed.
Full and bare generated apps passed their checks through unit tests. Their final
prerender steps were blocked by local port restrictions. The verification workflow
now runs both generated variants with Node 24. Hosted CI and browser journeys
were not run for this change. Archive retry is demonstrated at store level.
