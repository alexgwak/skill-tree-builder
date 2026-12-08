import { useCallback, useRef, useState } from 'react';
import { treeActions } from '../../domain/actions';
import { getPrerequisiteIds, getRelockCascade, getStatus } from '../../domain/graph';
import type { PreviewIntent } from '../../domain/preview';
import type { SkillId } from '../../domain/types';
import { useSkillTree, useSkillTreeDispatch } from '../../state/useSkillTree';
import { ConfirmDialog } from '../Dialog/ConfirmDialog';
import { SkillCanvas, type PreviewSource } from '../SkillCanvas/SkillCanvas';
import { useCanvasNavigation } from '../SkillCanvas/useCanvasNavigation';
import { SkillDetailsPanel } from '../SkillDetailsPanel/SkillDetailsPanel';
import { SkillForm } from '../SkillForm/SkillForm';
import type { SkillFormResult } from '../SkillForm/skillFormValues';
import { Toolbar } from '../Toolbar/Toolbar';
import { findNeighbor } from './neighbor';
import { placeNewSkill } from './placement';
import styles from './SkillEditor.module.css';
import { usePreview } from './usePreview';

/** Which dialog is open, if any. */
type DialogState =
  | { type: 'create' }
  | { type: 'edit'; id: SkillId }
  | { type: 'delete'; id: SkillId }
  | { type: 'relock'; id: SkillId }
  | null;

/** What the delete confirmation says will happen. */
function describeDeletion(name: string, connections: number): string {
  const along =
    connections === 0
      ? ''
      : `, along with its ${connections} ${connections === 1 ? 'connection' : 'connections'} to other skills`;
  return `“${name}” will be deleted${along}. This can’t be undone.`;
}

/** Whether two lists hold the same ids, in any order. */
function sameIds(a: SkillId[], b: SkillId[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

/**
 * The editing screen: toolbar, canvas, details panel and dialogs. It owns the editor's UI
 * state, which isn't saved: the selected skill, the open dialog and the previewed action.
 * Must be used inside a `ReactFlowProvider`, so the toolbar and dialogs can move the canvas.
 */
export function SkillEditor() {
  const tree = useSkillTree();
  const dispatch = useSkillTreeDispatch();
  const [selectedId, setSelectedId] = useState<SkillId | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const { getViewCenter, revealSkill } = useCanvasNavigation();
  const addSkillRef = useRef<HTMLButtonElement>(null);

  // The action to preview: the open dialog's, else what the pointer is on, else what has
  // focus. A dialog's preview shows straight away; the others after a short delay.
  const [hovered, setHovered] = useState<PreviewIntent | null>(null);
  const [focused, setFocused] = useState<PreviewIntent | null>(null);
  const dialogPreview: PreviewIntent | null =
    dialog?.type === 'relock'
      ? { type: 'activate', id: dialog.id }
      : dialog?.type === 'delete'
        ? { type: 'delete', id: dialog.id }
        : null;
  const { preview, dismiss: dismissPreview } = usePreview(
    dialogPreview ?? hovered ?? focused,
    dialogPreview !== null,
  );
  const requestPreview = useCallback((source: PreviewSource, intent: PreviewIntent | null) => {
    if (source === 'hover') {
      setHovered(intent);
    } else {
      setFocused(intent);
    }
  }, []);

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

  /**
   * A skill's main action: unlocks an available skill, and re-locks an unlocked one. If
   * re-locking would also re-lock skills that depend on it, a dialog lists them first.
   * A locked skill can't be unlocked yet; the details panel says what it needs.
   */
  const activateSkill = (id: SkillId) => {
    if (!Object.hasOwn(tree.skills, id)) {
      return;
    }
    const status = getStatus(tree, id);
    if (status === 'available') {
      dispatch(treeActions.unlockSkill(id));
      dismissPreview();
    } else if (status === 'unlocked') {
      if (getRelockCascade(tree, id).length > 1) {
        setDialog({ type: 'relock', id });
      } else {
        dispatch(treeActions.relockSkill(id));
        dismissPreview();
      }
    }
  };

  const relockSkill = (id: SkillId) => {
    dispatch(treeActions.relockSkill(id));
    setDialog(null);
    dismissPreview();
  };

  const selectSkill = (id: SkillId) => {
    setSelectedId(id);
    revealSkill(id);
  };

  /**
   * Deletes the skill and its connections, then selects a neighboring skill and moves focus
   * to it, or to Add skill if the tree is now empty.
   */
  const deleteSkill = (id: SkillId) => {
    const neighbor = findNeighbor(tree, id);
    dispatch(treeActions.deleteSkill(id));
    setDialog(null);
    setHovered(null);
    setSelectedId(neighbor);
    if (neighbor) {
      revealSkill(neighbor);
    } else {
      // After the dialog has handed focus back to whatever opened it.
      requestAnimationFrame(() => addSkillRef.current?.focus());
    }
  };

  const editedSkill = dialog?.type === 'edit' ? tree.skills[dialog.id] : undefined;
  const deletedSkill = dialog?.type === 'delete' ? tree.skills[dialog.id] : undefined;
  const relockedSkill = dialog?.type === 'relock' ? tree.skills[dialog.id] : undefined;
  // Everything the re-lock takes with it, without the skill itself.
  const alsoRelocked = relockedSkill ? getRelockCascade(tree, relockedSkill.id).slice(1) : [];
  const deletedConnections = deletedSkill
    ? tree.prerequisites.filter(
        (edge) => edge.source === deletedSkill.id || edge.target === deletedSkill.id,
      ).length
    : 0;

  return (
    <div className={styles.editor}>
      <Toolbar onAddSkill={() => setDialog({ type: 'create' })} addSkillRef={addSkillRef} />
      <main className={styles.main}>
        <SkillCanvas
          selectedId={selectedId}
          onSelectedIdChange={setSelectedId}
          onActivate={activateSkill}
          preview={preview}
          onPreview={requestPreview}
          onDeleteRequest={(id) => setDialog({ type: 'delete', id })}
        />
      </main>
      <SkillDetailsPanel
        tree={tree}
        selectedId={selectedId}
        onSelectSkill={selectSkill}
        onActivate={activateSkill}
        onPreview={requestPreview}
        onEdit={(id) => setDialog({ type: 'edit', id })}
        onDelete={(id) => setDialog({ type: 'delete', id })}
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
      {relockedSkill && (
        <ConfirmDialog
          title="Re-lock skill?"
          confirmLabel="Re-lock"
          onConfirm={() => relockSkill(relockedSkill.id)}
          onCancel={() => setDialog(null)}
        >
          <p>
            {`Re-locking “${relockedSkill.name}” will also re-lock ${alsoRelocked.length} ${
              alsoRelocked.length === 1 ? 'skill that depends' : 'skills that depend'
            } on it:`}
          </p>
          <ul className={styles.dialogList}>
            {alsoRelocked.map((id) => (
              <li key={id}>{tree.skills[id]?.name}</li>
            ))}
          </ul>
        </ConfirmDialog>
      )}
      {deletedSkill && (
        <ConfirmDialog
          title="Delete skill?"
          confirmLabel="Delete"
          danger
          onConfirm={() => deleteSkill(deletedSkill.id)}
          onCancel={() => setDialog(null)}
        >
          <p>{describeDeletion(deletedSkill.name, deletedConnections)}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
