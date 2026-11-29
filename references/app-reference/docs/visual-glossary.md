# Visual glossary

The main state concepts in pictures, using the project page from this reference.
Start here for what the pieces **are**; follow the links for how they run. The
[glossary](glossary.md) keeps the short definitions of every term.

Boxes inside a larger box belong to it. Arrows are labeled with their relationship;
these concept diagrams do not show time passing. The
[command sequences](state/commands.md#one-confirmation-from-click-to-reply) do.

## Store: state and the actions that change it

A store holds values that its consumers can read, plus named actions they can
call. A selector chooses the part of state a consumer observes.

```mermaid
flowchart TB
    subgraph store["Store"]
        actions["Actions: what you can ask it to do"]
        state["State: what it remembers now"]
        actions -->|"update"| state
    end
    consumer["Component or feature hook"]
    consumer -->|"calls"| actions
    state -->|"selected values"| consumer
```

For example, the project store remembers selected task IDs and exposes an action
to clear them. The task records themselves belong to the Query cache. A route
store belongs to one subject on screen; an app-lifetime store outlives navigation.

Read more: [state ownership](state/README.md#who-owns-what),
[route-store lifetime](state/route-stores.md#lifetime-keyed-by-the-subject).

## Slice: one capability's part of that store

A slice owns one state key and its matching actions key. These are three parts of
**one project store**, not three independent stores.

```mermaid
flowchart TB
    subgraph projectStore["One project store"]
        subgraph selectionSlice["Selection slice"]
            direction LR
            selectionState["selection: selected IDs"]
            selectionActions["actions.selection"]
            selectionActions -->|"updates only"| selectionState
        end
        subgraph detailsSlice["Details slice"]
            direction LR
            detailsState["details: panel state"]
            detailsActions["actions.details"]
            detailsActions -->|"updates only"| detailsState
        end
        subgraph archiveSlice["Archive slice"]
            direction LR
            archiveState["archive: dialog and request state"]
            archiveActions["actions.archive"]
            archiveActions -->|"updates only"| archiveState
        end
    end
```

The boxes group ownership. In the actual store object, state keys sit beside one
shared `actions` object. Each slice receives `get` and `set` scoped to its own
state key. Coordination with another slice goes through a callback wired by the
store. For example, `actions.selection.clear()` changes `selection.ids`.

Read more: [slices](state/route-stores.md#slices),
[wiring between slices](state/route-stores.md#how-the-slices-connect).

## Command: a write the user asks the server to carry out

Archive is a command. Selecting tasks or opening a panel is a local action; neither
requires the server to change anything.

```mermaid
flowchart TB
    command["Command: archive these tasks"]
    intent["Intent: task IDs and an idempotency key"]
    progress["Request state: idle, sending, failed, uncertain"]
    effect["Async work: send the write to the server"]
    command -->|"describes the write with"| intent
    command -->|"tracks progress with"| progress
    command -->|"is carried out by"| effect
```

A command is the write, not a particular container. This reference uses a Query
mutation when one hook observes the write, a command slice when several screen
capabilities coordinate around it, and an app-lifetime owner when it must remain
tracked after leaving the screen. A slice need not run a command: selection is a
slice that only changes local state.

Read more: [commands and their owners](state/commands.md).

## Transition and step: a decision expressed as data

A pure transition calculates what should happen. For a command, its result is a
**step** containing the next state and, optionally, the request to send.

```mermaid
flowchart TB
    inputs["Current state and intent"]
    transition["Pure transition: confirmArchive"]
    subgraph step["Step: plain data"]
        nextState["next: state to apply"]
        request["send: optional request to execute"]
    end
    inputs -->|"arguments"| transition
    transition -->|"returns"| nextState
    transition -->|"may also return"| request
```

`next.request` remembers the request so the UI can show its progress. `send` tells
the action runner to execute that request now. Returning the step does no I/O;
the slice applies `next` and calls the port for `send`. No React effect watches
the state to start that request. A disallowed confirmation returns no step.

Read more: [confirmation sequence](state/commands.md#one-confirmation-from-click-to-reply).

## Port: a function supplied from outside

A port gives the slice one outside ability under a name that describes its need.
The provider supplies the implementation; the slice calls the function.

```mermaid
flowchart TB
    provider["Project provider"]
    slice["Archive slice"]
    port["Port: sendArchive(intent)"]
    service["Task service"]
    cache["Query client"]
    provider -.->|"supplies implementation"| port
    slice -->|"calls"| port
    port -->|"sends write through"| service
    port -->|"refreshes affected data through"| cache
```

The slice receives `sendArchive`, not the service or Query client. Other ports
provide current values, subscriptions, or an ID generator. A callback such as
`archived(ids)` connects Archive to selection without either slice importing the
other.

Read more: [ports](state/route-stores.md#ports).

## Follow the pieces in motion

- [One confirmation, from click to reply](state/commands.md#one-confirmation-from-click-to-reply)
- [Leaving the screen during a request](state/commands.md#leaving-the-screen-during-a-request)
- [Starting and stopping a subscription](state/environment-and-focus.md#subscription-lifetime)
- [Writing and refreshing server data](server-data.md#who-refreshes-the-cache)
- [Navigation, app lifetime, and persistence](state/app-state-and-persistence.md#navigation-and-reload)
