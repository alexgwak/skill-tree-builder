import { type CSSProperties, useCallback, useId, useRef, useState } from 'react';
import { getRelockCascade, getStatus } from '../../domain/graph';
import type { PreviewIntent } from '../../domain/preview';
import type { SkillId } from '../../domain/types';
import { ToastOutlet } from '../../feedback/Toasts';
import { setCheatSheetPinned, useCheatSheetPinned } from '../../keyboard/cheatSheetSettings';
import { useEscapeLayer } from '../../keyboard/escapeStack';
import { useShortcut } from '../../keyboard/useShortcut';
import { useSkillTree } from '../../state/useSkillTree';
import { useSkillTreeActions } from '../../state/useSkillTreeActions';
import { ConfirmDialog } from '../Dialog/ConfirmDialog';
import { KeyboardCheatSheet } from '../KeyboardCheatSheet/KeyboardCheatSheet';
import { SkillCanvas, type PreviewSource } from '../SkillCanvas/SkillCanvas';
import { useCanvasNavigation } from '../SkillCanvas/useCanvasNavigation';
import { SkillForm } from '../SkillForm/SkillForm';
import type { SkillFormResult } from '../SkillForm/skillFormValues';
import { SearchBar } from '../SearchBar/SearchBar';
import { Toolbar } from '../Toolbar/Toolbar';
import { findNeighbor } from './neighbor';
import { placeNewSkill } from './placement';
import styles from './SkillEditor.module.css';
import { usePreview } from './usePreview';
import { useSkillSearch } from './useSkillSearch';
import { useEditorMode, type EditorMode } from './useEditorMode';
import { useViewInsets } from './useViewInsets';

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

/**
 * The editing screen: the canvas, with the toolbar floating over it, and dialogs. It owns the editor's UI state: the mode (Edit or Play), which is saved, and the
 * selected skill, the open dialog, the previewed action and the search, which aren't.
 * Must be used inside a `ReactFlowProvider`, so the toolbar and dialogs can move the canvas.
 */
