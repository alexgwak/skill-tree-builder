import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';
import type { SkillStatus } from '../../domain/types';
import { Icon } from '../Icon/Icon';
import { STATUS_ICONS, STATUS_LABELS } from '../statusDisplay';
import { EnsureTooltipProvider } from '../Tooltip/Tooltip';
import styles from './SkillDetailsCard.module.css';

interface SkillDetailsCardProps {
  open: boolean;
  /** The card was dismissed with Escape. */
  onDismiss: () => void;
  name: string;
  status: SkillStatus;
  description?: string | undefined;
  cost?: number | undefined;
  /** For a locked skill, what it needs first. */
  requirement?: string | undefined;
  /** The skill's own element, which the card is placed beside. */
  children: ReactNode;
}

/**
 * A skill's details in a card beside it, for reading while using the tree: its status,
 * description and cost, and what a locked skill needs. Whether it shows is up to the
 * canvas, which knows what the pointer, the keyboard and touch are doing.
 *
 * It is built on the tooltip parts for what they bring: it stays on screen when the skill
 * is near an edge, follows the skill as the canvas moves, and closes on Escape. Screen
 * readers get the same details through the skill's own description, so the card itself is
 * for sighted users.
 */
export function SkillDetailsCard({
  open,
  onDismiss,
  name,
  status,
  description,
  cost,
  requirement,
  children,
}: SkillDetailsCardProps) {
  // Beside the skill where there is room. A small screen has none, so there it goes above
  // the skill, clear of the finger that asked for it.
  const narrow =
    open &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(max-width: 48rem)').matches;

  return (
    <EnsureTooltipProvider>
      {/*
        Whether it is open is decided by the canvas alone. The tooltip parts would also
        close it on any press or click on the skill, which is how touch asks for it.
      */}
      <TooltipPrimitive.Root open={open}>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={narrow ? 'top' : 'right'}
            align={narrow ? 'center' : 'start'}
            sideOffset={12}
            collisionPadding={12}
            className={styles.card}
            onEscapeKeyDown={onDismiss}
          >
            <p className={styles.name}>{name}</p>
            <p className={styles.status} data-status={status}>
              <Icon name={STATUS_ICONS[status]} size={14} />
              {STATUS_LABELS[status]}
            </p>
            {description && <p className={styles.description}>{description}</p>}
            {requirement && <p className={styles.requirement}>{requirement}</p>}
            {cost !== undefined && (
              <p className={styles.cost}>
                <span>Cost</span> {cost}
              </p>
            )}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </EnsureTooltipProvider>
  );
}
