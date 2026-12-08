import { createContext } from 'react';
import type { SkillId, TreeState } from '../domain/types';
import type { EdgeEffect, NodeEffect } from './effects';
import type { FeedbackEvent } from './events';
import type { FeedbackSettings } from './feedbackSettings';
import type { Toast } from './Toasts';

/** Reports an event; `tree` is the tree after it, to look up the skills' names. */
export type ReportFeedback = (event: FeedbackEvent, tree: TreeState) => void;

export const FeedbackContext = createContext<ReportFeedback | null>(null);

/**
 * The effects playing now. `key` tells two effects apart, so the same effect played again
 * on the same skill starts over.
 */
export interface ActiveEffects {
  nodes: Record<SkillId, { effect: NodeEffect; order: number; key: number }>;
  edges: Record<string, { effect: EdgeEffect; key: number }>;
}

export const NO_ACTIVE_EFFECTS: ActiveEffects = { nodes: {}, edges: {} };

export const ActiveEffectsContext = createContext<ActiveEffects>(NO_ACTIVE_EFFECTS);

export interface FeedbackSettingsValue {
  settings: FeedbackSettings;
  /** Applies and saves new settings. */
  setSettings: (settings: FeedbackSettings) => void;
  /** Whether this device can vibrate; the haptics setting is hidden if it can't. */
  canVibrate: boolean;
}

export const FeedbackSettingsContext = createContext<FeedbackSettingsValue | null>(null);

export interface ToastsValue {
  /** The toasts showing now, oldest first. */
  toasts: Toast[];
  dismiss: (id: number) => void;
}

export const ToastsContext = createContext<ToastsValue>({ toasts: [], dismiss: () => {} });
