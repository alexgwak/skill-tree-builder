# Skill Tree Builder: Design

This document records how the Skill Tree Builder is designed and why. It was written before the application code, so the code could be checked against it, and it is kept up to date as the code changes. A reader can follow the reasoning behind each choice.

## 1. Overview

The Skill Tree Builder is a web app for creating and navigating a personal skill tree:

- **Skills** are nodes on a canvas, with a name, an optional description and an optional cost.
- **Prerequisites** are directed edges. `A → B` means A must be unlocked before B.
- **Progress:** a skill can be unlocked once all its prerequisites are unlocked.
- **Two modes:** Edit, for building the tree, and Play, for using it (§5.1).

Goals, in priority order:

1. A clear component architecture and predictable state management.
2. Correct behavior: the tree can never contain a cycle or an impossible state.
3. Accessibility (WCAG 2.2 AA) and mobile support, built in from the start.
4. Interactions that feel responsive and rewarding ("game feel").
5. A plain base design that a later design phase can skin without rewriting components.

Out of scope for v1: accounts, a backend, syncing across devices, more than one tree.

## 2. Tech stack

| Concern         | Choice                                               | Notes                                         |
| --------------- | ---------------------------------------------------- | --------------------------------------------- |
| Framework       | React + TypeScript                                   | Built with Vite                               |
| State           | `useReducer` + Context                               | No external state library                     |
| Graph rendering | React Flow (`@xyflow/react` v12)                     | Renders the view; does not own the data       |
| Tests           | Vitest + React Testing Library (jsdom), axe-core     | axe checks the rendered app (§10.6)           |
| Code quality    | ESLint, Prettier, Husky, lint-staged, commitlint     |                                               |
| CI              | GitHub Actions                                       | Lint, type-check, tests and build on every PR |
| Styling         | CSS Modules + CSS custom properties + cascade layers | See §9                                        |
| Tooltips        | Radix Tooltip (`@radix-ui/react-tooltip`)            | Placement, collisions and dismissal (§5.6)    |
| Sound           | Web Audio API                                        | Generated in code; no audio files in v1       |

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

The rejection message says why, for example: "Can’t make Skill A a prerequisite of Skill B: Skill A already depends on Skill B." The path the new edge would have closed into a loop is shown briefly.

### 4.2 Unlocking

A skill can be unlocked only when its status is `available`. Trying to unlock a `locked` skill changes nothing. Instead, its missing prerequisites are highlighted and listed (§7).

### 4.3 Re-locking (cascade)

Re-locking a skill also re-locks **every skill that depends on it**, directly or indirectly. Two things trigger it:

1. **The user re-locks an unlocked skill.**
   - If no other skill is affected, it happens straight away.
   - If others are affected, a dialog confirms first and lists them by name, e.g. "Re-locking “Skill A” will also re-lock 2 skills that depend on it:" followed by their names.
2. **The tree changes under an unlocked skill.** If a new prerequisite that isn't unlocked is added to an unlocked skill, that skill and everything after it are re-locked. A toast explains why, e.g. "Skill B and 1 skill that depends on it were re-locked: Skill A is now required." The connection is not refused: this is a builder, so new requirements should take effect.

Both cases follow the same rule. `getRelockCascade(tree, id)` lists a skill and everything that depends on it in breadth-first order, which the confirmation, the announcement and the re-lock animation use (§7). In the reducer, `enforceInvariants` re-locks every unlocked skill with a missing prerequisite, together with everything after it.

If a skill-point budget based on `cost` is added later, re-locking refunds the points.

### 4.4 Deleting

Deleting a skill removes every edge connected to it. Skills that depended on it lose that prerequisite, which can only make them easier to unlock, so the core rule still holds. A dialog confirms the delete, and hovering or focusing Delete first shows what will be removed (§5.2).

## 5. Interaction design

### 5.1 Edit and Play modes

