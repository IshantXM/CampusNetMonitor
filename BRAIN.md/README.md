# Project Brain

A reusable planning and delivery kit for AI-assisted projects and hackathons.

> These are templates, not completed specifications or proof of quality. Replace every `[placeholder]`, remove irrelevant sections, and verify the implementation before marking anything complete. Documentation alone does not make a build robust or guarantee a hackathon win.

## Start here

1. Copy this folder into your project as `docs/brain/` (or keep the folder name).
2. Answer the discovery questions below before generating application code.
3. Complete `PRD.md`, `USER_FLOW.md`, and `ACCEPTANCE.md` first.
4. Complete the design and technical documents; choose the smallest architecture that meets the requirements.
5. Break delivery into verifiable tasks in `TASKS.md`.
6. Build one end-to-end user journey, test it, then expand.
7. Keep these documents synchronized with code and record actual validation results.

## Discovery questions

- What problem are we solving, for whom, and how do they solve it today?
- What is the single most important user outcome?
- What are the hackathon deadline, judging criteria, and allowed technologies/data?
- What team, skills, budget, and deployment constraints do we have?
- What must work live, and what can be explicitly labeled a prototype?
- Do we need authentication, a database, uploads, payments, or AI? Why?
- What sensitive data or abuse risks exist?
- What measurable result would make this project successful?

## Document map

| File | Purpose |
| --- | --- |
| `PRD.md` | Problem, audience, requirements, scope, and success metrics |
| `DESIGN.md` | Screens, components, visual rules, accessibility, and UI states |
| `TECH_STACK.md` | Technology choices, versions, tradeoffs, and executable commands |
| `TASKS.md` | Ordered implementation tasks, dependencies, and evidence |
| `ARCHITECTURE.md` | System boundaries, data movement, deployment, and decisions |
| `DATABASE_SCHEMA.md` | Data model, constraints, access rules, and migrations |
| `API_DOCUMENTATION.md` | Request/response contracts, errors, and authorization |
| `USER_FLOW.md` | Main journeys, alternate paths, and recovery behavior |
| `ACCEPTANCE.md` | Observable pass/fail criteria and release gates |
| `TEST_STRATEGY.md` | Risk-based tests, CI, fixtures, and validation records |
| `SECURITY.md` | Threats, privacy, secrets, and security verification |
| `DEMO.md` | Judging alignment, live demo, fallback, and pitch |
| `AGENTS.md` | Instructions for AI implementation agents |
| `.env.example` | Placeholder configuration; never real credentials |

Use consistent IDs across documents: `REQ-001`, `FLOW-001`, `AC-001`, `TASK-001`, `TEST-001`, `RISK-001`, and `ADR-001`.

## Working agreement

- Requirements live in `PRD.md`; pass/fail behavior lives in `ACCEPTANCE.md`.
- API contracts live in `API_DOCUMENTATION.md`; persistence rules live in `DATABASE_SCHEMA.md`.
- Commands and chosen versions live in `TECH_STACK.md`.
- If documents conflict, record the conflict and resolve it with the owner; do not silently pick a convenient interpretation.
- Every must-have requirement needs an acceptance criterion, an implementation task, and verification evidence.
- Status values: `draft`, `approved`, `in-progress`, `blocked`, `verified`, `deferred`.
- A task is not verified merely because code was generated or a test was written.

## AI kickoff prompt

Copy the following into your coding assistant, adjusting the document path:

```text
Read docs/brain/README.md and docs/brain/AGENTS.md, then the documents
relevant to the task. Inspect the existing repository before proposing changes.
If discovery is incomplete, ask the highest-impact questions first and distinguish
confirmed facts from assumptions. Do not invent product requirements.
Propose the smallest testable vertical slice mapped to requirement and acceptance
IDs. Implement within the approved scope, test success and failure paths, and
run the documented checks. Update affected contracts and TASKS.md.
Report changed files, checks actually run, results, blockers, and remaining risks.
Never claim a test passed without observing its result or expose real secrets.
```

`AGENTS.md` discovery varies by assistant. This nested file may not automatically govern application code outside this folder. Explicitly reference it in your prompt, or merge its instructions into the repository's existing root instructions without overwriting them.

## Project setup and use

This kit contains no application or executable tests yet. When creating the actual project, replace this section or add a root project README covering:

- Project name, short description, screenshots, and demo URL.
- Prerequisites and exact install commands.
- How to copy `.env.example` to the application's expected environment-file location and obtain credentials.
- Database setup/migrations, local development, and seeded test accounts.
- Exact lint, typecheck, test, build, and smoke-test commands.
- Deployment instructions, known limitations, and troubleshooting.
- License, attribution, and required hackathon disclosures.

## Final handoff

- [ ] Must-have acceptance criteria verified with evidence.
- [ ] Clean setup and production build checked.
- [ ] Deployment smoke test passed against the deployed URL.
- [ ] Secrets and sensitive data excluded from tracked files and demo assets.
- [ ] Known limitations documented honestly.
- [ ] Demo rehearsed and submission requirements confirmed.
