# Skill Tree Builder: Design

This document records how the Skill Tree Builder is designed and why. It is written before any application code, so that the code can be checked against it and so a reader can follow the reasoning behind each choice.

## 1. Overview

The Skill Tree Builder is a web app for creating and navigating a personal skill tree:

- **Skills** are nodes on a canvas, with a name, an optional description and an optional cost.
- **Prerequisites** are directed edges. `A → B` means A must be unlocked before B.
- **Progress:** a skill can be unlocked once all its prerequisites are unlocked.

Goals, in priority order:

1. A clear component architecture and predictable state management.
2. Correct behavior: the tree can never contain a cycle or an impossible state.
3. Accessibility (WCAG 2.2 AA) and mobile support, built in from the start.
4. Interactions that feel responsive and rewarding ("game feel").
5. A plain base design that a later design phase can skin without rewriting components.

Out of scope for v1: accounts, a backend, syncing across devices, more than one tree.

## 2. Tech stack

| Concern         | Choice                                               | Notes                                            |
| --------------- | ---------------------------------------------------- | ------------------------------------------------ |
| Framework       | React + TypeScript                                   | Built with Vite                                  |
| State           | `useReducer` + Context                               | No external state library, as the brief requires |
| Graph rendering | React Flow (`@xyflow/react` v12)                     | Renders the view; does not own the data          |
| Layout          | dagre                                                | Used by "Auto-arrange"                           |
| Tests           | Vitest + React Testing Library (jsdom)               |                                                  |
| Code quality    | ESLint, Prettier, Husky, lint-staged, commitlint     |                                                  |
| CI              | GitHub Actions                                       | Lint, type-check, tests and build on every PR    |
| Styling         | CSS Modules + CSS custom properties + cascade layers | See §9                                           |
| Sound           | Web Audio API                                        | Generated in code; no audio files in v1          |

## 3. Domain model

```ts
type SkillId = string; // crypto.randomUUID()

interface Skill {
  id: SkillId;
  name: string;
  description?: string;
  cost?: number;
  position: { x: number; y: number };
  unlocked: boolean; // the only stored progress flag
}

interface Prerequisite {
  id: string;
  source: SkillId; // must be unlocked first
  target: SkillId;
}

interface TreeState {
  version: 1; // schema version, for migrations
  skills: Record<SkillId, Skill>;
  prerequisites: Prerequisite[];
}
```

### 3.1 Status is calculated, never stored

```ts
type SkillStatus = 'locked' | 'available' | 'unlocked';
```

| Status      | Rule                                                                              | Base look                           |
| ----------- | --------------------------------------------------------------------------------- | ----------------------------------- |
| `locked`    | At least one prerequisite is not unlocked                                         | Gray, dashed border, lock icon      |
| `available` | Every prerequisite is unlocked (or there are none), and the skill is not unlocked | Neutral, solid border, gentle pulse |
| `unlocked`  | `skill.unlocked === true`                                                         | Green, check icon                   |

Calculating status from `unlocked` plus the edges means status can never disagree with the tree's structure.

### 3.2 The core rule

> **An unlocked skill always has all of its prerequisites unlocked.**

Every reducer action that could break this rule ends by calling one `enforceInvariants()` step, which re-locks whatever needs it (§4.3). Tests cover this rule for every action.

## 4. Behavior rules

All rules live in pure functions in `src/domain/graph.ts` and are called by the reducer. None of them depend on React or React Flow.

### 4.1 Cycle prevention

A new edge `A → B` creates a cycle exactly when `A` can already be reached from `B`. One depth-first search from `B` along outgoing edges answers that in O(V + E).

The following are rejected:

- edges that would create a cycle
- self-loops (`A → A`)
- duplicate edges

The check runs in three places:

1. **While dragging:** React Flow's `isValidConnection`, so an invalid target looks invalid before the pointer is released.
2. **On connect:** the action layer, which rejects the edge and gives feedback (§7).
3. **In the reducer:** as a safety net, so no code path can store a cycle.

The rejection message names the loop, for example: "Can't connect: Hooks already depends on State." The edge that would have closed the loop is shown briefly.

### 4.2 Unlocking

A skill can be unlocked only when its status is `available`. Trying to unlock a `locked` skill changes nothing. Instead, its missing prerequisites are highlighted and listed (§7).

### 4.3 Re-locking (cascade)

Re-locking a skill also re-locks **every skill that depends on it**, directly or indirectly. Two things trigger it:

