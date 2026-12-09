import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Skill, SkillId, TreeState } from '../../domain/types';
import { Button } from '../Button/Button';
import { Dialog } from '../Dialog/Dialog';
import {
  DESCRIPTION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  getInitialValues,
  getPrerequisiteOptions,
  toSkillFormResult,
  validateSkillForm,
  type SkillFormErrors,
  type SkillFormResult,
  type SkillFormValues,
} from './skillFormValues';
import styles from './SkillForm.module.css';

interface SkillFormProps {
  tree: TreeState;
  /** The skill to edit. Leave it out to create a new skill. */
  skill?: Skill;
  onSubmit: (result: SkillFormResult) => void;
  onCancel: () => void;
}

type FieldName = keyof SkillFormErrors;

/**
 * The dialog for creating or editing a skill, including its prerequisites. The checklist of
 * prerequisites is also how connections are made without dragging (WCAG 2.5.7).
 *
 * Problems are reported when the form is submitted, next to the field they belong to, and
 * focus moves to the first one. After that, messages update as the user types.
 */
export function SkillForm({ tree, skill, onSubmit, onCancel }: SkillFormProps) {
  const [values, setValues] = useState(() => getInitialValues(tree, skill));
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validateSkillForm(values, tree, skill?.id) : {};
  const options = useMemo(() => getPrerequisiteOptions(tree, skill?.id), [tree, skill?.id]);

  const id = useId();
  const fieldIds = { name: `${id}-name`, description: `${id}-description`, cost: `${id}-cost` };
  const errorId = (field: FieldName) => `${fieldIds[field]}-error`;
  const blockedHintId = `${id}-blocked`;
  const formId = `${id}-form`;
  const nameRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const costRef = useRef<HTMLInputElement>(null);

  const update = (changes: Partial<SkillFormValues>) => {
    setValues((previous) => ({ ...previous, ...changes }));
  };

  const togglePrerequisite = (prerequisiteId: SkillId, checked: boolean) => {
    setValues((previous) => ({
      ...previous,
      prerequisiteIds: checked
        ? [...previous.prerequisiteIds, prerequisiteId]
        : previous.prerequisiteIds.filter((existing) => existing !== prerequisiteId),
    }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const found = validateSkillForm(values, tree, skill?.id);
    const fieldRefs = { name: nameRef, description: descriptionRef, cost: costRef };
    const firstInvalid = (['name', 'description', 'cost'] as const).find((field) => found[field]);
    if (firstInvalid) {
      fieldRefs[firstInvalid].current?.focus();
      return;
    }
    onSubmit(toSkillFormResult(values));
  };

  const limitId = (field: FieldName) => `${fieldIds[field]}-limit`;

  /** Props that tie a field to its error message, when it has one, and to its limit. */
  const describedBy = (field: FieldName) => {
    const limit = field === 'cost' ? [] : [limitId(field)];
    return errors[field]
      ? { 'aria-invalid': true, 'aria-describedby': [errorId(field), ...limit].join(' ') }
      : { 'aria-invalid': false, 'aria-describedby': limit.join(' ') || undefined };
  };

  /**
   * How much of a field's length is used. A skill shows its name and description in full,
   * in a fixed space, so both are limited, and the field stops taking text at the limit.
   */
  const limit = (field: 'name' | 'description', max: number) => (
    <p id={limitId(field)} className={styles.hint}>
      {values[field].length} of {max} characters
    </p>
  );

  const errorMessage = (field: FieldName) =>
    errors[field] && (
      <p id={errorId(field)} className={styles.error}>
        {errors[field]}
      </p>
    );

  return (
    <Dialog
      title={skill ? 'Edit skill' : 'Add skill'}
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel}>Cancel</Button>
          {/* Outside the form, in the dialog's footer, so it names the form it submits. */}
          <Button type="submit" form={formId} variant="primary">
            {skill ? 'Save changes' : 'Add skill'}
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label htmlFor={fieldIds.name}>Name</label>
          <input
            ref={nameRef}
            id={fieldIds.name}
            className={styles.input}
            value={values.name}
            onChange={(event) => update({ name: event.target.value })}
            required
            maxLength={NAME_MAX_LENGTH}
            autoComplete="off"
            {...describedBy('name')}
          />
          {errorMessage('name')}
          {limit('name', NAME_MAX_LENGTH)}
        </div>

        <div className={styles.field}>
          <label htmlFor={fieldIds.description}>
            Description <span className={styles.optional}>(optional)</span>
          </label>
          <textarea
            ref={descriptionRef}
            id={fieldIds.description}
            className={styles.input}
            rows={3}
            value={values.description}
            onChange={(event) => update({ description: event.target.value })}
            maxLength={DESCRIPTION_MAX_LENGTH}
            {...describedBy('description')}
          />
          {errorMessage('description')}
          {limit('description', DESCRIPTION_MAX_LENGTH)}
        </div>

        <div className={styles.field}>
          <label htmlFor={fieldIds.cost}>
            Cost <span className={styles.optional}>(optional)</span>
          </label>
          <input
            ref={costRef}
            id={fieldIds.cost}
            className={`${styles.input} ${styles.cost}`}
            inputMode="numeric"
            value={values.cost}
            onChange={(event) => update({ cost: event.target.value })}
            autoComplete="off"
            {...describedBy('cost')}
          />
          {errorMessage('cost')}
        </div>

        <fieldset className={styles.prerequisites}>
          <legend>
            Prerequisites <span className={styles.optional}>(optional)</span>
          </legend>
          {options.length === 0 ? (
            <p className={styles.hint}>There are no other skills yet.</p>
          ) : (
            <ul className={styles.options}>
              {options.map((option) => (
                <li key={option.id}>
                  <label className={styles.option} data-blocked={option.blocked || undefined}>
                    <input
                      type="checkbox"
                      checked={values.prerequisiteIds.includes(option.id)}
                      disabled={option.blocked}
                      onChange={(event) => togglePrerequisite(option.id, event.target.checked)}
                      aria-describedby={option.blocked ? blockedHintId : undefined}
                    />
                    {option.name}
                  </label>
                </li>
              ))}
            </ul>
          )}
          {options.some((option) => option.blocked) && (
            <p id={blockedHintId} className={styles.hint}>
              Skills that already need this one can’t be its prerequisites.
            </p>
          )}
        </fieldset>
      </form>
    </Dialog>
  );
}
