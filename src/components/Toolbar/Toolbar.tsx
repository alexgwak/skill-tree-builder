import type { ReactNode, Ref } from 'react';
import { Button } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import { SettingsMenu } from '../SettingsMenu/SettingsMenu';
import styles from './Toolbar.module.css';

interface ToolbarProps {
  onAddSkill: () => void;
  /** Lets the editor move focus to Add skill, such as after deleting the last skill. */
  addSkillRef?: Ref<HTMLButtonElement>;
  /** How many skills are unlocked, out of how many. */
  progress: { unlocked: number; total: number };
  /** The search field, shown before the actions. */
  search?: ReactNode;
}

/**
 * The bar across the top: the app's name, progress, search, and actions on the whole tree.
 * On small screens it takes two rows: the name and actions, then progress and search.
 */
export function Toolbar({ onAddSkill, addSkillRef, progress, search }: ToolbarProps) {
  const { unlocked, total } = progress;
  const complete = total > 0 && unlocked === total;
  return (
    <header className={styles.toolbar}>
      <h1 className={styles.title}>Skill Tree Builder</h1>
      {total > 0 && (
        // Not a live region: every unlock is already announced.
        <p className={styles.progress} data-complete={complete || undefined}>
          {complete && <Icon name="check" />}
          {/* A new element for each count, so its tick animation plays every time. */}
          <span key={unlocked} className={styles.count}>
            {unlocked}
          </span>
          {/* Small screens show "2 of 5 unlocked"; screen readers always hear the noun. */}
          <span>
            &nbsp;of {total}{' '}
            <span className="visually-hidden-small">{total === 1 ? 'skill' : 'skills'} </span>
            unlocked
          </span>
        </p>
      )}
      {search && <div className={styles.search}>{search}</div>}
      <div className={styles.actions}>
        <Button ref={addSkillRef} variant="primary" onClick={onAddSkill}>
          <Icon name="plus" />
          Add skill
        </Button>
        <SettingsMenu />
      </div>
    </header>
  );
}