A click on a skill could mean "select this" or "unlock this". Doing both at once meant that looking at a skill could change it, or raise a warning that it is locked. So the editor has two modes, and a click means one thing in each. The switch is in the toolbar, `M` flips it, and the mode is saved.

| Input                     | Edit                                                | Play                                                |
| ------------------------- | --------------------------------------------------- | --------------------------------------------------- |
| Click or tap a skill      | Selects it, which shows its Edit and Delete buttons | Unlocks or re-locks it (confirming a cascade, §4.3) |
| Drag a skill              | Moves it, snapping to the grid (§5.5)               | Pans the canvas                                     |
| Drag between two handles  | Adds a prerequisite                                 | Nothing: the handles are hidden                     |
| Click a connection        | Selects it (§5.4)                                   | Nothing                                             |
| Enter or Space on a skill | Opens the skill form                                | Unlocks or re-locks it                              |
| Delete on a skill         | Asks to delete it                                   | Nothing                                             |
| Hover or keyboard focus   | Nothing                                             | Shows the preview (§5.2)                            |

- **Play selects nothing.** A click acts on a skill and lets go of it. Selection exists only in Edit mode, where it is what the buttons and the arrow keys apply to.
- **Where it starts.** A tree with skills opens in Play, so a click on a skill unlocks it from the first visit. An empty tree opens in Edit. After that, the mode last used.
- **Adding a skill switches to Edit,** since it is editing.
- **A locked skill clicked in Play** is refused with a short shake, and a toast says what it needs.

React Flow tells drags apart from clicks, so moving a skill never acts on it. React Flow's own delete key is replaced with the app's delete action, so deleting always goes through the preview, the confirmation and the reducer.

### 5.2 Consequence previews

Before an action that changes or removes things, the tree shows what it will affect.

| Trigger                                             | Edge style                                                   | Node style              |
| --------------------------------------------------- | ------------------------------------------------------------ | ----------------------- |
| Play: hover or focus an unlocked skill              | Edges to everything after it: `previewRelock` color, dashed  | Warning outline + icon  |
| Play: hover or focus an available skill             | Edges to skills that would become available: highlight color | Soft highlight          |
| Play: hover or focus a locked skill                 | Edges down from every skill it still needs: highlight color  | Outline + icon          |
| Dragging a new prerequisite onto an unlocked target | As for an unlocked skill, for the target and what follows it | Same                    |
| Hover or focus a skill's Delete button              | Edges to be removed: `previewRemove` color, dashed           | Danger outline          |
| Hover or focus a connection's Delete button         | That edge: `previewRemove` color, dashed                     | The skill it would free |

Rules:

- Previews appear after a short delay (~120ms) so moving the mouse across the canvas doesn't flash them.
- Previews are never color alone: affected edges are dashed and affected nodes get an icon.
- Only focus that came from the keyboard previews a skill. A click focuses a skill too, and that focus stays after the pointer has moved on, so its preview would come back whenever the pointer left another skill.
- A button that goes away with the pointer or focus still on it takes its preview back.
- Screen readers hear the same information through the node's description, e.g. "Re-locking also re-locks Skill B and Skill C."

### 5.3 A skill's details

There is no details panel and nothing to hover for. What a skill is, and what can be done to it, is shown on the skill, the same way with a mouse, a keyboard and a finger.

