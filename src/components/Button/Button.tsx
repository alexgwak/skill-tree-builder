import type { ComponentPropsWithRef } from 'react';
import styles from './Button.module.css';

type ButtonProps = ComponentPropsWithRef<'button'> & {
  /** `primary` for the main action on screen, `danger` for actions that delete things. */
  variant?: 'primary' | 'secondary' | 'danger';
  /**
   * The button shows only an icon, so it is square. Give it an `aria-label`, and wrap it
   * in a `Tooltip`.
   */
  iconOnly?: boolean;
};

/** A button. Defaults to `type="button"`, so it never submits a form by accident. */
export function Button({
  variant = 'secondary',
  type = 'button',
  iconOnly = false,
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={className ? `${styles.button} ${className}` : styles.button}
      data-variant={variant}
      data-icon-only={iconOnly || undefined}
      {...props}
    />
  );
}
