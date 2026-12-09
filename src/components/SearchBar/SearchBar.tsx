import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { useEscapeLayer } from '../../keyboard/escapeStack';
import { matchesKey } from '../../keyboard/keyBindings';
import { useShortcut } from '../../keyboard/useShortcut';
import { Icon } from '../Icon/Icon';
import { Tooltip } from '../Tooltip/Tooltip';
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
 * clears the search. Escape again leaves the field.
 *
 * Everything a search adds stays inside the field, so nothing around it moves: the number
 * of matches, a toggle that hides everything but the matches, and the clear button. Screen
 * readers hear the count in words, once typing pauses (see `useSkillSearch`).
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
  const searchKey = useShortcut('search', () => inputRef.current?.focus());

  // Escape leaves the field, and clears a search, as two separate steps. A search counts
  // as new each time focus enters or leaves the field: with focus in it, Escape clears
  // first and leaves second; from elsewhere, the search is the latest thing to clear.
  const [focused, setFocused] = useState(false);
  useEscapeLayer(focused, () => inputRef.current?.blur());
  useEscapeLayer(query !== '', () => onQueryChange(''), focused);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (matchesKey('goToMatch', event)) {
      event.preventDefault();
      onSubmit();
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
          aria-keyshortcuts={searchKey}
          aria-describedby={matchCount === null ? undefined : countId}
          placeholder="Search skills"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {matchCount !== null && (
          <>
            {/* Only the number shows; the words are for screen readers. */}
            <span id={countId} className={styles.count}>
              <span aria-hidden="true">{matchCount}</span>
              <span className="visually-hidden">{describeCount(matchCount)}</span>
            </span>
            <Tooltip label="Show matches only">
              <button
                type="button"
                className={styles.action}
                aria-label="Show matches only"
                aria-pressed={showMatchesOnly}
                onClick={() => onShowMatchesOnlyChange(!showMatchesOnly)}
              >
                <Icon name="filter" />
              </button>
            </Tooltip>
          </>
        )}
        {/* The key that jumps here, until something is typed. Not on touch screens. */}
        {searchKey && query === '' && (
          <kbd className={styles.hint} aria-hidden="true">
            {searchKey}
          </kbd>
        )}
        {query !== '' && (
          <Tooltip label="Clear search">
            <button
              type="button"
              className={styles.action}
              aria-label="Clear search"
              onClick={clear}
            >
              <Icon name="close" />
            </button>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
