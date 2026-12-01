# AI Implementation Instructions

These instructions apply when explicitly adopted for the project. Merge with existing repository instructions rather than overwriting user work. See `README.md` for placement/discovery guidance.

## Before coding

1. Inspect the repository, existing instructions, current changes, and documented commands.
2. Read `PRD.md`, `TASKS.md`, `ACCEPTANCE.md`, and documents relevant to the task.
3. Identify requirement, flow, acceptance, and task IDs for the work.
4. Ask about blocking ambiguities; label non-blocking assumptions and resolve document conflicts.
5. Propose the smallest scoped change and its verification plan.

## During implementation

- Follow existing structure, naming, and conventions.
- Avoid unrelated refactors, unjustified dependencies, and speculative features.
- Implement validation and applicable loading, empty, error, authorization, and recovery states.
- Keep secrets server-side; never commit real credentials or private user data.
- Add appropriate tests, including failure/boundary cases; preserve meaningful assertions.
- Do not disable checks, weaken tests, or hide exceptions just to obtain green output.
- Update affected API/schema/design documentation in the same change.
- Do not overwrite unfamiliar work, perform destructive data operations, deploy, or incur paid usage without appropriate authorization.
- Do not invent working commands, integrations, metrics, citations, or test outcomes.

## Before marking a task verified

- Run the applicable commands from `TECH_STACK.md` and targeted tests.
- If commands are missing, establish and document real commands rather than claiming validation.
- Record actual results, environment, and evidence in `TASKS.md` / `TEST_STRATEGY.md`.
- A blocked or unavailable check remains explicitly unverified.
- Check requirement/acceptance traceability and document known limitations.

## Completion report

Summarize:

1. Outcome and affected files.
2. Requirement/acceptance IDs addressed.
3. Checks actually run and results.
4. Checks not run, blockers, and remaining risks.
5. Next smallest useful task.
