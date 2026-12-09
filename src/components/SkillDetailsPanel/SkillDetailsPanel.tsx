import { useId, useState } from 'react';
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
import type { EditorMode } from '../SkillEditor/useEditorMode';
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
  /** Edit and Delete are offered only in Edit mode. Unlocking is offered in both. */
  mode: EditorMode;
}

/**
 * Everything about the selected skill, and the actions for it. Related skills are buttons,
 * so the tree can be explored from here with the keyboard alone. With no skill selected
 * there is nothing to show, so the panel isn't there at all.
 *
 * On small screens the panel is a sheet along the bottom of the screen, which can be
 * collapsed to its heading to give the canvas more room. Selecting another skill opens it
 * again. On larger screens there is room for both, so it can't be collapsed.
 */
export function SkillDetailsPanel({
  tree,
  selectedId,
  onSelectSkill,
  onActivate,
  onPreview,
  onEdit,
  onDelete,
  mode,
}: SkillDetailsPanelProps) {
  const headingId = useId();
  const bodyId = useId();
  // The skill the sheet was collapsed on, so selecting another one opens it again.
  const [collapsedId, setCollapsedId] = useState<SkillId | null>(null);
  const skill = selectedId ? tree.skills[selectedId] : undefined;

  if (!skill) {
    return null;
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

  const collapsed = collapsedId === skill.id;

  return (
    <aside
      className={styles.panel}
      aria-labelledby={headingId}
      data-collapsed={collapsed || undefined}
    >
      <div className={styles.header}>
        <h2 id={headingId} className={styles.heading}>
          {skill.name}
        </h2>
        {/* Shown only on small screens, where the panel is a sheet. */}
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          onClick={() => setCollapsedId(collapsed ? null : skill.id)}
        >
          Details
          <Icon name="chevron" className={styles.chevron} />
        </button>
      </div>
      <div id={bodyId} className={styles.body}>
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
        {mode === 'edit' && (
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
        )}
      </div>
    </aside>
  );
}
