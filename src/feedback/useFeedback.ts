import { useContext } from 'react';
import {
  ActiveEffectsContext,
  FeedbackContext,
  type ActiveEffects,
  type ReportFeedback,
} from './FeedbackContext';

/** Reports events to the user. Must be used inside a `FeedbackProvider`. */
export function useFeedback(): ReportFeedback {
  const report = useContext(FeedbackContext);
  if (!report) {
    throw new Error('useFeedback must be used inside a FeedbackProvider');
  }
  return report;
}

/** The animations playing now, for the canvas to show. Empty outside a `FeedbackProvider`. */
export function useActiveEffects(): ActiveEffects {
  return useContext(ActiveEffectsContext);
}
