import { Button } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import styles from './Toolbar.module.css';

interface ToolbarProps {
  onAddSkill: () => void;
}

/** The bar across the top: the app's name and the actions that apply to the whole tree. */
export function Toolbar({ onAddSkill }: ToolbarProps) {
  return (
    <header className={styles.toolbar}>
      <h1 className={styles.title}>Skill Tree Builder</h1>
      <div className={styles.actions}>
        <Button variant="primary" onClick={onAddSkill}>
          <Icon name="plus" />
          Add skill
        </Button>
      </div>
    </header>
  );
}
