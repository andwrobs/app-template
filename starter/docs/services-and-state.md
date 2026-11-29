# Services and state

## Overview

Dependencies point one way: components, then the state layer (feature hooks, stores,
and query options), then services, then clients. Nothing imports a layer above it.

```mermaid
flowchart TD
    components["Components<br/>route modules · connected components · views"]
    state["State<br/>query options · stores<br/>feature · action hooks"]
    services["Services<br/>createXService factories"]
    clients["Clients<br/>lib/api · settings"]
    root[["src/services.ts<br/>composition root"]]

    components --> state
    state --> services
    services --> clients
    root -. builds each on first call .-> services
```

Components never import services. They reach them only through query options, feature
and action hooks, or store actions, so every handler a component binds is defined and
tested outside it. Route loaders use query options, and route actions delegate to the
owning domain module.

One request, from loader to screen:

```mermaid
sequenceDiagram
    participant L as clientLoader
    participant Q as QueryClient
    participant S as tasksService
    participant A as ApiClient
    participant V as TaskTable
    L->>Q: fetchQuery(tasksQuery)
    Q->>S: list({ signal })
    S->>A: request("tasks", schema, { signal })
    A-->>S: parsed tasks, or ApiError
    S-->>Q: tasks, cached under the query key
    V->>Q: useQuery(tasksQuery)
    Q-->>V: cached tasks, no second request
```

## Services

A service is a stateless factory that receives its dependencies when it's created and
returns an object typed by an explicit `XService` type. It holds I/O and domain decisions,
never UI or client state.

```ts
// src/lib/tasks/tasks.service.ts
import type { ApiClient } from "~/lib/api/api";
import { type Task, taskSchema, tasksSchema } from "./tasks";

export type TasksService = {
	list(options?: { signal?: AbortSignal }): Promise<Task[]>;
	complete(id: string): Promise<Task>;
};

type Deps = { api: ApiClient };

export function createTasksService({ api }: Deps): TasksService {
	function taskPath(id: string) {
		return `tasks/${encodeURIComponent(id)}`;
	}

	async function list({ signal }: { signal?: AbortSignal } = {}) {
		return api.request("tasks", tasksSchema, { signal });
	}

	async function complete(id: string) {
		return api.request(`${taskPath(id)}/complete`, taskSchema, {
			method: "POST",
		});
	}

	return { list, complete };
}
```

- **Factories, not classes.** Without `this`, methods pass safely as callbacks
  (`mutationFn: getTasksService().complete`).
- **An explicit type for every service.** It's the contract, and the compiler flags
  drift. Name the file `<thing>.service.ts`, the type `XService`, and the factory
  `createXService`. A stand-in for the same type gets its own factory,
  such as `createDemoXService`.
- **One `Deps` object, destructured in the signature,** so every requirement shows at
  a glance.
- **`Deps` lists types, never factories or getters:**
  `type Deps = { api: ApiClient; ledger: LedgerService }`.
- **Services import no React, router, TanStack, Zustand, UI, routes, or service
  getters.** Anything they need arrives through `Deps`. The architecture checks enforce this.
- **Stateless, not pure.** I/O and side effects are fine; state kept between calls
  isn't.
- **Fixed file anatomy:** the `XService` type, `Deps`, and the factory, nothing else.
- **Helpers live inside the factory,** above the public functions, and
  `return { ... }` at the bottom lists the public API.
- **Extract only standalone logic.** Schemas, types, and pure transformations that are
  shared or large go in the domain module beside the service (`tasks.ts`), never loose
  in the service file.
- **No default exports** and no static-only classes.

## Composition root

`src/services.ts` exports one getter per service. A getter builds its service on the
first call and returns the same one afterwards, so nothing is built when the module
loads. Services get their dependencies at creation; everything else calls the getters.

