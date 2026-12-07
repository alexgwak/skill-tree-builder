import { useState } from 'react';
import { treeActions } from '../../domain/actions';
import { getPrerequisiteIds } from '../../domain/graph';
import type { SkillId } from '../../domain/types';
import { useSkillTree, useSkillTreeDispatch } from '../../state/useSkillTree';
import { SkillCanvas } from '../SkillCanvas/SkillCanvas';
import { useCanvasNavigation } from '../SkillCanvas/useCanvasNavigation';
import { SkillDetailsPanel } from '../SkillDetailsPanel/SkillDetailsPanel';
import { SkillForm } from '../SkillForm/SkillForm';
import type { SkillFormResult } from '../SkillForm/skillFormValues';
import { Toolbar } from '../Toolbar/Toolbar';
import { placeNewSkill } from './placement';
import styles from './SkillEditor.module.css';

/** Which dialog is open, if any. */
type DialogState = { type: 'create' } | { type: 'edit'; id: SkillId } | null;

/** Whether two lists hold the same ids, in any order. */
function sameIds(a: SkillId[], b: SkillId[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

/**
 * The editing screen: toolbar, canvas, details panel and dialogs. It owns the editor's UI
 * state, which isn't saved: the selected skill and the open dialog. Must be used inside a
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

  /**
   * Saves the form's changes. Prerequisites are replaced only if they changed. Blank
   * optional fields are written as `undefined`, so clearing a field removes it.
   */
  const editSkill = (
    id: SkillId,
    { prerequisiteIds, name, description, cost }: SkillFormResult,
  ) => {
    dispatch(treeActions.updateSkill(id, { name, description, cost }));
    if (!sameIds(prerequisiteIds, getPrerequisiteIds(tree, id))) {
      dispatch(treeActions.setPrerequisites(id, prerequisiteIds));
    }
    setDialog(null);
  };

  const selectSkill = (id: SkillId) => {
    setSelectedId(id);
    revealSkill(id);
  };

  const editedSkill = dialog?.type === 'edit' ? tree.skills[dialog.id] : undefined;

  return (
    <div className={styles.editor}>
      <Toolbar onAddSkill={() => setDialog({ type: 'create' })} />
      <main className={styles.main}>
        <SkillCanvas selectedId={selectedId} onSelectedIdChange={setSelectedId} />
      </main>
      <SkillDetailsPanel
        tree={tree}
        selectedId={selectedId}
        onSelectSkill={selectSkill}
        onEdit={(id) => setDialog({ type: 'edit', id })}
      />
      {dialog?.type === 'create' && (
        <SkillForm tree={tree} onSubmit={createSkill} onCancel={() => setDialog(null)} />
      )}
      {editedSkill && (
        <SkillForm
          tree={tree}
          skill={editedSkill}
          onSubmit={(result) => editSkill(editedSkill.id, result)}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}