1. **The user re-locks an unlocked skill.**
   - If no other skill is affected, it happens straight away.
   - If others are affected, a dialog confirms first and lists them by name, e.g. "This will also re-lock 2 skills: CSS, Flexbox."
2. **The tree changes under an unlocked skill.** If a new prerequisite that isn't unlocked is added to an unlocked skill, that skill and everything after it are re-locked. A toast explains why, e.g. "CSS and 1 dependent skill re-locked: Box Model is now required." The connection is not refused: this is a builder, so new requirements should take effect.

Both cases use one pure function, `relockCascade(state, skillId)`. It returns the new state and the affected skills in breadth-first order, which the re-lock animation uses (§7).

If a skill-point budget based on `cost` is added later, re-locking refunds the points.

### 4.4 Deleting

Deleting a skill removes every edge connected to it. Skills that depended on it lose that prerequisite, which can only make them easier to unlock, so the core rule still holds. A dialog confirms the delete, and hovering or focusing Delete first shows what will be removed (§5.2).

## 5. Interaction design

### 5.1 Node interactions

| Input                                 | Locked                            | Available                                  | Unlocked                         |
| ------------------------------------- | --------------------------------- | ------------------------------------------ | -------------------------------- |
| Hover / focus                         | Highlight missing prerequisites   | Preview the skills it would make available | Preview the cascade re-lock      |
| Click / Enter / Space                 | Shake, list missing prerequisites | Unlock                                     | Re-lock (confirm if it cascades) |
| Touch: first tap                      | Select + same as hover            | Select + preview                           | Select + preview                 |
| Touch: tap again on the selected node | —                                 | Unlock                                     | Re-lock (confirm if it cascades) |

Touch screens have no hover, so on touch the first tap selects and previews, and the second tap acts. Selecting a node also opens it in the details panel.

React Flow tells drags apart from clicks, so moving a node never toggles it. React Flow's default delete key is replaced with the app's own delete action, so deleting always goes through the preview, the confirmation and the reducer.

### 5.2 Consequence previews

Before an action that changes or removes things, the tree shows what it will affect.

| Trigger                                             | Edge style                                                   | Node style             |
| --------------------------------------------------- | ------------------------------------------------------------ | ---------------------- |
| Hover/focus an unlocked node                        | Edges to everything after it: `previewRelock` color, dashed  | Warning outline + icon |
| Dragging a new prerequisite onto an unlocked target | Same as above, for the target and everything after it        | Same                   |
| Hover/focus Delete                                  | Edges to be removed: `previewRemove` color, dashed           | Danger outline         |
| Hover/focus an available node                       | Edges to skills that would become available: highlight color | Soft highlight         |

Rules:

- Previews appear after a short delay (~120ms) so moving the mouse across the canvas doesn't flash them.
- Previews are never color alone: affected edges are dashed and affected nodes get an icon.
- Screen readers hear the same information through the node's description, e.g. "Re-locking will also re-lock CSS, Flexbox."

### 5.3 Ways to do things without dragging

WCAG 2.2 criterion 2.5.7 requires a way to do anything done by dragging without dragging.

| Drag action                      | Alternative                                                      |
| -------------------------------- | ---------------------------------------------------------------- |
| Drag an edge between two handles | A prerequisites multi-select in the skill form and details panel |
| Drag a node to move it           | "Auto-arrange" (dagre layout); arrow keys move the selected node |

The multi-select also solves mobile, where connection handles are small.

## 6. Search and filter

Search text is UI state and is not saved.

- **Matching:** case-insensitive substring match on the skill name. `useDeferredValue` keeps typing smooth.
- **Highlighting:** each match, plus its **path**: every skill it depends on, directly or indirectly, and the edges between them. The other skills are dimmed, not hidden, so the graph keeps its shape.
- **Filter:** a "Show matches only" toggle hides everything outside the highlighted set.
- **Feedback:** the match count is announced ("3 skills match").
- **Keyboard:** Enter moves the view to the first match and focuses it; Escape clears the search.
- **Dimmed skills stay readable:** dimming changes saturation and borders, not heavy transparency, and the contrast tests (§9.5) include the dimmed state.

## 7. Feedback and game feel

**Principle: every input gets an immediate, readable response.** Nothing a user does should leave them wondering whether it worked. Each interaction follows **anticipation → action → consequence**.

### 7.1 Anticipation (before acting)

- Every interactive element has hover, focus and pressed states.
- Available skills have a gentle pulse.
- Connection handles grow as the pointer gets close.
- Consequence previews (§5.2).

### 7.2 Action (the moment of input)