- **On the skill:** its status icon and name on the first line, its description below in up to three lines, and its cost in a pill at the bottom, worded in points ("2 points"). Every skill is the same size (220 by 112 pixels), so rows and connections line up.
- **The description is secondary text:** smaller, regular weight, and in a quieter color than the name. Each theme gives every status a description color that is as quiet as small text on it can be (4.5:1), and the contrast test checks it (§9.5). The cost pill is the skill's background with a little of its text color mixed in.
- **Text that fits.** The skill form limits a name to 24 characters and a description to 90, shows how much is used, and stops taking text at the limit. Unusually wide text, or text saved before the limits, is cut with an ellipsis on the skill; the form asks for a shorter one the next time the skill is edited.
- **Status has no text label.** The icon, the color and the border style show it, and screen readers hear it in the skill's name (§10.3).
- **Edit mode:** the selected skill has Edit and Delete buttons beside it, above its right end, clear of the connection coming into its middle.
- **Why not a card on hover.** An earlier version showed the details in a card beside the skill. A touch screen has no hover, so there the card showed on every tap and on a press and hold: one tap did two things, the card covered the canvas until something else was pressed, and the hold was hard to discover. Tapping a skill is the most common thing done in Play mode and reading a long description the least, so the details moved onto the skill and the card was removed.
- **Screen readers** hear the description and cost as part of the skill (§10.3), in both modes.

### 5.4 Connections

In Edit mode a connection can be clicked to select it. The clickable area is wider than the line.

- **Delete:** a button at its middle, or the Delete key. No confirmation: removing a prerequisite never loses progress, and it is easy to draw again.
- **Reconnect:** either end can be dragged to another skill. The old connection is removed and the new one added as one change. The new one is checked against the tree without the old one; if it would close a loop or repeat a connection, nothing changes and the reason is explained.
- **Only the selected connection has ends to drag.** Otherwise they would sit on the skills' handles and get in the way of starting a new connection.
- **One selection:** selecting a connection deselects any skill, and the other way round.
- **Not in the Tab order.** React Flow would put every connection before every skill. The skill form edits prerequisites with the keyboard (§5.7).
- Every connection is the same thickness. Its color says whether its prerequisite is met, which the skills at each end also say with their icons and labels.

### 5.5 The view

- **Grid:** a skill's top left corner sits on a 20px grid, the same as the dots in the canvas's background. Dragging snaps to it, the arrow keys move one step, and a new skill is placed on it. A saved skill that is off the grid stays put until it is moved.
- **What counts as visible:** the canvas runs under the toolbar (§11). Everything that moves the view (the first fit, the fit button, going to a search match, a new skill) works in the part nothing covers.
- **Following the window:** when the window changes size, a view that is still as the last fit left it is fitted again, so the tree stays in the middle and as large as it fits. Once the user has panned or zoomed, the zoom is kept and whatever was in the middle stays there. The app never changes a zoom the user chose.

### 5.6 Tooltips

Controls that show only an icon have a tooltip with their name and, where they have one, their shortcut. It opens on hover, and on focus only when the user tabbed to the control: focus also arrives when a dialog hands it back to the button that opened it, and a tooltip opened then would stay open with nothing to close it.

### 5.7 Ways to do things without dragging

WCAG 2.2 criterion 2.5.7 requires a way to do anything done by dragging without dragging.

| Drag action                      | Alternative                                    |
| -------------------------------- | ---------------------------------------------- |
| Drag an edge between two handles | The prerequisites checkboxes in the skill form |
| Drag an end of a connection      | The same checkboxes                            |
| Drag a node to move it           | Arrow keys move the focused skill              |

The checkboxes also solve mobile, where connection handles are small.

## 6. Search and filter

Search text is UI state and is not saved.

- **Matching:** case-insensitive substring match on the skill name. `useDeferredValue` keeps typing smooth.
- **Highlighting:** each match, plus its **path**: every skill it depends on, directly or indirectly, and the edges between them. The other skills are dimmed, not hidden, so the graph keeps its shape.
- **Filter:** a "Show matches only" toggle button hides everything outside the highlighted set, and fits the view to what is left.
- **Inside the field:** the number of matches, the filter toggle and the clear button all sit inside the search field, so nothing around it moves when a search starts. The count is announced in words once typing pauses ("3 skills match.").
- **Keyboard:** `/` focuses the field. Enter moves the view to the first match (in reading order, §10.1) and focuses it. Escape clears the search, and again leaves the field (§10.1).
- **Dimmed skills stay readable:** dimming changes saturation and borders, not heavy transparency, and the contrast tests (§9.5) include the dimmed state.

