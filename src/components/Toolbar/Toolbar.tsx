import type { Ref } from 'react';
import { Button } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import styles from './Toolbar.module.css';

interface ToolbarProps {
  onAddSkill: () => void;
  /** Lets the editor move focus to Add skill, such as after deleting the last skill. */
  addSkillRef?: Ref<HTMLButtonElement>;
}

/** The bar across the top: the app's name and the actions that apply to the whole tree. */
export function Toolbar({ onAddSkill, addSkillRef }: ToolbarProps) {
  return (
    <header className={styles.toolbar}>
      <h1 className={styles.title}>Skill Tree Builder</h1>
      <div className={styles.actions}>
        <Button ref={addSkillRef} variant="primary" onClick={onAddSkill}>
          <Icon name="plus" />
          Add skill
        </Button>
      </div>
    </header>
  );
}
