# Skill Tree Builder

An interactive skill tree builder: add skills to a canvas, connect them with prerequisites, and unlock them as their prerequisites are met. Built with React, TypeScript and React Flow, with state held in `useReducer` and Context.

**Live demo:** https://alexgwak.github.io/skill-tree-builder/

## Getting started

Requires [Node.js](https://nodejs.org/) 22 or later.

```sh
npm install
npm start
```

Then open http://localhost:5173. The tree is saved in the browser's localStorage, so it is still there after a reload.

| Script                  | What it does                                        |
| ----------------------- | --------------------------------------------------- |
| `npm start`             | Runs the development server (same as `npm run dev`) |
| `npm run build`         | Type-checks and builds for production into `dist/`  |
| `npm run preview`       | Serves the production build                         |
| `npm test`              | Runs the tests once                                 |
| `npm run test:watch`    | Runs the tests as files change                      |
| `npm run test:coverage` | Runs the tests with a coverage report               |
| `npm run lint`          | Lints with ESLint                                   |
| `npm run typecheck`     | Type-checks with TypeScript                         |
| `npm run format`        | Formats with Prettier                               |

## Using it

Each skill is **locked** (a prerequisite isn't unlocked yet), **available** (ready to unlock) or **unlocked**. Status shows through color, an icon, a text label and the border style, never color alone.

| To                 | Mouse                                                                      | Keyboard                                                        | Touch                             |
| ------------------ | -------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------- |
| Add a skill        | **Add skill**                                                              | **Add skill**                                                   | **Add skill**                     |
| Select a skill     | Click it (which also unlocks or re-locks it)                               | Tab to it                                                       | Tap it                            |
| Unlock or re-lock  | Click it, or **Unlock** / **Re-lock** in the details panel                 | Enter or Space                                                  | Tap it again                      |
| Add a prerequisite | Drag from the prerequisite's bottom handle to the other skill's top handle | **Edit** in the details panel, then tick it under Prerequisites | Drag between handles, or **Edit** |
| Move a skill       | Drag it                                                                    | Arrow keys                                                      | Drag it                           |
| Delete a skill     | **Delete** in the details panel                                            | Delete or Backspace                                             | **Delete** in the details panel   |
| Find skills        | Type in **Search skills**; Enter goes to the first match                   | The same; Escape clears the search                              | The same                          |

- **Hover or focus before acting** to preview what an action would change: the skills it would make available, re-lock or remove.
- **Re-locking** a skill also re-locks every skill that depends on it, after a confirmation that lists them.
- **A loop is refused:** a skill can't become a prerequisite of a skill that already depends on it. The reason is shown, and the loop is highlighted.
- **Settings** has the theme (match the system, light or dark), sound with its volume, and vibration on devices that support it. Sound and vibration start off.

## Requirements

| Requirement             | How it is met                                                                                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Skill node creation     | A form with name, description and cost, with validation. A new skill is placed below its prerequisites, or in the middle of the view, clear of other skills.         |
| Connections             | Drag between handles, or choose prerequisites in the form. Connections are drawn as arrows.                                                                          |
| Navigation, interaction | Click, Enter or Space unlocks a skill whose prerequisites are unlocked. Locked skills are gray and dashed, unlocked ones green, each with an icon and a label.       |
| Persistence             | Saved to localStorage shortly after each change and loaded on start. Saved data is checked, and repaired or replaced if it is invalid.                               |
| Unit tests              | Over 400 tests with Vitest and React Testing Library, covering about 97% of lines.                                                                                   |
| Mobile and touch        | Below 768px the details panel becomes a sheet below the canvas. On touch screens the first tap selects and previews, the second acts, and targets are at least 44px. |
| Accessibility           | WCAG 2.2 AA: keyboard access to everything, managed focus, announcements, and contrast checked in tests. See [Accessibility](#accessibility).                        |
| Cycle prevention        | Checked while dragging, when connecting and in the reducer. A refused connection is explained in a toast and announced.                                              |
| Search and filter       | Matches are highlighted with the path that leads to each; the rest fades, or is hidden with **Show matches only**.                                                   |

### Additional features

- **Re-lock cascade:** re-locking takes every dependent skill with it, confirmed first. Adding a prerequisite to an unlocked skill re-locks it, with a toast saying why.
- **Consequence previews** on hover and focus, and inside the confirmation dialogs.
- **Feedback for every action:** animations for unlocking, re-locking, adding and refused actions; a progress counter that celebrates a finished tree; sounds made in code with the Web Audio API; vibration on phones.
- **Light and dark themes** from typed design tokens, with CSS cascade layers so a future skin can restyle everything without touching components.
- **Reduced motion and forced colors** (such as Windows High Contrast) are both supported.
- **Automated accessibility checks** with axe, and a seeded randomized test that runs long sequences of actions and checks that no cycle or impossible state ever appears.
- **CI** on every pull request, and deployment to GitHub Pages.

## How it works

The full design, with the reasoning behind each choice, is in [DESIGN.md](DESIGN.md).

```
src/
  domain/      pure TypeScript: types, graph rules, reducer, previews, search, persistence
  state/       SkillTreeProvider (useReducer + Context), the action layer, delayed saving
  feedback/    events → announcements, toasts, animations, sounds
  theme/       tokens, light and dark themes, contrast checks
  components/  the editor, canvas, nodes, edges, panels, dialogs
```

- **The rules don't depend on React.** Everything about the tree (cycles, status, cascades) is a pure function in `src/domain/`, tested on its own.
- **Status is worked out, never stored.** Only `unlocked` is saved; locked or available follows from the prerequisites, so it can't disagree with the tree.
- **One rule holds after every change:** an unlocked skill always has all its prerequisites unlocked. The reducer ends each action by enforcing it.
- **React Flow only draws.** Its nodes and edges are rebuilt from the tree, and every change made on the canvas goes back through the reducer.
- **One path for every change.** The action layer, `useSkillTreeActions`, checks an action, runs the reducer and reports what happened as an event. Announcements, toasts, animations and sounds are all built from that event, so they always agree.

## Accessibility

- Everything works with a keyboard. A skip link leads to the canvas, Tab moves through skills in the order they appear on screen, and focus moves to where it makes sense after each action.
- Each skill is named with its status and described with its progress and what acting on it would do, e.g. "1 of 2 prerequisites unlocked. Unlock Skill A first."
- Changes are announced through a live region; errors are announced straight away.
- Every color pair in both themes is checked against WCAG AA in the tests, including faded and preview states.
- Motion follows the reduced motion setting, and nothing flashes.

## Testing

```sh
npm test
```

- **Domain:** cycle detection, status, every reducer action, the re-lock cascade, previews, search and loading saved data, plus the randomized test.
- **Components and integration:** the editor end to end (adding, editing, connecting, unlocking, re-locking, deleting, searching), focus after each action, and keyboard paths.
- **Feedback:** messages, animations and sounds for each event, against a fake Web Audio and `vibrate`.
- **Accessibility:** axe on the rendered app in its main states, and contrast for every theme.

## Development

- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org/). Husky runs ESLint and Prettier on staged files and checks each commit message.
- **CI** (GitHub Actions) checks formatting, lint, types, tests with coverage, and the build on every pull request.
- **Branches:** one per milestone, merged through a reviewed pull request with **Rebase and merge**, so `main` keeps a linear history. The [CHANGELOG](CHANGELOG.md) links each milestone's pull request.