## 7. Feedback and game feel

**Principle: every input gets an immediate, readable response.** Nothing a user does should leave them wondering whether it worked. Each interaction follows **anticipation → action → consequence**.

### 7.1 Anticipation (before acting)

- Every interactive element has hover, focus and pressed states.
- Available skills have a gentle pulse.
- Connection handles grow as the pointer gets close.
- In Play mode, consequence previews (§5.2).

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
| Rejected action (cycle, locked skill) | A short jolt, the reason shown and announced; the offending edges are shown briefly.                                                     |
| Remove a prerequisite                 | Announced; a skill it frees lights up.                                                                                                   |
| Whole tree unlocked                   | Its own message and sound.                                                                                                               |

### 7.4 Limits

- **Reduced motion:** when the user prefers reduced motion, movement becomes a short fade or an instant change. The information is kept; only the motion goes.
- **No flashing** more than 3 times per second (WCAG 2.3.1).
- **Durations** of 150–300ms, plus a short stagger for cascades.
- **The same feedback for screen readers:** every visual effect has a matching announcement (§10.4).

### 7.5 How it is wired

```
user action ─▶ useSkillTreeActions ─▶ reducer ─▶ new state
                     │ checks first, then reports what happened
                     ▼
            feedback event + the tree after it
                     │
              FeedbackProvider
       ┌─────────────┼───────────────┐
  describeEvent   effectsOf         cueOf
  live region,    data-effect on    feedbackService:
  toast           nodes and edges   sound, vibration
```

- Every change goes through the action layer, `useSkillTreeActions`. It checks the action, runs the pure reducer on the latest tree, dispatches, and reports one event describing what happened, e.g. `{ type: 'skill/unlocked', id, available }`, with the tree after it.
- Rejections (cycles, unlocking a locked skill) never reach the reducer as changes. The action layer reports them as events of their own.
- The `FeedbackProvider` turns each event into a message (`describeEvent`), animations (`effectsOf`) and a sound cue (`cueOf`). All three are pure functions of the event, so what is announced, shown and played can't drift apart.
- The reducer stays pure.
- Animations are CSS keyframes and transitions, started by short-lived data attributes such as `data-effect="unlocked"`. No animation library.

## 8. Sound and haptics

- **One service outside React:** `feedbackService.play(cue)`. Cues: `unlock`, `relock`, `cascade`, `error`, `create`, `connect`, `delete`, `treeComplete`. Each cue has a sound and a vibration pattern.
- **Sound:** generated in code with the Web Audio API (oscillators and envelopes), so there are no audio files or licensing to worry about. A skin can provide a "sound pack" of recorded sounds later; the service doesn't care which it plays.
- **Autoplay rules:** the audio engine starts only after the first user interaction, as browsers require.
- **Haptics:** `navigator.vibrate`, checked for support first. The setting is shown only on touch screens that support it: some desktop browsers report support with nothing to vibrate, and iOS Safari has none.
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

Components expose state through data attributes, for example `data-status="available"`, `data-preview="relock"`, `data-search="dimmed"`, `data-effect="unlocked"`. Styles target those attributes, so a skin can restyle every state without touching a component.

### 9.3 Cascade layers

```css
@layer reset, base, layout, components, skin;
```

A skin is a stylesheet in the `skin` layer. It always wins over component styles, with no specificity fights and no `!important`.

### 9.4 Tokens

Tokens come in three levels:

1. **Primitives:** raw values, e.g. `gray-500`, `green-700`, `space-2`.
2. **Meanings:** what a value is for, e.g. `nodeLockedBg`, `nodeUnlockedBorder`, `edge`, `edgeHighlight`, `previewRelock`, `previewRemove`, `focusRing`, `surface`, `text`, `textMuted`, `danger`.
3. **Motion:** `durationFast`, `durationBase`, `easeOut`, `feedbackIntensity`. A sound pack can join them once a skin brings its own sounds (§8).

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

