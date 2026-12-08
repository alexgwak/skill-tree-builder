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

/** The bar across the top: the app's name, progress, search, and actions on the whole tree. */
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
          &nbsp;of {total} {total === 1 ? 'skill' : 'skills'} unlocked
        </p>
      )}
      {search}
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
