import { useContext } from 'react';
import { FeedbackContext, type ReportFeedback } from './FeedbackContext';

/** Reports events to the user. Must be used inside a `FeedbackProvider`. */
export function useFeedback(): ReportFeedback {
  const report = useContext(FeedbackContext);
  if (!report) {
    throw new Error('useFeedback must be used inside a FeedbackProvider');
  }
  return report;
}
