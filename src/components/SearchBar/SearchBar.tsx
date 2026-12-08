import { useId, useRef, type KeyboardEvent } from 'react';
import { Icon } from '../Icon/Icon';
import styles from './SearchBar.module.css';

export interface SearchBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  /** How many skills match, or `null` while there is no search. */
  matchCount: number | null;
  /** Enter: go to the first match. */
  onSubmit: () => void;
  showMatchesOnly: boolean;
  onShowMatchesOnlyChange: (show: boolean) => void;
}

const describeCount = (count: number) =>
  count === 0 ? 'No matches' : `${count} ${count === 1 ? 'match' : 'matches'}`;

/**
 * Searches skills by name. Enter goes to the first match, and Escape or the clear button
 * clears the search. The match count shows next to the field; screen readers hear it
 * once typing pauses (see `useSkillSearch`). While searching, "Show matches only" hides
 * everything else.
 */
export function SearchBar({
  query,
  onQueryChange,
  matchCount,
  onSubmit,
  showMatchesOnly,
  onShowMatchesOnlyChange,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const countId = useId();

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      onSubmit();
    } else if (event.key === 'Escape' && query !== '') {
      event.preventDefault();
      onQueryChange('');
    }
  };

  const clear = () => {
    onQueryChange('');
    inputRef.current?.focus();
  };

  return (
    <div role="search" className={styles.search}>
      <div className={styles.field}>
        <Icon name="search" className={styles.icon} />
        <input
          ref={inputRef}
          type="search"
          className={styles.input}
          aria-label="Search skills"
          aria-describedby={matchCount === null ? undefined : countId}
          placeholder="Search skills"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
        {query !== '' && (
          <button type="button" className={styles.clear} aria-label="Clear search" onClick={clear}>
            <Icon name="close" />
          </button>
        )}
      </div>
      {matchCount !== null && (
        <>
          <span id={countId} className={styles.count}>
            {describeCount(matchCount)}
          </span>
          <label className={styles.filter}>
            <input
              type="checkbox"
              checked={showMatchesOnly}
              onChange={(event) => onShowMatchesOnlyChange(event.target.checked)}
            />
            Show matches only
          </label>
        </>
      )}
    </div>
  );
}
