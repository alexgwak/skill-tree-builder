import { useState } from 'react';
import { treeActions } from '../../domain/actions';
import type { SkillId } from '../../domain/types';
import { useSkillTree, useSkillTreeDispatch } from '../../state/useSkillTree';
import { SkillCanvas } from '../SkillCanvas/SkillCanvas';
import { useCanvasNavigation } from '../SkillCanvas/useCanvasNavigation';
import { SkillForm } from '../SkillForm/SkillForm';
import type { SkillFormResult } from '../SkillForm/skillFormValues';
import { Toolbar } from '../Toolbar/Toolbar';
import { placeNewSkill } from './placement';
import styles from './SkillEditor.module.css';

/** Which dialog is open, if any. */
type DialogState = { type: 'create' } | null;

/**
 * The editing screen: toolbar, canvas and dialogs. It owns the editor's UI state, which
 * isn't saved: the selected skill and the open dialog. Must be used inside a
 * `ReactFlowProvider`, so the toolbar and dialogs can move the canvas.
 */
export function SkillEditor() {
  const tree = useSkillTree();
  const dispatch = useSkillTreeDispatch();
  const [selectedId, setSelectedId] = useState<SkillId | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const { getViewCenter, revealSkill } = useCanvasNavigation();

  /** Adds the skill (see `placeNewSkill` for where), then selects it and moves focus to it. */
  const createSkill = ({ prerequisiteIds, ...details }: SkillFormResult) => {
    const position = placeNewSkill(tree, prerequisiteIds, getViewCenter());
    const action = treeActions.addSkill({ ...details, position }, prerequisiteIds);
    dispatch(action);
    setDialog(null);
    setSelectedId(action.skill.id);
    revealSkill(action.skill.id);
  };

  return (
    <div className={styles.editor}>
      <Toolbar onAddSkill={() => setDialog({ type: 'create' })} />
      <main className={styles.main}>
        <SkillCanvas selectedId={selectedId} onSelectedIdChange={setSelectedId} />
      </main>
      {dialog?.type === 'create' && (
        <SkillForm tree={tree} onSubmit={createSkill} onCancel={() => setDialog(null)} />
      )}
    </div>
  );
}
