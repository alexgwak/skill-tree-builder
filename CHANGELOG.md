# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

The first version, built in milestones. Each links to its pull request.

### Added

- **Skill trees:** skills with a name, an optional description and an optional cost, connected by prerequisites. A skill is locked, available or unlocked, and its status is worked out from the tree rather than stored. ([#14](https://github.com/alexgwak/skill-tree-builder/pull/14))
- **Cycle prevention:** a prerequisite that would create a loop is refused while it is being dragged, when it is made, and in the reducer. ([#14](https://github.com/alexgwak/skill-tree-builder/pull/14))
- **Light and dark themes** from typed design tokens, following the system setting by default, with every color pair checked against WCAG AA in the tests. ([#15](https://github.com/alexgwak/skill-tree-builder/pull/15))
- **Canvas:** the tree drawn with React Flow and saved in the browser as it changes, with invalid saved data repaired or replaced. Skills move by dragging or with the arrow keys, and connect by dragging between their handles. ([#16](https://github.com/alexgwak/skill-tree-builder/pull/16))
- **Editing:** add, edit and delete skills, choosing prerequisites in the skill form as well as by dragging, and a details panel for the selected skill. ([#17](https://github.com/alexgwak/skill-tree-builder/pull/17))
- **Unlocking and re-locking:** re-locking takes every skill that depends on it along, after a confirmation that lists them. Hovering or focusing an action previews what it would change. On touch screens the first tap selects a skill and previews, and the second acts. ([#18](https://github.com/alexgwak/skill-tree-builder/pull/18))
- **Feedback:** every change is announced to screen readers; toasts explain refused actions and unexpected changes; animations show what changed; a progress counter with a small celebration when the tree is complete. ([#19](https://github.com/alexgwak/skill-tree-builder/pull/19))
- **Sound and haptics,** made in code with the Web Audio API, both off until turned on in Settings. ([#19](https://github.com/alexgwak/skill-tree-builder/pull/19))
- **Search:** find skills by name, with the path to each match highlighted, and a filter to show only the matches. ([#20](https://github.com/alexgwak/skill-tree-builder/pull/20))
- **Small screens and touch:** the details panel becomes a collapsible sheet below the canvas, and touch targets are at least 44px. ([#21](https://github.com/alexgwak/skill-tree-builder/pull/21))
- **Accessibility:** a skip link, Tab order that follows the layout, forced colors support, and automated checks with axe. ([#21](https://github.com/alexgwak/skill-tree-builder/pull/21))
- **Tooling:** TypeScript, ESLint, Prettier, Vitest, Husky, commitlint, and CI on every pull request ([#13](https://github.com/alexgwak/skill-tree-builder/pull/13)); deployment to GitHub Pages.

[Unreleased]: https://github.com/alexgwak/skill-tree-builder/commits/main
