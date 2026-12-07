import type { ComponentPropsWithRef } from 'react';
import styles from './Button.module.css';

type ButtonProps = ComponentPropsWithRef<'button'> & {
  /** `primary` for the main action on screen, `danger` for actions that delete things. */
  variant?: 'primary' | 'secondary' | 'danger';
};

/** A button. Defaults to `type="button"`, so it never submits a form by accident. */
export function Button({
  variant = 'secondary',
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={className ? `${styles.button} ${className}` : styles.button}
      data-variant={variant}
      {...props}
    />
  );
}
