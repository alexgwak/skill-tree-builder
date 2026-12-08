import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { searchSkills, type SearchResult } from '../../domain/search';
import type { SkillId, TreeState } from '../../domain/types';
import { useFeedback } from '../../feedback/useFeedback';

/** How long typing must pause before the match count is announced. */
export const SEARCH_ANNOUNCE_DELAY_MS = 600;

export interface SkillSearch {
  query: string;
  setQuery: (query: string) => void;
  /** The search's result, or `null` when there is no search. */
  result: SearchResult | null;
  /** The first match for the text typed so far, for Enter to go to. */
  firstMatch: () => SkillId | undefined;
  /** Hide every skill that isn't a match or on a match's path. */
  showMatchesOnly: boolean;
  setShowMatchesOnly: (show: boolean) => void;
}

/**
 * The search: its text and filter, which aren't saved, and what it finds. The result follows the text
 * through `useDeferredValue`, so a large tree never slows typing down. Screen readers hear
 * the match count once typing pauses, rather than after every key.
 */
export function useSkillSearch(tree: TreeState): SkillSearch {
  const [query, setQuery] = useState('');
  const [showMatchesOnly, setShowMatchesOnly] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const result = useMemo(() => searchSkills(tree, deferredQuery), [tree, deferredQuery]);
  const report = useFeedback();

  // What was last announced, so other changes to the tree don't announce it again.
  const announced = useRef('');
  const count = result?.matches.length ?? null;
  const key = count === null ? '' : `${deferredQuery.trim().toLocaleLowerCase()}|${count}`;
  useEffect(() => {
    if (key === announced.current) {
      return;
    }
    if (count === null) {
      announced.current = '';
      return;
    }
    const timer = setTimeout(() => {
      announced.current = key;
      report({ type: 'search/matched', count }, tree);
    }, SEARCH_ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [key, count, report, tree]);

  return {
    query,
    setQuery,
    result,
    firstMatch: () => searchSkills(tree, query)?.matches[0],
    showMatchesOnly,
    setShowMatchesOnly,
  };
}