- text: 4.5:1, including each status's description color on its skill
- non-text UI (borders, focus rings, edges, icons): 3:1
- dimmed states included

A theme change that breaks contrast fails CI.

### 9.6 The v1 base design

The base design is quiet on purpose:

- system font, neutral grays, green for unlocked (a step darker than the accent in the light theme, so the description on it can be quieter than white)
- surfaces that float over the canvas (the toolbar, dialogs, the shortcuts card, toasts) share one look: a hairline border, a 12px radius and a soft shadow
- buttons have a border as quiet as those surfaces, since their labels identify them; fields have the lightest outline that still meets 3:1 contrast (§10.5)
- scrollbars are a thin thumb with no track
- light and dark themes, both passing AA

## 10. Accessibility (WCAG 2.2 AA)

### 10.1 Keyboard

- Toolbar, then canvas, follow a logical Tab order. A skip link, the first Tab stop, goes to the canvas.
- Tab moves through skills in reading order: row by row from the top, then left to right, rather than the order they were added. Skills whose tops are within 32px count as one row, since skills placed by hand rarely line up exactly.
- Skills can be focused. What Enter, Space, the arrow keys and Delete do depends on the mode (§5.1).
- Focus is always visible (2.4.7) and never hidden behind the toolbar or toasts (2.4.11).

**One list of keys.** Every key the app responds to is defined once, in `keyboard/keyBindings.ts`: the keys that count, how it is shown, what it does, and where it works. Handlers match key presses against it, and tooltips, the reference in Settings, the pinned card and the instructions screen readers hear on a skill are built from it, so what a key is said to do and what it does can't drift apart.

There are two kinds of key, handled differently:

- **Shortcuts** work wherever focus is: `/` search, `N` add a skill, `S` settings, `+` `-` `F` zoom and fit, `M` switch mode, `?` pin the shortcuts card. One listener handles them, and ignores a press while the user is typing in a field, while a dialog is open, or with Ctrl, Alt or Command held. A single character is easy to press by accident or to trigger with speech input, so they can be turned off in Settings (2.1.4).
- **Keys on what has focus** (a skill, the search field) are handled by the component with the focus. They are how the app is used with a keyboard at all, so they always work.

**Escape steps back.** Anything that can be dismissed registers when it appears: a search, focus in the search field, a selected skill or connection. Escape dismisses only the latest, wherever focus is, so pressing it again steps back through what the user did. A search counts as new each time focus enters or leaves the field, so with focus in it Escape clears first and leaves second. An open dialog or tooltip takes Escape first.

**A shortcuts card** can be pinned to the bottom right corner of the canvas, listing the shortcuts and the keys for the current mode.

### 10.2 Focus management

- Dialogs are native `<dialog>` elements opened with `showModal()`. They keep focus inside, close on Escape, their close button or a click outside, and return focus to the button that opened them. A click outside counts only if the press also started outside, so selecting text and letting go outside doesn't close one. Focus starts in the dialog's content, not on its close button.
- After creating a skill, focus moves to the new node.
- After deleting, focus moves to a neighboring node, or to the canvas if none is left.
- After a confirmation dialog closes, focus returns to where it was.

### 10.3 Names and descriptions

- Each node's accessible name gives its name and status, e.g. "Skill A, Available".
- Its description gives the skill's own description and cost, prerequisite progress and the consequence preview, e.g. "Costs 2 points. 2 of 2 prerequisites unlocked. Unlocking makes Skill C available."
- The canvas has a label and short instructions.

### 10.4 Announcements

- **Status updates** use a polite live region (`role="status"`): unlocks, re-locks, creates, search match counts.
- **Errors** use `role="alert"`: rejected cycles, failed saves.
- Toasts stay at least 5 seconds, pause on hover or focus, and have a close button.

### 10.5 Color and targets

