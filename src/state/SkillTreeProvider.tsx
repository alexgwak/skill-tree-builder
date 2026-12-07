import type { ReactNode } from 'react';
import { loadTree, saveTree } from '../domain/persistence';
import { treeReducer } from '../domain/reducer';
import { createEmptyTree, type TreeState } from '../domain/types';
import { TreeDispatchContext, TreeStateContext } from './SkillTreeContext';
import { usePersistentReducer } from './usePersistentReducer';

/**
 * The tree to start with: the saved one if it can be used, otherwise the starting tree.
 * The starting tree is empty for now; a demo tree will replace it.
 */
function loadInitialTree(): TreeState {
  const result = loadTree();
  return result.status === 'loaded' ? result.tree : createEmptyTree();
}

/** Holds the skill tree for the whole app, loading it on start and saving every change. */
export function SkillTreeProvider({ children }: { children: ReactNode }) {
  const [tree, dispatch] = usePersistentReducer(treeReducer, loadInitialTree, saveTree);

  return (
    <TreeStateContext value={tree}>
      <TreeDispatchContext value={dispatch}>{children}</TreeDispatchContext>
    </TreeStateContext>
  );
}
