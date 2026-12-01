# Design Specification

## Release landing page

- `/` uses the supplied twilight design reference with a light-green, dark-green and emerald UI. `docs/prepare_landing_art.py` extracts the campus scene as a small WebP and recolors the link lights. The typography, menus and buttons are implemented in HTML and stay usable on narrow screens.
- **View Dashboard** opens the existing incident workspace at `/dashboard`. The landing-page styles are scoped to `/`; the incident workspace and API behavior are unchanged by the artwork update.
- Dashboard links lead to the incident, topology and research-model sections. The landing omits metric cards, labels the online indicator as simulated in its dropdown, and does not claim institutional endorsement.

Status: draft | Owner: [name] | Related requirements: [REQ IDs]

## Experience principles

- Make the primary action obvious and the result understandable.
- Use consistent components; prioritize clarity over decorative complexity.
- Show honest progress and failure states; never show fabricated success.

## Screen inventory

| Screen / route | User goal | Primary action | Related flow |
| --- | --- | --- | --- |
| [screen/route] | [goal] | [action] | FLOW-001 |

Attach wireframes or reference local assets: [paths/links].

## Visual system

| Token | Value | Usage |
| --- | --- | --- |
| Primary color | [value] | [buttons/links] |
| Background / surface | [values] | [layout] |
| Text / muted / error | [values] | [content/states] |
| Font family and scale | [values] | [headings/body] |
| Spacing / radius | [values] | [components] |

Verify contrast; do not rely on color alone to communicate status.

## Components and interaction states

| Component | Default | Loading | Empty | Error | Disabled / success |
| --- | --- | --- | --- | --- | --- |
| [form/results panel] | [behavior] | [behavior] | [behavior] | [recovery] | [behavior] |

- Forms: visible labels, field-specific validation, preserved input after recoverable errors.
- Async operations: prevent accidental duplicate submission; indicate long waits and provide recovery.
- Destructive actions: explain consequences and use confirmation or undo where appropriate.
- Copy: actionable errors, clear units/timezones, and no implementation details or secrets.

## Responsive and accessible behavior

- Target viewport sizes: [sizes]; document layout changes and overflow behavior.
- Keyboard-only navigation: [tab order, activation, escape behavior].
- Focus: visible indicators, logical movement, and focus restoration after dialogs.
- Screen readers: semantic elements, labels, and announcements for async state changes.
- Motion: respect reduced-motion preferences.
- Touch targets and text scaling: [requirements].

## Design acceptance

- [ ] Core flow works on the smallest supported viewport.
- [ ] Loading, empty, validation, permission-denied, and unavailable states exist where applicable.
- [ ] Keyboard and screen-reader spot checks completed.
- [ ] UI behavior maps to `ACCEPTANCE.md`.