- Contrast meets AA (§9.5). Status is never shown by color alone: the icon and the border style show it too (1.4.1).
- A field's outline has 3:1 contrast against the field and the surface around it (1.4.11). Buttons have a quieter border, which the rule allows because their labels identify them. When the user asks for more contrast, buttons get the field's outline too.
- Targets are at least 24×24px (2.5.8). On touch screens, buttons, fields, choices and connection handles are at least 44px; a handle's extra area reaches mostly away from its skill, so pressing near a skill's edge still presses the skill.
- Motion respects `prefers-reduced-motion` (§7.4).
- In forced colors mode (such as Windows High Contrast), box shadows are dropped, so the selection, search and preview rings are drawn as outlines and borders in system colors.

### 10.6 Automated checks

- `eslint-plugin-jsx-a11y` (strict) checks the markup as it is written.
- axe-core checks the rendered app in its main states: an empty tree, a focused skill, a search with a toast showing, and each dialog. Color contrast is left to the theme tests (§9.5), since jsdom doesn't paint the page.
- Neither replaces checking with a keyboard and a screen reader, which each milestone does.

## 11. Layout, responsive and touch

- **The canvas fills the window,** and everything else floats over it. The toolbar is a compact island in the top left corner, only as wide as what is in it; toasts show under it, as wide as it. An empty element in the layout grid marks the space left, which the editor measures and passes to the canvas (§5.5).
- **The page never scrolls,** at any size.
- **Below 48rem (768px)** the toolbar spans the screen so the search field has room. Nothing else changes: with no details panel there is no sheet to make room for.
- React Flow already supports touch pan, pinch-zoom and dragging.
- **Touch in Play mode:** a tap acts on the skill, and does nothing else. A skill's details are on the skill (§5.3), so touch needs no stand-in for hovering.
- On touch screens the text in a form field is 16px. iOS zooms the page into a focused field with smaller text.
- On touch screens (`@media (pointer: coarse)`), buttons, fields, choices and connection handles are at least 44px.
- Prerequisites can be edited in the form instead of by dragging (§5.7).
- The pinned shortcuts card is hidden on small or short screens.

## 12. Persistence

| Key                           | Contents                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------- |
| `skill-tree-builder:tree`     | `TreeState`, with a `version` field                                             |
| `skill-tree-builder:settings` | Theme, sound, volume, haptics, mode, shortcuts on or off, shortcuts card pinned |

- **Loading:** the reducer's lazy initializer loads the saved tree. The data is checked: parts that are invalid (such as an edge to a missing skill) are repaired, and if it can't be read at all or is from an unknown version, the app starts a new tree. Either way a toast says so.
- **Saving:** writes are delayed ~300ms after the last change, so dragging a node doesn't write every frame.
- **Errors:** writes are wrapped in try/catch (for example, storage full), and a failure is reported.
- **First visit:** with nothing saved, the app starts on a demo tree, which shows every status and has skills where two paths meet. A saved tree always wins, even an empty one. Saved data that can't be read starts empty, not on the demo: the demo in its place would look as if the user's tree had turned into it.
- **Not saved:** search text, selection, and where the view is.

## 13. Architecture

```
src/
  domain/                    # pure TypeScript, no React
    types.ts
    graph.ts                 # validateConnection, getAncestors, getDescendants, getStatus, getRelockCascade
    reducer.ts  actions.ts   # actions + enforceInvariants
    preview.ts               # what an action would change, for previews
    search.ts  readingOrder.ts  grid.ts
    persistence.ts           # load / validate / repair / save
    demoTree.ts              # the tree a first visit starts with
  state/
    SkillTreeProvider.tsx    # state + dispatch contexts
    useSkillTreeActions.ts   # checks + dispatch + feedback events
    usePersistentReducer.ts  # delayed saving
  keyboard/
    keyBindings.ts           # every key, defined once
    useShortcut.ts           # shortcuts that work anywhere
    escapeStack.ts           # Escape dismisses the latest thing
    isTyping.ts  shortcutSettings.ts  cheatSheetSettings.ts
  feedback/
    FeedbackProvider.tsx     # events → messages, effects, sounds
    notices.ts  effects.ts  sounds.ts
    feedbackService.ts       # Web Audio + vibration
    LiveRegion.tsx  Toasts.tsx
  theme/
    tokens.ts  themes.ts  ThemeProvider.tsx  contrast.ts  layers.css
  components/
    SkillEditor/  Toolbar/  SearchBar/  SkillCanvas/  SkillNode/  SkillEdge/
    SkillForm/  Dialog/  SettingsMenu/  KeyboardCheatSheet/
    Tooltip/  SegmentedControl/  Button/  Icon/
  App.tsx
```

