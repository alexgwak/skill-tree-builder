import { createContext } from 'react';
import type { TreeState } from '../domain/types';
import type { FeedbackEvent } from './events';

/** Reports an event; `tree` is the tree after it, to look up the skills' names. */
export type ReportFeedback = (event: FeedbackEvent, tree: TreeState) => void;

export const FeedbackContext = createContext<ReportFeedback | null>(null);
