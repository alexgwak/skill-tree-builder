import type { TreeState } from '../domain/types';
import type { FeedbackEvent } from './events';

/** The cues the feedback service can play, each as a sound and a vibration. */
export type Cue =
  'unlock' | 'relock' | 'cascade' | 'error' | 'create' | 'connect' | 'delete' | 'treeComplete';

/** A re-lock of one skill, or of a chain of them. */
const relockCue = (relocked: unknown[]): Cue => (relocked.length > 1 ? 'cascade' : 'relock');

/** The cue an event plays, if any. `tree` is the tree after the event. */
export function cueOf(tree: TreeState, event: FeedbackEvent): Cue | null {
  switch (event.type) {
    case 'skill/created':
      return 'create';
    case 'skill/edited':
      return event.relock ? relockCue(event.relock.relocked) : null;
    case 'skill/deleted':
      return 'delete';
    case 'skill/unlocked':
      return Object.values(tree.skills).every((skill) => skill.unlocked)
        ? 'treeComplete'
        : 'unlock';
    case 'skill/relocked':
      return relockCue(event.ids);
    case 'prerequisite/added':
      return event.relock ? relockCue(event.relock.relocked) : 'connect';
    case 'prerequisite/removed':
      return 'delete';
    case 'unlock/rejected':
    case 'connection/rejected':
    case 'tree/load-failed':
    case 'tree/save-failed':
      return 'error';
    case 'tree/repaired':
    case 'search/matched':
      return null;
  }
}