- Nodes and buttons shrink slightly when pressed.
- State changes immediately. Animations are decoration: they never delay the state change and never block input.

### 7.3 Consequence (the result)

| Event                                 | Response                                                                                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Unlock                                | The node fills green and a check mark pops in. A pulse travels along its outgoing edges, and skills that just became available light up. |
| Re-lock                               | Color drains from the node outward along the chain, one step at a time in breadth-first order.                                           |
| Create a skill                        | The node pops in, and the view pans to it.                                                                                               |
| Connect                               | The new edge draws in from source to target.                                                                                             |
| Rejected action (cycle, locked skill) | A short shake, the reason shown and announced; the offending edge is shown briefly.                                                      |
| Progress                              | A "7 / 20 skills" counter ticks up; completing the whole tree triggers a small celebration.                                              |

### 7.4 Limits

- **Reduced motion:** when the user prefers reduced motion, movement becomes a short fade or an instant change. The information is kept; only the motion goes.
- **No flashing** more than 3 times per second (WCAG 2.3.1).
- **Durations** of 150–300ms, plus a short stagger for cascades.
- **The same feedback for screen readers:** every visual effect has a matching announcement (§10.4).

### 7.5 How it is wired

```
action ─▶ reducer ─▶ new state
                        │
          useStatusTransitions (compares statuses before/after)
                        │
                 transition events
     ┌──────────┬───────┴──────┬──────────────┐
 animations   announcer      toasts     sound + haptics
```

- `useStatusTransitions` compares each skill's status before and after a change and reports events such as `{ id: 'html', from: 'available', to: 'unlocked' }`.
- Rejections (cycles, unlocking a locked skill) never reach the reducer as changes. The action layer (`useSkillTreeActions`) checks them first and sends the rejection event itself.
- Visual feedback and screen-reader feedback come from the same events, so they can't drift apart.
- The reducer stays pure.
- Animations are CSS keyframes and transitions, started by short-lived data attributes such as `data-just="unlocked"`. No animation library.

## 8. Sound and haptics

- **One service outside React:** `feedback.play(event)`. Events: `unlock`, `relock`, `cascade`, `error`, `create`, `connect`, `delete`, `treeComplete`. Each event has a sound and a vibration pattern.
- **Sound:** generated in code with the Web Audio API (oscillators and envelopes), so there are no audio files or licensing to worry about. A skin can provide a "sound pack" of recorded sounds later; the service doesn't care which it plays.
- **Autoplay rules:** the audio engine starts only after the first user interaction, as browsers require.
- **Haptics:** `navigator.vibrate`, checked for support first. The setting is hidden where it isn't supported (iOS Safari and most desktops).
- **Settings:** sound on/off with a volume control, and haptics on/off. **Both are off by default** and saved.
- **Never the only signal:** sound and vibration always come with a visual change and an announcement.

## 9. Visual design: structure now, skin later

v1 ships a deliberately plain base design. A later design phase adds a **skin** on top without changing component code.

### 9.1 Structure vs. skin

| Structure (in components)    | Skin (swappable)                          |
| ---------------------------- | ----------------------------------------- |
| Layout, spacing scale, sizes | Colors                                    |
| States and behavior          | Fonts                                     |
| Markup and ARIA              | Corner radius, borders, shadows, textures |
|                              | Motion durations, easing, intensity       |
|                              | Sounds                                    |
|                              | Icons                                     |

### 9.2 Components describe state, not looks

Components expose state through data attributes, for example `data-status="available"`, `data-preview="relock"`, `data-dimmed`, `data-just="unlocked"`. Styles target those attributes, so a skin can restyle every state without touching a component.

### 9.3 Cascade layers

```css
@layer reset, base, layout, components, skin;
```

A skin is a stylesheet in the `skin` layer. It always wins over component styles, with no specificity fights and no `!important`.

### 9.4 Tokens

Tokens come in three levels:

1. **Primitives:** raw values, e.g. `gray-500`, `green-700`, `space-2`.
2. **Meanings:** what a value is for, e.g. `nodeLockedBg`, `nodeUnlockedBorder`, `edge`, `edgeHighlight`, `previewRelock`, `previewRemove`, `focusRing`, `surface`, `text`, `textMuted`, `danger`.
3. **Motion and sound:** `durationFast`, `durationBase`, `easeOut`, `feedbackIntensity`, `soundPack`.

Themes are typed TypeScript objects:

```ts
export const themes = { light: { ... }, dark: { ... } } satisfies Record<string, ThemeTokens>;
```

