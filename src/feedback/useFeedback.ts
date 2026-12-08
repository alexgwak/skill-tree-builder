import { useContext } from 'react';
import {
  ActiveEffectsContext,
  FeedbackContext,
  FeedbackSettingsContext,
  ToastsContext,
  type ActiveEffects,
  type FeedbackSettingsValue,
  type ReportFeedback,
  type ToastsValue,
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

/** The sound and haptics settings. Must be used inside a `FeedbackProvider`. */
export function useFeedbackSettings(): FeedbackSettingsValue {
  const value = useContext(FeedbackSettingsContext);
  if (!value) {
    throw new Error('useFeedbackSettings must be used inside a FeedbackProvider');
  }
  return value;
}

/** The toasts to show, and a way to close them. None outside a `FeedbackProvider`. */
export function useToasts(): ToastsValue {
  return useContext(ToastsContext);
}
