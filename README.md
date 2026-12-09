# Skill Tree Builder

An interactive skill tree builder: add skills to a canvas, connect them with prerequisites, and unlock them as their prerequisites are met. Built with React, TypeScript and React Flow, with state held in `useReducer` and Context.

**Live demo:** https://alexgwak.github.io/skill-tree-builder/

![Play mode: the demo tree, each skill showing its description and cost, with the skills a locked skill still needs outlined](docs/screenshots/play.png)

|                                                            Edit mode, dark theme                                                            |                       On a phone                        |
| :-----------------------------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------: |
| ![Edit mode in the dark theme: a selected skill with its Edit and Delete buttons, and the shortcuts card pinned](docs/screenshots/edit.png) | ![The demo tree on a phone](docs/screenshots/phone.png) |

## Getting started

Requires [Node.js](https://nodejs.org/) 22 or later.

```sh
npm install
npm start
```

Then open http://localhost:5173. The tree is saved in the browser's localStorage.

`npm test` runs the tests, `npm run build` builds for production, and `npm run lint`, `npm run typecheck` and `npm run format` check the code.

## Using it

Each skill is **locked**, **available** (its prerequisites are unlocked) or **unlocked**, shown by color, an icon and the border style. Its description and cost are on the skill. The app has two modes, switched in the toolbar or with `M`. A first visit opens on a demo tree in Play mode.

|                      | Play: use the tree     | Edit: build it                                         |
| -------------------- | ---------------------- | ------------------------------------------------------ |
| Click or tap a skill | Unlocks or re-locks it | Selects it, showing its Edit and Delete buttons        |
| Drag                 | Pans the view          | Moves a skill on the grid, or connects two handles     |
| Connections          | Show what is met       | Click one to delete it, or drag an end to reconnect it |

- **Add skill** (`N`), **search** (`/`) and **Settings** (`S`) are in the toolbar. Settings lists every key, and `?` pins the shortcuts to the canvas.
- **Re-locking** a skill also re-locks every skill that depends on it, after a confirmation.
- **A loop is refused,** with the reason shown and the loop highlighted.

## Requirements

| Requirement             | How it is met                                                                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Skill node creation     | A form with name, description and cost, with validation; all three show on the skill. A new skill is placed on the grid, below its prerequisites or in the middle of the view. |
| Connections             | Drag between handles, or choose prerequisites in the form. Connections are drawn as arrows, and can be selected, deleted and reconnected.                                      |
| Navigation, interaction | In Play mode a click, Enter or Space unlocks a skill whose prerequisites are unlocked. Locked skills are gray and dashed, unlocked ones green.                                 |
| Persistence             | Saved to localStorage after each change and loaded on start. Saved data is checked, and repaired or replaced if it is invalid.                                                 |
| Unit tests              | Over 500 tests with Vitest and React Testing Library, covering about 94% of lines.                                                                                             |
| Mobile and touch        | The layout fits any screen without scrolling. In Play mode a tap acts, and a skill's details are on the skill, with nothing to hover. Touch targets are at least 44px.         |
| Accessibility           | WCAG 2.2 AA: keyboard access to everything, managed focus, announcements, and contrast checked in tests. See [Accessibility](#accessibility).                                  |

### Completed bonuses

Two optional extensions, both done:

| Extension         | How it is met                                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Cycle prevention  | Checked while dragging, when connecting or reconnecting, and in the reducer. A refused connection is explained and announced. |
| Search and filter | Matches are highlighted with the path that leads to each; the rest fades, or is hidden with **Show matches only**.            |

### Additional features

- **Edit and Play modes,** so a click on a skill means one thing at a time.
- **Re-lock cascade and previews:** hovering a skill shows what acting on it would change before it happens.
- **Keyboard shortcuts,** with every key defined in one place, and Escape stepping back through what was opened.
- **Feedback for every action:** animations, sounds made with the Web Audio API, and vibration on phones.
- **Light and dark themes** from typed design tokens, with reduced motion and forced colors supported.
- **CI** on every pull request, and deployment to GitHub Pages.

## How it works

The full design, with the reasoning behind each choice, is in [DESIGN.md](DESIGN.md).

```
src/
  domain/      pure TypeScript: types, graph rules, reducer, previews, search, persistence
  state/       SkillTreeProvider (useReducer + Context), the action layer, delayed saving
  keyboard/    every key defined once, shortcuts, the order Escape dismisses things in
  feedback/    events → announcements, toasts, animations, sounds
  theme/       tokens, light and dark themes, contrast checks
  components/  the editor, canvas, nodes, edges, dialogs, tooltips
```

- **The rules don't depend on React.** Cycles, status and cascades are pure functions in `src/domain/`, tested on their own.
- **Status is worked out, never stored.** Only `unlocked` is saved, so a skill's status can't disagree with the tree.
- **React Flow only draws.** Its nodes and edges are rebuilt from the tree, and every change goes back through the reducer.
- **One path for every change.** The action layer checks an action, runs the reducer and reports an event. Announcements, toasts, animations and sounds are all built from that event, so they always agree.

## Accessibility

- Everything works with a keyboard: a skip link, Tab in reading order, and focus moved to where it makes sense after each action.
- Each skill is named with its status and described with its details, progress and what acting on it would do. Changes are announced.
- Single-key shortcuts can be turned off (WCAG 2.1.4), and every drag has an alternative in the skill form (2.5.7).
- Every color pair in both themes is checked against WCAG AA in the tests. Motion follows the reduced motion setting.

## Testing

Tests cover the domain rules (with a seeded randomized test that checks no cycle or impossible state ever appears), the action layer, the keyboard module, feedback, each component, the editor end to end in both modes, and accessibility with axe.

They run in jsdom, which has no layout. Dragging, the floating layout and where the view ends up are checked by hand in Chromium and Firefox; the maths underneath is unit tested.

## Development

- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org/). Husky runs ESLint and Prettier on staged files and checks each message.
- **CI** (GitHub Actions) checks formatting, lint, types, tests and the build on every pull request.
- **Branches:** one per milestone, merged with **Rebase and merge**. The [CHANGELOG](CHANGELOG.md) links each milestone's pull request.
- **Review happens before the push.** Commits are reviewed locally, and changes are folded into the commit they belong to, so each one builds and passes the tests and there are no "fix" commits. Only unpushed commits are rewritten. A pull request is opened once its commits are final, so on GitHub it gets a last look and CI, and is merged soon after.
- Milestones 11 to 14 were built together and then split into commits by topic, each checked on its own, which is why their commit times are close together.

## AI tool usage

Built with Claude Code (Anthropic's Claude). It was used for:

- planning and design discussion
- writing code, tests and documentation
- checking behaviour in the browser

Changes reviewed before push (see [Development](#development)).
