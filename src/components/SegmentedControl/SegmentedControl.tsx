import type { ComponentPropsWithRef, Ref } from 'react';
import styles from './SegmentedControl.module.css';

interface SegmentedControlProps<Value extends string> extends Omit<
  ComponentPropsWithRef<'div'>,
  'onChange'
> {
  /** Shared by the radio buttons, so the arrow keys move between them. */
  name: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
  /** The chosen option's radio button, such as to focus it. */
  chosenRef?: Ref<HTMLInputElement>;
}

/**
 * A choice between a few options, drawn as one control with a segment for each. They are
 * radio buttons underneath, so they work with the keyboard and screen readers as radio
 * buttons do. Name the group with `aria-label` or `aria-labelledby`.
 */
export function SegmentedControl<Value extends string>({
  name,
  options,
  value,
  onChange,
  chosenRef,
  className,
  ...props
}: SegmentedControlProps<Value>) {
  return (
    <div
      role="radiogroup"
      className={className ? `${styles.segments} ${className}` : styles.segments}
      {...props}
    >
      {options.map((option) => (
        <label key={option.value} className={styles.segment}>
          <input
            ref={option.value === value ? chosenRef : undefined}
            className="visually-hidden"
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