```ts
// src/services.ts
import { createApiClient } from "~/lib/api/api";
import { env } from "~/lib/env/env";
import { createLedgerService } from "~/lib/ledger/ledger.service";
import { createBillingService } from "~/lib/billing/billing.service";
import { once } from "~/lib/once/once";

const getApi = once(() => createApiClient({ baseUrl: env.VITE_API_URL }));

export const getLedgerService = once(() =>
	createLedgerService({ api: getApi() }),
);
export const getBillingService = once(() =>
	createBillingService({ api: getApi(), ledger: getLedgerService() }),
);
```

- **One composition root.** Outside tests, it's the only module that imports a
  factory. The architecture checks enforce this.
- **Factories stay with their domain** in a `src/lib` folder, beside its schema;
  only the getters live here.
- **Every export is `once(() => createXService(deps))`.** No service or client is
  built at module level.
- **A service that depends on another** calls its getter inside its own and passes
  the result through `Deps`.
- **Never call a factory in a component or hook.** It would create a new instance on
  every render.
- **Consumers call getters:** `import { getTasksService } from "~/services"`. Query
  options, feature and action hooks, and app-lifetime stores call them where the service is used,
  never at module level, and never construct services; components never import them.
- **Swap implementations here.** A fake server, fixture data, or a demo mode changes
  this file, not its consumers.

## State ownership

Every kind of state has one owner, and data never lives in two.

| Kind of state | Owner | Examples |
| --- | --- | --- |
| Remote data (fetched, cached, invalidated) | TanStack Query, calling services | Tasks, a project's details, reference data |
| State that survives reload, Back, and shared links | React Router (the URL) | Filters, sort, page, a wizard's step, the open record |
| Form values, validation, and submission | TanStack Form | A request form's fields and errors |
| Table behavior | TanStack Table | Row selection, column visibility |
| Timing | TanStack Pacer | A debounced search, a throttled autosave |
| Shared client state for one subject on screen | Route-scoped Zustand store | Project selection shared by a toolbar and an archive dialog |
| Client state that must survive leaving the screen | App-lifetime owner in a named `src/lib` capability | Theme, upload progress shown across routes |
| One component's state | `useState` / `useReducer` | An open popover, hover, focus |

- **Query functions call services:** `queryFn: ({ signal }) => getTasksService().list({
  signal })`. Services know nothing about Query.
- **Each domain's query options and keys live in its `<thing>.queries.ts`.** Loaders
  and components share the options. Add a key factory once there's more than one
  query or a mutation invalidates them.
- **Mutations call services and invalidate keys.** Stores aren't updated with server
  results.
- **Never copy query data into a store,** loader data, or an effect. Derive from it in
  hooks or components.
- **Promote to Zustand only when state is shared** and no library above owns it.
  State one component uses stays local.

```ts
// tasks.queries.ts
import { queryOptions } from "@tanstack/react-query";
import { getTasksService } from "~/services";

export const taskKeys = {
	all: ["tasks"] as const,
	list: () => [...taskKeys.all, "list"] as const,
};

export const tasksQuery = queryOptions({
	queryKey: taskKeys.list(),
	queryFn: ({ signal }) => getTasksService().list({ signal }),
});
```

```ts
// lib/use-task-actions.ts: the feature hook owns the mutation
export function useTaskActions() {
	const queryClient = useQueryClient();
	const complete = useMutation({
		mutationFn: getTasksService().complete,
		onSettled: () => queryClient.invalidateQueries({ queryKey: taskKeys.all }),
	});
	return { completeTask: complete.mutate, isCompleting: complete.isPending };
}
```

## Stores

