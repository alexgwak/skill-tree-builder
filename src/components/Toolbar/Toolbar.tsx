import { useId, type ReactNode, type Ref } from 'react';
import { useShortcut } from '../../keyboard/useShortcut';
import { Button } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import { SegmentedControl } from '../SegmentedControl/SegmentedControl';
import { SettingsMenu } from '../SettingsMenu/SettingsMenu';
import { EDITOR_MODES, type EditorMode } from '../SkillEditor/useEditorMode';
import { Tooltip } from '../Tooltip/Tooltip';
import styles from './Toolbar.module.css';

interface ToolbarProps {
  onAddSkill: () => void;
  /** Lets the editor move focus to Add skill, such as after deleting the last skill. */
  addSkillRef?: Ref<HTMLButtonElement>;
  mode: EditorMode;
  onModeChange: (mode: EditorMode) => void;
  /** The search field, shown before the actions. */
  search?: ReactNode;
  /** Short messages, such as toasts, shown just under the bar and as wide as it. */
  notices?: ReactNode;
}

/**
 * The bar across the top: the mode switch, search, and actions on the whole tree. The app's
 * name is its heading for screen readers, but isn't shown.
 */
export function Toolbar({
  onAddSkill,
  addSkillRef,
  mode,
  onModeChange,
  search,
  notices,
}: ToolbarProps) {
  const modeName = useId();
  const modeKey = useShortcut('mode', () => onModeChange(mode === 'edit' ? 'play' : 'edit'));
  const addSkillKey = useShortcut('addSkill', onAddSkill);
  return (
    <header className={styles.toolbar}>
      <h1 className="visually-hidden">Skill Tree Builder</h1>
      <Tooltip label="Mode" shortcut={modeKey}>
        <SegmentedControl
          name={modeName}
          aria-label="Mode"
          aria-keyshortcuts={modeKey}
          options={EDITOR_MODES}
          value={mode}
          onChange={onModeChange}
        />
      </Tooltip>
      {search && <div className={styles.search}>{search}</div>}
      <div className={styles.actions}>
        <Tooltip label="Add skill" shortcut={addSkillKey}>
          <Button
            ref={addSkillRef}
            variant="primary"
            iconOnly
            aria-label="Add skill"
            aria-keyshortcuts={addSkillKey}
            onClick={onAddSkill}
          >
            <Icon name="plus" size={18} />
          </Button>
        </Tooltip>
        <SettingsMenu />
      </div>
      {notices}
    </header>
  );
}
