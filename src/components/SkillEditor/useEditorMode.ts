import { useCallback, useState } from 'react';
import { readSettings, writeSettings } from '../../settings/settingsStorage';

/**
 * What a click on a skill means:
 *
 * - `edit`: building the tree. A click selects the skill; skills can be moved, connected,
 *   edited and deleted.
 * - `play`: using the tree. A click unlocks or re-locks the skill, and nothing about the
 *   tree's shape can change by accident.
 */
export type EditorMode = 'edit' | 'play';

export const EDITOR_MODES: readonly { value: EditorMode; label: string }[] = [
  { value: 'edit', label: 'Edit' },
  { value: 'play', label: 'Play' },
];

function isEditorMode(value: unknown): value is EditorMode {
  return value === 'edit' || value === 'play';
}

/**
 * The editor's mode, saved with the settings. Without a saved mode it starts in Play when
 * there is a tree to use, and in Edit when the tree is empty and there is one to build.
 */
export function useEditorMode(treeIsEmpty: boolean): [EditorMode, (mode: EditorMode) => void] {
  const [mode, setModeState] = useState<EditorMode>(() => {
    const { mode: saved } = readSettings();
    return isEditorMode(saved) ? saved : treeIsEmpty ? 'edit' : 'play';
  });
  const setMode = useCallback((next: EditorMode) => {
    setModeState(next);
    writeSettings({ mode: next });
  }, []);
  return [mode, setMode];
}
