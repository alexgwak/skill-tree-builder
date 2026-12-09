import { createContext } from 'react';
import type { PreviewIntent } from '../../domain/preview';
import type { SkillId } from '../../domain/types';
import type { PreviewSource } from '../SkillCanvas/SkillCanvas';
import type { EditorMode } from '../SkillEditor/useEditorMode';

/**
 * What every skill node needs from the canvas beyond its own data: the mode, which skill's
 * details are showing, and how to ask for an edit or a delete. A context, because React
 * Flow renders the nodes itself and only passes them their data.
 */
export interface SkillNodeContextValue {
  mode: EditorMode;
  /** In Play mode, the skill whose details card is showing, if any. */
  detailsId: SkillId | null;
  /** The details card was dismissed, such as with Escape. */
  onDismissDetails: () => void;
  onEdit: (id: SkillId) => void;
  onDelete: (id: SkillId) => void;
  /** The pointer or focus moved onto one of a skill's buttons (`intent`), or off it. */
  onPreview: (source: PreviewSource, intent: PreviewIntent | null) => void;
}

export const SkillNodeContext = createContext<SkillNodeContextValue>({
  mode: 'play',
  detailsId: null,
  onDismissDetails: () => {},
  onEdit: () => {},
  onDelete: () => {},
  onPreview: () => {},
});