Choose the lifetime after checking the [state ownership table](#state-ownership).

- **One subject on screen.** When several features share a project's selection
  or archive dialog, create a vanilla store in a route-owned factory. Key the
  provider by project ID and initialize the store lazily once per mount. A
  rerender of A keeps its selection. Navigating to B mounts a new store with
  initial state and cleans up A's subscriptions. Revisiting A after unmount
  starts a fresh selection. Keep the shell above that keyed provider.
- **An issued write.** Unmounting the provider does not cancel a request already
  sent. Bind the originating store and project ID when starting the operation.
  If A's reply arrives while B is open, settle A's operation and refresh the
  affected query keys for A. B keeps its own selection, dialog and pending state.
- **Across screens.** Keep a device theme in its app-wide capability, including
  the existing first-paint theme script. If the user needs to track or cancel an
  upload after navigating away, give the upload an app-lifetime owner in
  `src/lib`. Persistence across reload is a separate requirement.

Subscribe with selectors. Supply a route store with the operations it needs for
its subject when creating it. A fresh store per test lets a test exercise its
actions with plain functions.

## Cross-store coordination

The following guidance applies to distinct app-lifetime stores. A hook can read
each store and coordinate their public actions. Capabilities within one project
share its route store and can receive each other's actions at composition time.

| Situation | Approach | Allowed |
| --- | --- | --- |
| A component needs data from two stores | A hook reads both with selectors | Yes |
| An action needs another store's current value once | `useOtherStore.getState().value` inside the action | Yes |
| One user action updates several stores | A coordinating hook calls each store's action | Yes |
| An action in store A calls store B's setter | — | No: hidden coupling, import cycles |
| Store A subscribes to store B | — | No: the hardest coupling to trace |

- **`getState()` reads are one-time and non-reactive.** Use them inside actions and
  event handlers, never while rendering; use a selector there.
- **Name coordinating hooks after the user's intent** (for example, `useStartRequest`).

## Components and handlers

Components never import services, and they bind every handler by reference. Handlers
come from hooks that close over their arguments.

```tsx
// lib/use-task-actions.ts
export function useTaskActions(taskId: string) {
	const exportCsv = useCallback(() => getTasksService().exportCsv(taskId), [taskId]);
	return { exportCsv };
}

// lib/task-toolbar.tsx
const { exportCsv } = useTaskActions(taskId);
return <Button onPress={exportCsv}>Download CSV</Button>;
```

- **No service imports in components.** the architecture checks enforce this for every application `.tsx` file
  except tests.
- **Async actions with UI state use `useMutation`,** which provides pending and error
  state.
- **Fire-and-forget actions go through an action hook** (`useTaskActions`) that
  returns bound handlers.
- **Handlers are bound by reference:** `onPress={exportCsv}`, never an inline arrow
  or a function declared in the component. Biome's `noJsxPropsBind` enforces this.
  A state setter from `useState` can be bound directly; it has no body.
- **Event handlers passed by reference declare no parameters.** Aria's `onPress`
  passes a `PressEvent` first, as `onClick` passes the DOM event. A zero-parameter
  handler ignores it; a loosely typed parameter such as `options?: { format?: string }`
  silently receives the event and still compiles. Query's `refetch` is one, so bind a
  `refresh` from a hook instead. Aria value callbacks (`onChange`,
  `onSelectionChange`) pass a value, which the named action takes. A handler that
  needs the event (a form's submit, a key check) declares it with the prop's exact
  event type, as `lib/form/handlers.ts` does.
- **Arguments are closed over in the hook,** never passed from the component.
- **Why:** an inline handler is a function in the component that coverage counts as
  missed until a test fires its event. A handler in a hook is covered with
  `renderHook`, and route tests cover the wiring through the UI.
- **Render props aren't handlers.** Aria calls one such as `renderEmptyState` while
  rendering, so the lint rule needs it memoized with `useCallback`, and a test
  covers it by rendering that state.

```jsonc
// biome.json: two of the overrides
{
	"includes": ["src/**/*.tsx", "!**/*.test.tsx"],
	"linter": { "rules": { "style": { "noRestrictedImports": {
		"level": "error",
		"options": { "paths": {
			"~/services": "Components never import services. Reach them through query options, a feature or action hook, or a store action."
		} }
	} } } }
},
{
	"includes": ["src/**/*.tsx", "!src/lib/ui/**", "!**/*.test.tsx"],
	"linter": { "rules": { "nursery": { "noJsxPropsBind": "error" } } }
}
```

Biome replaces a rule's options per override instead of merging them, so the real
import overrides also repeat the file's other import rules. `noJsxPropsBind` is a
nursery rule in Biome 2.4; check its name and behavior when upgrading Biome. It skips
`lib/ui`, the vendored registry code, which is refreshed by diffing against upstream.

## Testing

Test each layer through its public surface, with fakes wherever the architecture
allows them.

| Layer | How to test | What to fake |
| --- | --- | --- |
| Services | Call the factory with fake `Deps`; assert on the returned object | `ApiClient`, settings, and other services, typed as their types |
| Query options | Through the route with `renderRoute` and a cleared `QueryClient` | `fetch`, or the service with `vi.spyOn(getXService(), ...)` |
| Route stores | Create a fresh instance per subject. Start a write on A, switch to B, settle A, and assert B’s state and the refreshed project key | Subject-bound operations |
| App-lifetime stores | Isolate app state between tests and assert changes through public actions | Services and browser adapters |
| Action hooks | `renderHook`, call the returned handler, assert on the service call | The service with `vi.spyOn` |
| Feature and coordinating hooks | Through the component that uses them, or `renderHook` | Services with `vi.spyOn`; reset stores |
| Routes and components | Rendered behavior with `renderRoute`; handler logic is covered in its hook | `fetch`, or services with `vi.spyOn` |

- **Test service helpers through the service's type,** not by exporting them.
- **Type fakes with the contract's type** (`const api: ApiClient = { ... }`), so contract drift
  fails to compile.

```ts
// tasks.service.test.ts
it("lists tasks, passing the caller's signal to the client", async () => {
	const api: ApiClient = { request: vi.fn().mockResolvedValue(tasks) };
	const signal = new AbortController().signal;

	await expect(createTasksService({ api }).list({ signal })).resolves.toEqual(tasks);
	expect(api.request).toHaveBeenCalledWith("tasks", expect.anything(), { signal });
});
```

```ts
// useTaskActions.test.ts
it("exports the task it was given", () => {
	const exportCsv = vi.spyOn(getTasksService(), "exportCsv").mockResolvedValue();
	const { result } = renderHook(() => useTaskActions("T-1"));

	result.current.exportCsv();

	expect(exportCsv).toHaveBeenCalledWith("T-1");
});
```

## Exceptions

Deviate only in these cases, with a short comment at the definition saying why.

| Exception | When it's justified | Default it replaces |
| --- | --- | --- |
| Class instead of factory | Something requires a class: `instanceof` (`ApiError`), a `dispose()` lifecycle, many instances on a hot path | Factory function |
| Service created outside the composition root | Test files only | `src/services.ts` |
| Browser effect in a store action | It only presents or persists the store's own state, as `lib/theme` sets the document class and localStorage | I/O in a service |

Anything else follows the defaults. Add a recurring exception to this table instead of
deciding it case by case.

## Review

Check, in order: dependency direction, service imports in components, handlers that
are inline or declared in a component, by-reference handlers with loose parameters, remote data
in stores, decisions in store actions, store-to-store writes or subscriptions,
factories used outside the composition root, and missing `XService` types or `Deps`
that hold factories or getters. Report each violation with its rule and a concrete fix.

## Examples

- Services on a fixture client, in `src/lib/demo`: `projects.service.ts` (with its
  test), `tasks.service.ts`, and `task-search.service.ts`.
- Stand-in implementations: `src/lib/demo/project-request.service.ts` and
  `note.service.ts`.
- Query options: `query/projects.queries.ts`, `table/tasks.queries.ts`.
- A mutation calling a service:
  `form/lib/project-request-form/use-project-request-form.ts`.
- Handlers from hooks, bound by reference: `table/lib/task-table/use-task-table.ts`,
  `query/lib/use-projects.ts` (`refresh` rather than `refetch`),
  `pacer/lib/throttled-autosave/use-throttled-autosave.ts`, and the catalog's
  `components/lib/use-overlay-demos.ts`, each with `renderHook` tests where the
  route tests don't fire every handler.
- Tests that swap a fake server with `vi.spyOn`: `form/form.route.test.tsx` and
  `pacer/pacer.route.test.tsx`.
