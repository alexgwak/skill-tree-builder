import { prerequisiteId } from './graph';
import { TREE_VERSION, type Skill, type SkillId, type TreeState } from './types';

/** The grid the demo tree is laid out on: three columns, and a row every 140 pixels. */
const COLUMN = 220;
const ROW = 140;

/** One skill of the demo tree, placed by column and row, with the skills it needs. */
interface DemoSkill {
  id: SkillId;
  name: string;
  description: string;
  cost: number;
  column: number;
  row: number;
  needs?: SkillId[];
  unlocked?: boolean;
}

/**
 * A programmer's journey, from the basics to shipping a product. Chosen to show what the
 * app does as soon as it opens: every status (a few skills are already unlocked), a
 * branch into three paths, and skills that need two others, where two paths meet.
 */
const SKILLS: DemoSkill[] = [
  {
    id: 'coding-basics',
    name: 'Coding Basics',
    description: 'Variables, loops, functions: the building blocks of every program.',
    cost: 1,
    column: 1,
    row: 0,
    unlocked: true,
  },
  {
    id: 'html-css',
    name: 'HTML & CSS',
    description: 'Structure a page and style it, so there is something to look at.',
    cost: 1,
    column: 0,
    row: 1,
    needs: ['coding-basics'],
    unlocked: true,
  },
  {
    id: 'data-structures',
    name: 'Data Structures',
    description: 'Lists, maps and trees, and knowing which one a problem calls for.',
    cost: 2,
    column: 1,
    row: 1,
    needs: ['coding-basics'],
  },
  {
    id: 'version-control',
    name: 'Version Control',
    description: 'Track every change with Git, and work with others without overwriting them.',
    cost: 1,
    column: 2,
    row: 1,
    needs: ['coding-basics'],
    unlocked: true,
  },
  {
    id: 'javascript',
    name: 'JavaScript',
    description: 'Make pages respond: events, the DOM, and data from the network.',
    cost: 2,
    column: 0,
    row: 2,
    needs: ['html-css'],
  },
  {
    id: 'databases',
    name: 'Databases',
    description: 'Store data that outlives the program, and query it with SQL.',
    cost: 2,
    column: 1,
    row: 2,
    needs: ['data-structures'],
  },
  {
    id: 'automated-tests',
    name: 'Automated Tests',
    description: 'Tests that run on every change, so mistakes are caught before users find them.',
    cost: 2,
    column: 2,
    row: 2,
    needs: ['version-control'],
  },
  {
    id: 'frontend-apps',
    name: 'Frontend Apps',
    description: 'Build an interactive interface out of components, with a framework.',
    cost: 3,
    column: 0,
    row: 3,
    needs: ['javascript'],
  },
  {
    id: 'backend-apis',
    name: 'Backend APIs',
    description: 'A server that answers requests: it needs both a language and a place for data.',
    cost: 3,
    column: 1,
    row: 3,
    needs: ['javascript', 'databases'],
  },
  {
    id: 'ci-cd',
    name: 'CI/CD',
    description: 'Every change is tested and deployed automatically.',
    cost: 3,
    column: 2,
    row: 3,
    needs: ['automated-tests'],
  },
  {
    id: 'full-stack-app',
    name: 'Full-Stack App',
    description: 'An interface and a server working together, from the button to the database.',
    cost: 4,
    column: 0.5,
    row: 4,
    needs: ['frontend-apps', 'backend-apis'],
  },
  {
    id: 'ship-a-product',
    name: 'Ship a Product',
    description: 'Something real, in front of real users, that you can keep improving safely.',
    cost: 5,
    column: 1,
    row: 5,
    needs: ['full-stack-app', 'ci-cd'],
  },
];

function toSkill({ id, name, description, cost, column, row, unlocked }: DemoSkill): Skill {
  return {
    id,
    name,
    description,
    cost,
    // On the canvas's grid: a half column is still a whole number of grid steps.
    position: { x: Math.round((column * COLUMN) / 20) * 20, y: row * ROW },
    unlocked: unlocked ?? false,
  };
}

/** The tree the app starts with when nothing has been saved yet. */
export const DEMO_TREE: TreeState = {
  version: TREE_VERSION,
  skills: Object.fromEntries(SKILLS.map((skill) => [skill.id, toSkill(skill)])),
  prerequisites: SKILLS.flatMap(({ id, needs = [] }) =>
    needs.map((source) => ({ id: prerequisiteId(source, id), source, target: id })),
  ),
};