Component tree:

```
App
└─ ThemeProvider
   └─ FeedbackProvider (+ LiveRegion)
      └─ SkillTreeProvider (starting tree)
         └─ ReactFlowProvider
            └─ TooltipProvider
               └─ SkillEditor (mode, selection, dialogs, previews, search)
                  ├─ skip link
                  ├─ Toolbar (mode switch, SearchBar, Add skill, SettingsMenu, ToastOutlet)
                  ├─ main
                  │   └─ SkillCanvas (React Flow, zoom buttons)
                  │       ├─ SkillNode (custom node: details, buttons)
                  │       └─ SkillEdge (custom edge: Delete button)
                  ├─ KeyboardCheatSheet (while pinned)
                  ├─ SkillForm (dialog)
                  └─ ConfirmDialog
```

**React Flow only renders.** Its `nodes` and `edges` are built from `TreeState` plus UI state (mode, search, selection, previews) with `useMemo`. Node drags dispatch a move. How React Flow's measured sizes and selection are handled in controlled mode follows the React Flow v12 documentation.

**Nodes and edges get the rest through context.** React Flow renders them itself and passes only their data, so the canvas provides the mode, and how to ask for an edit or a delete.

**Handles are measured boxes.** React Flow measures a node's handles to know where connections end, at times the app can't predict. So the handle itself is an invisible box that never changes size, and the square that is seen is drawn on top of it and is the only part that grows under the pointer. A new skill's handles are measured again once it has finished growing in.

## 14. Testing strategy

