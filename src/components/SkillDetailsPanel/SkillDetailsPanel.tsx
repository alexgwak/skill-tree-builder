import { useId } from 'react';
import {
  getDependentIds,
  getMissingPrerequisites,
  getPrerequisiteIds,
  getStatus,
} from '../../domain/graph';
import type { PreviewIntent } from '../../domain/preview';
import type { SkillId, TreeState } from '../../domain/types';
import { Button } from '../Button/Button';
import { formatList } from '../formatList';
import { Icon } from '../Icon/Icon';
import type { PreviewSource } from '../SkillCanvas/SkillCanvas';
import { STATUS_ICONS, STATUS_LABELS } from '../statusDisplay';
import styles from './SkillDetailsPanel.module.css';

interface SkillDetailsPanelProps {
  tree: TreeState;
  selectedId: SkillId | null;
  /** Moves the selection to another skill, such as one of the listed prerequisites. */
  onSelectSkill: (id: SkillId) => void;
  /** Unlocks or re-locks the skill, the same as clicking its node. */
  onActivate: (id: SkillId) => void;
  /** The pointer or focus moved onto an action button (`intent`), or off it (`null`). */
  onPreview: (source: PreviewSource, intent: PreviewIntent | null) => void;
  onEdit: (id: SkillId) => void;
  onDelete: (id: SkillId) => void;
}

/**
 * Everything about the selected skill, and the actions for it. Related skills are buttons,
 * so the tree can be explored from here with the keyboard alone.
 */
export function SkillDetailsPanel({
  tree,
  selectedId,
  onSelectSkill,
  onActivate,
  onPreview,
  onEdit,
  onDelete,
}: SkillDetailsPanelProps) {
  const headingId = useId();
  const skill = selectedId ? tree.skills[selectedId] : undefined;

  if (!skill) {
    return (
      <aside className={styles.panel} aria-labelledby={headingId}>
        <h2 id={headingId} className={styles.heading}>
          Skill details
        </h2>
        <p className={styles.muted}>Select a skill to see its details here.</p>
      </aside>
    );
  }

  const status = getStatus(tree, skill.id);

  /** Shows what a button would do while the pointer or focus is on it. */
  const previewOn = (intent: PreviewIntent) => ({
    onMouseEnter: () => onPreview('hover', intent),
    onMouseLeave: () => onPreview('hover', null),
    onFocus: () => onPreview('focus', intent),
    onBlur: () => onPreview('focus', null),
  });

  const related = (ids: SkillId[], title: string) => (
    <section className={styles.section}>
      <h3 className={styles.subheading}>{title}</h3>
      {ids.length === 0 ? (
        <p className={styles.muted}>None</p>
      ) : (
        <ul className={styles.related}>
          {ids.map((id) => {
            const other = tree.skills[id];
            if (!other) {
              return null;
            }
            const otherStatus = getStatus(tree, id);
            return (
              <li key={id}>
                <button
                  type="button"
                  className={styles.link}
                  aria-label={`${other.name}, ${STATUS_LABELS[otherStatus]}`}
                  onClick={() => onSelectSkill(id)}
                >
                  <Icon name={STATUS_ICONS[otherStatus]} />
                  {other.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  return (
    <aside className={styles.panel} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        {skill.name}
      </h2>
      <p className={styles.status} data-status={status}>
        <Icon name={STATUS_ICONS[status]} />
        {STATUS_LABELS[status]}
      </p>
      {/* One button for both actions, so it keeps focus when its label changes. */}
      {status === 'locked' ? (
        <p className={styles.muted}>
          Unlock{' '}
          {formatList(
            getMissingPrerequisites(tree, skill.id).map((id) => tree.skills[id]?.name ?? id),
          )}{' '}
          first.
        </p>
      ) : (
        <Button
          variant={status === 'available' ? 'primary' : 'secondary'}
          className={styles.statusAction}
          onClick={() => onActivate(skill.id)}
          {...previewOn({ type: 'activate', id: skill.id })}
        >
          {status === 'available' ? 'Unlock' : 'Re-lock'}
        </Button>
      )}
      {skill.description && <p className={styles.description}>{skill.description}</p>}
      <dl className={styles.facts}>
        <dt>Cost</dt>
        <dd>{skill.cost ?? 'None'}</dd>
      </dl>
      {related(getPrerequisiteIds(tree, skill.id), 'Prerequisites')}
      {related(getDependentIds(tree, skill.id), 'Needed by')}
      <div className={styles.actions}>
        <Button onClick={() => onEdit(skill.id)}>Edit</Button>
        <Button
          variant="danger"
          onClick={() => onDelete(skill.id)}
          {...previewOn({ type: 'delete', id: skill.id })}
        >
          Delete
        </Button>
      </div>
    </aside>
  );
}
