import { useContext, type Dispatch } from 'react';
import type { TreeAction } from '../domain/actions';
import type { TreeState } from '../domain/types';
import { TreeDispatchContext, TreeStateContext } from './SkillTreeContext';

/** The current tree. Must be used inside a `SkillTreeProvider`. */
export function useSkillTree(): TreeState {
  const tree = useContext(TreeStateContext);
  if (!tree) {
    throw new Error('useSkillTree must be used inside a SkillTreeProvider');
  }
  return tree;
}

/** Sends actions to the tree. Must be used inside a `SkillTreeProvider`. */
export function useSkillTreeDispatch(): Dispatch<TreeAction> {
  const dispatch = useContext(TreeDispatchContext);
  if (!dispatch) {
    throw new Error('useSkillTreeDispatch must be used inside a SkillTreeProvider');
  }
  return dispatch;
}
