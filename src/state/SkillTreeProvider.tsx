import { useEffect, useState, type ReactNode } from 'react';
import { loadTree, saveTree, type LoadResult } from '../domain/persistence';
import { treeReducer } from '../domain/reducer';
import { createEmptyTree, type TreeState } from '../domain/types';
import { useFeedback } from '../feedback/useFeedback';
import { TreeDispatchContext, TreeStateContext } from './SkillTreeContext';
import { usePersistentReducer } from './usePersistentReducer';

/**
 * The tree to start with: the saved one if it can be used, otherwise the starting tree.
 * The starting tree is empty for now; a demo tree will replace it.
 */
function initialTree(loaded: LoadResult): TreeState {
  return loaded.status === 'loaded' ? loaded.tree : createEmptyTree();
}

/**
 * Holds the skill tree for the whole app, loading it on start and saving every change.
 * Saved data that had to be repaired or replaced, and saves that fail, are reported.
 * Must be used inside a `FeedbackProvider`.
 */
export function SkillTreeProvider({ children }: { children: ReactNode }) {
  const report = useFeedback();
  const [loaded] = useState(loadTree);
  const [tree, dispatch] = usePersistentReducer(
    treeReducer,
    () => initialTree(loaded),
    (next) => {
      if (!saveTree(next)) {
        report({ type: 'tree/save-failed' }, next);
      }
    },
  );

  // Once, on start: `loaded` never changes.
  useEffect(() => {
    if (loaded.status === 'invalid') {
      report({ type: 'tree/load-failed' }, initialTree(loaded));
    } else if (loaded.status === 'loaded' && loaded.repaired) {
      report({ type: 'tree/repaired' }, loaded.tree);
    }
  }, [loaded, report]);

  return (
    <TreeStateContext value={tree}>
      <TreeDispatchContext value={dispatch}>{children}</TreeDispatchContext>
    </TreeStateContext>
  );
}
