import { createContext, type Dispatch } from 'react';
import type { TreeAction } from '../domain/actions';
import type { TreeState } from '../domain/types';

/*
 * State and dispatch are separate contexts. `dispatch` never changes, so components that
 * only send actions, such as buttons, don't re-render when the tree changes.
 */
export const TreeStateContext = createContext<TreeState | null>(null);
export const TreeDispatchContext = createContext<Dispatch<TreeAction> | null>(null);
