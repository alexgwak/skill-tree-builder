import { useEffect, useState, type ReactNode } from 'react';
import { loadTree, saveTree, type LoadResult } from '../domain/persistence';
import { treeReducer } from '../domain/reducer';
import { createEmptyTree, type TreeState } from '../domain/types';
import { useFeedback } from '../feedback/useFeedback';
import { TreeDispatchContext, TreeStateContext } from './SkillTreeContext';
import { usePersistentReducer } from './usePersistentReducer';

interface SkillTreeProviderProps {
  children: ReactNode;
  /**
   * The tree to start with when nothing has been saved yet. Empty unless given: the app
   * itself passes the demo tree.
   */
  startingTree?: TreeState;
}

/**
 * The tree to start with: the saved one if there is one and it can be used. Nothing saved
 * yet means a first visit, which gets the starting tree. Saved data that can't be read
 * gets an empty tree, with a message saying so: the demo tree in its place would look as
 * if the user's own tree had turned into it.
 */
function initialTree(loaded: LoadResult, startingTree: TreeState): TreeState {
  if (loaded.status === 'loaded') {
    return loaded.tree;
  }
  return loaded.status === 'empty' ? startingTree : createEmptyTree();
}

const EMPTY_TREE = createEmptyTree();

/**
 * Holds the skill tree for the whole app, loading it on start and saving every change.
 * Saved data that had to be repaired or replaced, and saves that fail, are reported.
 * Must be used inside a `FeedbackProvider`.
 */
export function SkillTreeProvider({ children, startingTree = EMPTY_TREE }: SkillTreeProviderProps) {
  const report = useFeedback();
  const [loaded] = useState(loadTree);
  const [tree, dispatch] = usePersistentReducer(
    treeReducer,
    () => initialTree(loaded, startingTree),
    (next) => {
      if (!saveTree(next)) {
        report({ type: 'tree/save-failed' }, next);
      }
    },
  );

  // Once, on start: `loaded` never changes.
  useEffect(() => {
    if (loaded.status === 'invalid') {
      report({ type: 'tree/load-failed' }, initialTree(loaded, startingTree));
    } else if (loaded.status === 'loaded' && loaded.repaired) {
      report({ type: 'tree/repaired' }, loaded.tree);
    }
  }, [loaded, report, startingTree]);

  return (
    <TreeStateContext value={tree}>
      <TreeDispatchContext value={dispatch}>{children}</TreeDispatchContext>
    </TreeStateContext>
  );
}
