import { describe, expect, it } from 'vitest';
import { buildTree } from '../../test/treeBuilders';
import {
  COST_MAX,
  DESCRIPTION_MAX_LENGTH,
  getInitialValues,
  getPrerequisiteOptions,
  NAME_MAX_LENGTH,
  toSkillFormResult,
  validateSkillForm,
  type SkillFormValues,
} from './skillFormValues';

// a → b → c, and d on its own.
const tree = buildTree({
  skills: ['a', 'b', 'c', 'd'],
  edges: [
    ['a', 'b'],
    ['b', 'c'],
  ],
});

const values = (changes: Partial<SkillFormValues>): SkillFormValues => ({
  name: 'Skill X',
  description: '',
  cost: '',
  prerequisiteIds: [],
  ...changes,
});

describe('getInitialValues', () => {
  it('starts empty for a new skill', () => {
    expect(getInitialValues(tree)).toEqual(values({ name: '' }));
  });

  it("starts from an existing skill's values and prerequisites", () => {
    const skill = { ...tree.skills.b!, description: 'Second', cost: 3 };
    expect(getInitialValues(tree, skill)).toEqual({
      name: 'b',
      description: 'Second',
      cost: '3',
      prerequisiteIds: ['a'],
    });
  });
});

describe('validateSkillForm', () => {
  it('accepts valid values', () => {
    expect(validateSkillForm(values({ cost: '0' }), tree)).toEqual({});
    expect(validateSkillForm(values({ cost: String(COST_MAX) }), tree)).toEqual({});
  });

  it.each([
    ['an empty name', { name: '   ' }, 'Enter a name.'],
    ['a long name', { name: 'x'.repeat(NAME_MAX_LENGTH + 1) }, 'Use 60 characters or fewer.'],
    ['a name another skill has', { name: ' A ' }, 'Another skill already has this name.'],
  ])('rejects %s', (_case, changes, message) => {
    expect(validateSkillForm(values(changes), tree).name).toBe(message);
  });

  it('lets a skill keep its own name', () => {
    expect(validateSkillForm(values({ name: 'a' }), tree, 'a')).toEqual({});
  });

  it('rejects a long description', () => {
    const description = 'x'.repeat(DESCRIPTION_MAX_LENGTH + 1);
    expect(validateSkillForm(values({ description }), tree).description).toBe(
      'Use 500 characters or fewer.',
    );
  });

  it.each(['-1', '1.5', 'two', String(COST_MAX + 1)])('rejects the cost "%s"', (cost) => {
    expect(validateSkillForm(values({ cost }), tree).cost).toBe(
      'Enter a whole number from 0 to 999, or leave it empty.',
    );
  });
});

describe('toSkillFormResult', () => {
  it('trims text and turns the cost into a number', () => {
    expect(
      toSkillFormResult(
        values({ name: ' Skill X ', description: ' First ', cost: ' 4 ', prerequisiteIds: ['a'] }),
      ),
    ).toEqual({ name: 'Skill X', description: 'First', cost: 4, prerequisiteIds: ['a'] });
  });

  it('leaves out blank optional fields', () => {
    expect(toSkillFormResult(values({ description: '  ', cost: ' ' }))).toEqual({
      name: 'Skill X',
      prerequisiteIds: [],
    });
  });
});

describe('getPrerequisiteOptions', () => {
  it('offers every skill for a new skill, sorted by name, with none blocked', () => {
    const named = buildTree({ skills: ['Skill 10', 'Skill 2', 'Skill 1'] });
    expect(getPrerequisiteOptions(named)).toEqual([
      { id: 'Skill 1', name: 'Skill 1', blocked: false },
      { id: 'Skill 2', name: 'Skill 2', blocked: false },
      { id: 'Skill 10', name: 'Skill 10', blocked: false },
    ]);
  });

  it('leaves out the skill itself and blocks skills that already depend on it', () => {
    expect(getPrerequisiteOptions(tree, 'a')).toEqual([
      { id: 'b', name: 'b', blocked: true },
      { id: 'c', name: 'c', blocked: true },
      { id: 'd', name: 'd', blocked: false },
    ]);
  });
});