export function SkillEditor() {
  const tree = useSkillTree();
  const actions = useSkillTreeActions();
  const [selectedId, setSelectedId] = useState<SkillId | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [mode, setEditorMode] = useEditorMode(Object.keys(tree.skills).length === 0);
  // Only Edit mode has a selection: leaving it lets go of the selected skill.
  const setMode = (next: EditorMode) => {
    setEditorMode(next);
    if (next === 'play') {
      setSelectedId(null);
    }
  };
  // What the floating toolbar covers, so the canvas moves skills into the part left visible.
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const viewInsets = useViewInsets(editorRef, viewRef);
  const { getViewCenter, revealSkill, fitSkills } = useCanvasNavigation(viewInsets);
  const addSkillRef = useRef<HTMLButtonElement>(null);
  const search = useSkillSearch(tree);
  const mainId = useId();
  // Escape deselects the selected skill. Selecting another skill counts as new.
  useEscapeLayer(
    selectedId !== null,
    () => {
      setSelectedId(null);
      // Left focused, the skill would look selected still, with its focus ring.
      if (document.activeElement?.closest('.react-flow__node')) {
        (document.activeElement as HTMLElement).blur();
      }
    },
    selectedId,
  );
  const cheatSheetPinned = useCheatSheetPinned();
  useShortcut('cheatSheet', () => setCheatSheetPinned(!cheatSheetPinned));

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

  // Stable, so asking doesn't re-render every skill on the canvas.
  const requestEdit = useCallback((id: SkillId) => setDialog({ type: 'edit', id }), []);
  const requestDelete = useCallback((id: SkillId) => setDialog({ type: 'delete', id }), []);

  /** Adds the skill (see `placeNewSkill` for where), then selects it and moves focus to it. */
  const createSkill = ({ prerequisiteIds, ...details }: SkillFormResult) => {
    const position = placeNewSkill(tree, prerequisiteIds, getViewCenter());
    const id = actions.addSkill({ ...details, position }, prerequisiteIds);
    setDialog(null);
    setSelectedId(id);
    revealSkill(id);
  };

  /**
   * Saves the form's changes. Blank optional fields are written as `undefined`, so
   * clearing a field removes it.
   */
  const editSkill = (
    id: SkillId,
    { prerequisiteIds, name, description, cost }: SkillFormResult,
  ) => {
    actions.editSkill(id, { name, description, cost }, prerequisiteIds);
    setDialog(null);
  };

  /**
   * A skill's main action: unlocks an available skill, and re-locks an unlocked one. If
   * re-locking would also re-lock skills that depend on it, a dialog lists them first.
   * A locked skill can't be unlocked yet: the user is told what it needs, and its preview
   * stays to show it.
   */
  const activateSkill = (id: SkillId) => {
    if (!Object.hasOwn(tree.skills, id)) {
      return;
    }
    const status = getStatus(tree, id);
    if (status === 'locked') {
      actions.unlockSkill(id);
    } else if (status === 'available') {
      actions.unlockSkill(id);
      dismissPreview();
    } else if (getRelockCascade(tree, id).length > 1) {
      setDialog({ type: 'relock', id });
    } else {
      actions.relockSkill(id);
      dismissPreview();
    }
  };

  const relockSkill = (id: SkillId) => {
    actions.relockSkill(id);
    setDialog(null);
    dismissPreview();
  };

  /** Moves the view and keyboard focus to a skill, and in Edit mode selects it. */
  const selectSkill = (id: SkillId) => {
    if (mode === 'edit') {
      setSelectedId(id);
    }
    revealSkill(id);
  };

  /** Turning on "Show matches only" also fits the view to what is left. */
  const setShowMatchesOnly = (show: boolean) => {
    search.setShowMatchesOnly(show);
    if (show && search.result) {
      const { skills } = search.result;
      fitSkills(Object.keys(skills).filter((id) => skills[id] !== 'dimmed'));
    }
  };

  /** Enter in the search field: selects the first match and moves focus to it. */
  const goToFirstMatch = () => {
    const id = search.firstMatch();
    if (id) {
      selectSkill(id);
    }
  };

  /**
   * Deletes the skill and its connections, then selects a neighboring skill and moves focus
   * to it, or to Add skill if the tree is now empty.
   */
  const deleteSkill = (id: SkillId) => {
    const neighbor = findNeighbor(tree, id);
    actions.deleteSkill(id);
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

  // The same insets for the stylesheets: toasts and the zoom controls stay in view too.
  const insetVariables = {
    '--view-top': `${viewInsets.top}px`,
    '--view-right': `${viewInsets.right}px`,
    '--view-bottom': `${viewInsets.bottom}px`,
    '--view-left': `${viewInsets.left}px`,
  } as CSSProperties;

  return (
    <div ref={editorRef} className={styles.editor} style={insetVariables}>
      {/* The first stop for Tab: past the toolbar, straight to the skills. */}
      <a href={`#${mainId}`} className={styles.skipLink}>
        Skip to skill tree
      </a>
      <Toolbar
        // Adding a skill is editing, so it also switches to Edit mode.
        onAddSkill={() => {
          setMode('edit');
          setDialog({ type: 'create' });
        }}
        mode={mode}
        onModeChange={setMode}
        addSkillRef={addSkillRef}
        notices={<ToastOutlet />}
        search={
          <SearchBar
            query={search.query}
            onQueryChange={search.setQuery}
            matchCount={search.result?.matches.length ?? null}
            onSubmit={goToFirstMatch}
            showMatchesOnly={search.showMatchesOnly}
            onShowMatchesOnlyChange={setShowMatchesOnly}
          />
        }
      />
      <main id={mainId} className={styles.main} tabIndex={-1}>
        <SkillCanvas
          selectedId={selectedId}
          onSelectedIdChange={setSelectedId}
          mode={mode}
          onActivate={activateSkill}
          onEditRequest={requestEdit}
          preview={preview}
          onPreview={requestPreview}
          onPreviewDismiss={dismissPreview}
          onDeleteRequest={requestDelete}
          search={search.result}
          showMatchesOnly={search.showMatchesOnly}
          viewInsets={viewInsets}
        />
      </main>
      {/* Heard by screen readers when the mode changes, however it was changed. */}
      <p className="visually-hidden" aria-live="polite">
        {mode === 'edit' ? 'Edit mode' : 'Play mode'}
      </p>
      {cheatSheetPinned && (
        <KeyboardCheatSheet onUnpin={() => setCheatSheetPinned(false)} mode={mode} />
      )}
      {/* Empty: marks the part of the canvas the panels leave visible, for measuring. */}
      <div ref={viewRef} className={styles.view} />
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
