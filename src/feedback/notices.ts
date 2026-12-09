import type { SkillId, TreeState } from '../domain/types';
import { formatSkillNames } from '../components/formatList';
import type { FeedbackEvent, RequirementRelock } from './events';

/** How a notice reads: its icon and color, and whether screen readers hear it at once. */
export type Tone = 'info' | 'success' | 'warning' | 'error';

/** What to tell the user about an event. */
export interface Notice {
  message: string;
  /** `error` is announced straight away, interrupting; the others wait for a pause. */
  tone: Tone;
  /**
   * Also show the message as a toast, for news the canvas alone doesn't explain, such as
   * a refused action. Every notice is announced to screen readers either way.
   */
  toast: boolean;
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/** "b was re-locked: a is now required." */
function describeRelock(tree: TreeState, { relocked, required }: RequirementRelock): string {
  const [first = '', ...after] = relocked;
  const subject =
    after.length === 0
      ? `${formatSkillNames(tree, [first])} was`
      : `${formatSkillNames(tree, [first])} and ${after.length} ${plural(after.length, 'skill that depends', 'skills that depend')} on it were`;
  return `${subject} re-locked: ${formatSkillNames(tree, required)} ${plural(required.length, 'is', 'are')} now required.`;
}

const isComplete = (tree: TreeState) => Object.values(tree.skills).every((skill) => skill.unlocked);

/** The notice for an event. `tree` is the tree after the event, to look up names. */
export function describeEvent(tree: TreeState, event: FeedbackEvent): Notice {
  const name = (id: SkillId) => formatSkillNames(tree, [id]);
  const status = (message: string): Notice => ({ message, tone: 'info', toast: false });

  switch (event.type) {
    case 'skill/created':
      return status(`Added ${name(event.id)}.`);
    case 'skill/edited':
      return event.relock
        ? { message: describeRelock(tree, event.relock), tone: 'warning', toast: true }
        : status(`Saved ${name(event.id)}.`);
    case 'skill/deleted':
      return status(`Deleted ${event.name}.`);
    case 'skill/unlocked': {
      const unlocked = `Unlocked ${name(event.id)}.`;
      if (isComplete(tree)) {
        return { message: `${unlocked} Every skill is unlocked!`, tone: 'success', toast: true };
      }
      const { available } = event;
      return status(
        available.length === 0
          ? unlocked
          : `${unlocked} ${formatSkillNames(tree, available)} ${plural(available.length, 'is', 'are')} now available.`,
      );
    }
    case 'skill/relocked': {
      const [id = '', ...after] = event.ids;
      return status(
        after.length === 0
          ? `Re-locked ${name(id)}.`
          : `Re-locked ${name(id)} and ${after.length} ${plural(after.length, 'skill that depends', 'skills that depend')} on it.`,
      );
    }
    case 'prerequisite/added':
      return event.relock
        ? { message: describeRelock(tree, event.relock), tone: 'warning', toast: true }
        : status(`${name(event.source)} is now a prerequisite of ${name(event.target)}.`);
    case 'prerequisite/removed':
      return status(
        event.available
          ? `${name(event.source)} is no longer a prerequisite of ${name(event.target)}, which is now available.`
          : `${name(event.source)} is no longer a prerequisite of ${name(event.target)}.`,
      );
    case 'unlock/rejected':
      return {
        message: `${name(event.id)} is locked. Unlock ${formatSkillNames(tree, event.missing)} first.`,
        tone: 'warning',
        toast: true,
      };
    case 'connection/rejected': {
      const source = name(event.source);
      const target = name(event.target);
      return event.reason === 'cycle'
        ? {
            message: `Can’t make ${source} a prerequisite of ${target}: ${source} already depends on ${target}.`,
            tone: 'error',
            toast: true,
          }
        : {
            message: `${source} is already a prerequisite of ${target}.`,
            tone: 'info',
            toast: true,
          };
    }
    case 'search/matched':
      return status(
        event.count === 0
          ? 'No skills match.'
          : `${event.count} ${plural(event.count, 'skill matches', 'skills match')}.`,
      );
    case 'tree/load-failed':
      return {
        message: 'The saved skill tree couldn’t be read, so a new tree was started.',
        tone: 'error',
        toast: true,
      };
    case 'tree/repaired':
      return {
        message: 'Parts of the saved skill tree were invalid and have been repaired.',
        tone: 'warning',
        toast: true,
      };
    case 'tree/save-failed':
      return {
        message: 'Changes couldn’t be saved: the browser’s storage is full or blocked.',
        tone: 'error',
        toast: true,
      };
  }
}
