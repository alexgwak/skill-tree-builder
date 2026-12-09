import { createContext } from 'react';
import type { PreviewIntent } from '../../domain/preview';
import type { SkillId } from '../../domain/types';
import type { PreviewSource } from '../SkillCanvas/SkillCanvas';

/**
 * What a selected connection needs from the canvas for its Delete button. A context,
 * because React Flow renders the edges itself and only passes them their data.
 */
export interface SkillEdgeContextValue {
  /** Removes the prerequisite `source → target`. */
  onDelete: (source: SkillId, target: SkillId) => void;
  /** The pointer or focus moved onto the Delete button (`intent`), or off it. */
  onPreview: (source: PreviewSource, intent: PreviewIntent | null) => void;
}

export const SkillEdgeContext = createContext<SkillEdgeContextValue>({
  onDelete: () => {},
  onPreview: () => {},
});
