import type { ReactNode, Ref } from 'react';
import { Button } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import { SettingsMenu } from '../SettingsMenu/SettingsMenu';
import { Tooltip } from '../Tooltip/Tooltip';
import styles from './Toolbar.module.css';

interface ToolbarProps {
  onAddSkill: () => void;
  /** Lets the editor move focus to Add skill, such as after deleting the last skill. */
  addSkillRef?: Ref<HTMLButtonElement>;
  /** The search field, shown before the actions. */
  search?: ReactNode;
  /** Short messages, such as toasts, shown just under the bar and as wide as it. */
  notices?: ReactNode;
}

/**
 * The bar across the top: search, and actions on the whole tree. The app's name is its
 * heading for screen readers, but isn't shown.
 */
export function Toolbar({ onAddSkill, addSkillRef, search, notices }: ToolbarProps) {
  return (
    <header className={styles.toolbar}>
      <h1 className="visually-hidden">Skill Tree Builder</h1>
      {search && <div className={styles.search}>{search}</div>}
      <div className={styles.actions}>
        <Tooltip label="Add skill">
          <Button
            ref={addSkillRef}
            variant="primary"
            iconOnly
            aria-label="Add skill"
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