- A `ThemeProvider` (`useState`, saved to localStorage) writes the active theme to the root element as CSS custom properties.
- Its default follows the system light/dark setting.
- React Flow's own CSS variables (such as `--xy-edge-stroke`) are pointed at the theme tokens, so the canvas follows the theme.
- A theme missing a token fails type-checking.
- Icons go through one `<Icon name="…" />` component, so the icon set can be swapped in one place.

### 9.5 Contrast checked automatically

Themes are plain data, so a Vitest test loops through every theme and checks each pair against WCAG AA:

- text: 4.5:1
- non-text UI (borders, focus rings, edges, icons): 3:1
- dimmed states included

A theme change that breaks contrast fails CI.

### 9.6 The v1 base design

The base design is plain on purpose:

- system font, neutral grays, green for unlocked
- 1px borders, a small corner radius, no shadows or textures
- light and dark themes, both passing AA

## 10. Accessibility (WCAG 2.2 AA)

### 10.1 Keyboard

- Toolbar → canvas → details panel follow a logical Tab order. A skip link goes to the canvas.
- Nodes can be focused; Enter or Space performs the main action (§5.1).
- Arrow keys move the selected node; Delete opens the delete confirmation.
- Focus is always visible (2.4.7) and never hidden behind panels or toasts (2.4.11).

### 10.2 Focus management

- The skill form is a native `<dialog>` opened with `showModal()`. It keeps focus inside, closes on Escape, and returns focus to the button that opened it.
- After creating a skill, focus moves to the new node.
- After deleting, focus moves to a neighboring node, or to the canvas if none is left.
- After a confirmation dialog closes, focus returns to where it was.

### 10.3 Names and descriptions

- Each node's accessible name gives its name and status, e.g. "React Hooks, available".
- Its description gives prerequisite progress and the consequence preview, e.g. "2 of 2 prerequisites unlocked. Unlocking makes 3 skills available."
- The canvas has a label and short instructions.

### 10.4 Announcements

- **Status updates** use a polite live region (`role="status"`): unlocks, re-locks, creates, search match counts.
- **Errors** use `role="alert"`: rejected cycles, failed saves.
- Toasts stay at least 5 seconds, pause on hover or focus, and have a close button.

### 10.5 Color and targets

- Contrast meets AA (§9.5). Status is never shown by color alone: icon, text label and border style each show it too (1.4.1).
- Targets are at least 24×24px (2.5.8); on touch screens, handles get at least 44px hit areas.
- Motion respects `prefers-reduced-motion` (§7.4).

## 11. Responsive and touch

- React Flow already supports touch pan, pinch-zoom and dragging.
- Below ~768px, the details panel becomes a bottom sheet and the toolbar collapses.
- On touch screens (`@media (pointer: coarse)`), connection handles and buttons get bigger.
- Touch uses tap-to-select, tap-again-to-act (§5.1).
- Prerequisites can be edited in the form instead of by dragging (§5.3).

## 12. Persistence

| Key                           | Contents                            |
| ----------------------------- | ----------------------------------- |
| `skill-tree-builder:tree`     | `TreeState`, with a `version` field |
| `skill-tree-builder:settings` | Theme, sound, volume, haptics       |

- **Loading:** the reducer's lazy initializer loads the saved tree. The data is checked; if it's corrupt or from an unknown version, the app falls back to a sample tree and shows a toast.
- **Saving:** writes are delayed ~300ms after the last change, so dragging a node doesn't write every frame.
- **Errors:** writes are wrapped in try/catch (for example, storage full), and a failure is reported.
- **Not saved:** search text and selection.

## 13. Architecture

```
src/
  domain/                  # pure TypeScript, no React
    types.ts
    graph.ts               # wouldCreateCycle, getAncestors, getDescendants, getStatus
    reducer.ts             # actions + enforceInvariants
    persistence.ts         # load / validate / save / migrate
  state/
    SkillTreeContext.tsx   # state + dispatch
    useSkillTreeActions.ts # validation + dispatch + rejection feedback
    useStatusTransitions.ts
    usePersistentReducer.ts
  feedback/
    feedbackService.ts     # sound + haptics
    LiveRegion.tsx
    Toasts.tsx
  theme/
    tokens.ts  themes.ts  ThemeProvider.tsx  layers.css
  components/
    Toolbar/  SearchBar/  SkillForm/  SkillCanvas/  SkillNode/
    SkillEdge/  SkillDetailsPanel/  ConfirmDialog/  SettingsMenu/  Icon/
  App.tsx
```

