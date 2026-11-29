# Audit an existing app against this template

Open the target application as the working project. Give the auditing agent read
access to this directory or an extracted architecture handoff. The target's
instructions and product requirements govern its changes.

1. Read the [conventions](references/app-reference/docs/conventions.md) and the
   [starter instructions](starter/AGENTS.md). Identify the target's routing mode,
   state owners and rendering model before deciding which conventions apply.
2. Use the [reference guides](references/app-reference/docs/README.md) to find
   the source and tests for a pattern. For example, trace a project switch through
   the [store provider](references/app-reference/src/routes/project/project.provider.tsx)
   and [late-reply behavior](references/app-reference/docs/state/commands.md#leaving-the-screen-during-a-request).
3. Use the [verification record](maintainers/status.md#architecture-alignment-verification)
   for the current baseline. The [original audit](maintainers/reports/alignment-audit-2026-11-29.md)
   records the findings that prompted the changes. Its example tasks are historical.
4. For a JSX callback sweep, run the target's configured `noJsxPropsBind` check
   across first-party production TSX. Inspect event handlers, provider factories
   and render props, including callbacks declared inside a component. Record
   exclusions for tests, vendor code and library render functions passed as children.
   Group confirmed sites by owner and require a test for the behavior each callback binds.

## Prompt for the target project

> Audit this application against the architecture reference. Trace each applicable
> rule through target code and tests. Credit equivalent behavior. For every
> confirmed gap, draft a task with target files and lines, the controlling rule,
> observed behavior, proposed change, dependencies and a testable acceptance
> criterion. For store lifetime, include a subject switch during an in-flight
> write. List unresolved product decisions separately. Deliver the audit and
> task list before editing the application.

## Export a snapshot

When the other environment can read this checkout, give it the path to this file.
For an isolated environment, run this from the template repository root just
before transferring the ZIP:

```sh
python3 maintainers/export-handoff.py
```

The command checks synchronized reference listings and replaces
`references/react-architecture-handoff.zip` with a verified snapshot.
It reads current working-tree contents of tracked files, including local edits.
It also picks up new, non-ignored Markdown guides and application source files
under `maintainers/reports`, `starter/docs`, `references/app-reference/docs`,
and the starter and reference application source trees. The handoff guide,
exporter and its test are included as well.
Stage other new inputs, such as a lockfile in a new package, to include them.
The ZIP is gitignored. Its `SOURCE-REVISION.txt` identifies the base commit.

To check the existing ZIP against the current checkout without writing it:

```sh
python3 maintainers/export-handoff.py --check
```

A missing, stale or damaged archive returns a nonzero exit status. Regenerate it
and transfer the new copy when the target needs the updated guidance.