| Layer                  | What is tested                                                                                                                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/` (most tests) | Cycle detection, ancestors and descendants, status rules, every reducer action, the core rule after every action, cascade order, previews, search, reading order, loading saved data (corrupt, repaired, old version) |
| Randomized             | A seeded random test runs long sequences of actions and checks, after each one, that the core rule holds and there is no cycle                                                                                        |
| Theme                  | AA contrast for every theme, including dimmed and preview states                                                                                                                                                      |
| State                  | `useSkillTreeActions`: checks, the events reported, rejections; delayed saving; loading and save failures                                                                                                             |
| Feedback               | The message, effects and sound for each event; toasts; the feedback service against a fake Web Audio and `vibrate`                                                                                                    |
| Keyboard               | The key list, shortcuts (typing, dialogs, modifiers, the off switch), and the order Escape dismisses things in                                                                                                        |
| Components             | SkillForm (validation, prerequisites, focus returning), SkillNode (name, description, cost, status attributes), SkillCanvas in each mode and by touch, SearchBar, dialogs, tooltips, settings                         |
| Integration            | The whole editor: adding, editing, connecting, unlocking, re-locking with a cascade, deleting, previews, search, modes, a skill's details, Escape, and keyboard paths (skip link, Tab order, focus after each action) |
| Accessibility          | axe on the rendered app (§10.6)                                                                                                                                                                                       |

React Flow needs `ResizeObserver` and `DOMMatrix` faked in jsdom. Because the rules live outside React Flow, most tests don't need those fakes.

jsdom has no layout, so what depends on real sizes and positions is checked by hand in Chromium and Firefox: dragging, the floating layout, where the view ends up, clicking and reconnecting connections, and the small-screen layout. The maths underneath (fitting, centering, snapping) is unit tested.

## 15. Git workflow

- **Branching:** trunk-based. `main` always builds and passes tests and is protected: changes go in only through pull requests, and CI must pass. Branches are short-lived and prefixed by type: `feat/`, `fix/`, `test/`, `docs/`, `chore/`, `refactor/`.
- **Commits:** follow [Conventional Commits](https://www.conventionalcommits.org/), e.g. `feat(graph): reject edges that would create a cycle`. Each commit is one logical change that builds and passes tests, written in the imperative mood, with a body explaining _why_ when it isn't obvious. Husky + lint-staged format and lint staged files; commitlint checks messages.
- **Pull requests:** a description (what, why, how it was tested), screenshots or GIFs for UI changes, linked to a milestone issue. CI (lint, type-check, test, build) must pass. Branches are rebased on `main`, then merged with **Rebase and merge** to keep history linear with its individual commits.
- **Review:** commits are reviewed locally before they are pushed, and changes from that review are folded into the commit they belong to, so each commit is one complete change that builds and passes the tests. Only unpushed commits are rewritten. A pull request is opened once its commits are final; on GitHub it gets a last look, and is merged once CI passes.
- **Release:** tag `v1.0.0` at submission, with a CHANGELOG.

## 16. Milestones

| #   | Branch                  | Contents                                                                   |
| --- | ----------------------- | -------------------------------------------------------------------------- |
| 0   | `docs/design`           | This document                                                              |
| 1   | `chore/scaffold`        | Vite + React + TS, ESLint, Prettier, Vitest, Husky, commitlint, CI         |
| 2   | `feat/domain`           | Types, graph functions, reducer, core rule, tests                          |
| 3   | `feat/theming`          | Tokens, themes, cascade layers, ThemeProvider, contrast tests              |
| 4   | `feat/canvas`           | Provider, persistence, React Flow canvas, SkillNode, SkillEdge             |
| 5   | `feat/skill-editing`    | Skill form, details panel, prerequisites multi-select, delete              |
| 6   | `feat/unlock-flow`      | Unlock / re-lock, cascade confirmation, consequence previews               |
| 7   | `feat/feedback`         | Feedback events, live region, toasts, animations, sound, haptics, settings |
| 8   | `feat/search`           | Search, path highlighting, filter toggle                                   |
| 9   | `feat/responsive-a11y`  | Bottom sheet, touch targets, full keyboard and screen-reader pass          |
| 10  | `docs/readme`           | README, CHANGELOG, deployment; `v1.0.0` is tagged at submission            |
| 11  | `feat/floating-ui`      | Floating toolbar, dialogs with one layout, tooltips, scrollbars            |
| 12  | `feat/keyboard`         | One list of keys, shortcuts, Escape order, the pinned shortcuts card       |
| 13  | `feat/edit-play-modes`  | Edit and Play modes, on-skill buttons and details card, connections        |
| 14  | `feat/canvas-behaviour` | Grid snapping, following the window, handle fixes                          |
| 15  | `docs/demo-and-docs`    | Demo tree; README, DESIGN.md and CHANGELOG brought up to date              |
| 16  | `feat/details-in-node`  | A skill's description and cost on the skill; the details card removed      |

## 17. Possible extensions

- **Undo / redo:** the reducer makes a history stack cheap.
- **JSON import / export.**
- **Auto-arrange:** lay the tree out automatically, for example with dagre. Arrow keys already move skills without dragging (§5.7).
- **Skill-point budget** based on `cost`, with refunds on re-lock.
- **"Any one" prerequisites:** a per-skill choice between needing all of its prerequisites, as now, or any one of them.
- **Browser tests** (such as Playwright) for what jsdom can't check: dragging and layout.
- **Outline view:** the tree as a nested list, kept in sync with the canvas, as another accessible way to navigate.
- **Skins** from the design phase (§9).