Component tree:

```
App
└─ ThemeProvider
   └─ SkillTreeProvider
      ├─ Toolbar (SearchBar, Add skill, Auto-arrange, Progress, SettingsMenu)
      ├─ SkillCanvas (React Flow)
      │   ├─ SkillNode (custom node, memoized)
      │   └─ SkillEdge (custom edge: default / highlight / preview styles)
      ├─ SkillDetailsPanel
      ├─ SkillForm (dialog)
      ├─ ConfirmDialog
      ├─ Toasts
      └─ LiveRegion
```

**React Flow only renders.** Its `nodes` and `edges` are built from `TreeState` plus UI state (search, selection, previews) with `useMemo`. Node drags dispatch `MOVE_SKILL`. How React Flow's measured sizes and selection are handled in controlled mode follows the React Flow v12 documentation.

## 14. Testing strategy

| Layer                  | What is tested                                                                                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/` (most tests) | Cycle detection, ancestors and descendants, status rules, every reducer action, the core rule after every action, cascade order, loading saved data (corrupt, empty, old version) |
| Theme                  | AA contrast for every theme, including dimmed and preview states                                                                                                                  |
| Hooks                  | `useStatusTransitions` event output, delayed saving                                                                                                                               |
| Feedback               | Each event triggers the right sound and vibration (Web Audio and `vibrate` are faked)                                                                                             |
| Components             | SkillForm (validation, prerequisites, focus returning), SkillNode (names, status attributes), SearchBar (match count announcement), ConfirmDialog                                 |
| Integration            | Add a skill → connect → unlock → re-lock with cascade → reload → state restored                                                                                                   |

React Flow needs `ResizeObserver` and `DOMMatrix` faked in jsdom. Because the rules live outside React Flow, most tests don't need those fakes.

## 15. Git workflow

- **Branching:** trunk-based. `main` always builds and passes tests and is protected: changes go in only through pull requests, and CI must pass. Branches are short-lived and prefixed by type: `feat/`, `fix/`, `test/`, `docs/`, `chore/`, `refactor/`.
- **Commits:** follow [Conventional Commits](https://www.conventionalcommits.org/), e.g. `feat(graph): reject edges that would create a cycle`. Each commit is one logical change that builds and passes tests, written in the imperative mood, with a body explaining _why_ when it isn't obvious. Husky + lint-staged format and lint staged files; commitlint checks messages.
- **Pull requests:** a description (what, why, how it was tested), screenshots or GIFs for UI changes, linked to a milestone issue. CI (lint, type-check, test, build) must pass. Branches are rebased on `main`, then merged with **Rebase and merge** to keep history linear with its individual commits.
- **Review:** code is reviewed before it is pushed. The maintainer reviews each pull request and merges it once CI passes; authors do not merge their own work.
- **Release:** tag `v1.0.0` at submission, with a CHANGELOG.

## 16. Milestones

| #   | Branch                 | Contents                                                                      |
| --- | ---------------------- | ----------------------------------------------------------------------------- |
| 0   | `docs/design`          | This document                                                                 |
| 1   | `chore/scaffold`       | Vite + React + TS, ESLint, Prettier, Vitest, Husky, commitlint, CI            |
| 2   | `feat/domain`          | Types, graph functions, reducer, core rule, tests                             |
| 3   | `feat/theming`         | Tokens, themes, cascade layers, ThemeProvider, contrast tests                 |
| 4   | `feat/canvas`          | Provider, persistence, React Flow canvas, SkillNode, SkillEdge                |
| 5   | `feat/skill-editing`   | Skill form, details panel, prerequisites multi-select, delete                 |
| 6   | `feat/unlock-flow`     | Unlock / re-lock, cascade confirmation, consequence previews                  |
| 7   | `feat/feedback`        | Status transitions, live region, toasts, animations, sound, haptics, settings |
| 8   | `feat/search`          | Search, path highlighting, filter toggle                                      |
| 9   | `feat/responsive-a11y` | Bottom sheet, touch targets, full keyboard and screen-reader pass             |
| 10  | `docs/readme`          | README, CHANGELOG, `v1.0.0`                                                   |

## 17. Possible extensions

- **Undo / redo:** the reducer makes a history stack cheap.
- **JSON import / export.**
- **Skill-point budget** based on `cost`, with refunds on re-lock.
- **Outline view:** the tree as a nested list, kept in sync with the canvas, as another accessible way to navigate.
- **Skins** from the design phase (§9).
