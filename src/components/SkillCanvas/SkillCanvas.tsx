import {
  Background,
  Controls,
  ReactFlow,
  type Connection,
  type Edge,
  type IsValidConnection,
  type NodeChange,
} from '@xyflow/react';
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type SetStateAction,
} from 'react';
import { treeActions } from '../../domain/actions';
import { getStatuses, validateConnection } from '../../domain/graph';
import type { SkillId } from '../../domain/types';
import { useSkillTree, useSkillTreeDispatch } from '../../state/useSkillTree';
import { useTheme } from '../../theme/useTheme';
import { SkillEdge } from '../SkillEdge/SkillEdge';
import { SkillNode, type SkillFlowNode } from '../SkillNode/SkillNode';
import { toFlowEdges, toFlowNodes, type NodeSize } from './flowElements';
import styles from './SkillCanvas.module.css';
import './reactFlow.css';

// Defined once, outside the component: React Flow remounts every node if these change.
const nodeTypes = { skill: SkillNode };
const edgeTypes = { skill: SkillEdge };

// The view fits the tree when it first appears, but never zooms in past 100%: a tree
// with one skill would otherwise fill the screen.
const FIT_VIEW_OPTIONS = { maxZoom: 1 };

/** The id of the skill node an event happened in, if any. */
function nodeIdOf(target: EventTarget): SkillId | undefined {
  return target instanceof Element
    ? target.closest<HTMLElement>('.react-flow__node')?.dataset.id
    : undefined;
}

/** Where the last press on a node started, to tell a first tap from a second one. */
interface Press {
  id: SkillId;
  pointerType: string;
  wasSelected: boolean;
}

interface SkillCanvasProps {
  /** The selected skill, shared with the rest of the editor. One skill at a time. */
  selectedId: SkillId | null;
  onSelectedIdChange: Dispatch<SetStateAction<SkillId | null>>;
  /**
   * A skill's main action was asked for: a click, Enter or Space on its node, or on touch
   * screens a second tap. The editor decides what it does (unlock or re-lock).
   */
  onActivate: (id: SkillId) => void;
  /** Delete or Backspace on a focused skill asks to delete it; the editor confirms first. */
  onDeleteRequest: (id: SkillId) => void;
}

/**
 * The skill tree drawn with React Flow.
 *
 * React Flow only renders: nodes and edges are rebuilt from the tree, and every change a
 * user makes on the canvas (moving a node, connecting two skills) goes through the reducer.
 * Node sizes are view state kept here; the selection belongs to the editor.
 */
export function SkillCanvas({
  selectedId,
  onSelectedIdChange,
  onActivate,
  onDeleteRequest,
}: SkillCanvasProps) {
  const tree = useSkillTree();
  const dispatch = useSkillTreeDispatch();
  const { color } = useTheme().tokens;
  const [sizes, setSizes] = useState<Record<SkillId, NodeSize>>({});
  const pressRef = useRef<Press | null>(null);

  const statuses = useMemo(() => getStatuses(tree), [tree]);
  const nodes = useMemo(
    () => toFlowNodes(tree, { statuses, sizes, selectedId }),
    [tree, statuses, sizes, selectedId],
  );
  const edges = useMemo(
    () => toFlowEdges(tree, { default: color.edge, unlocked: color.edgeUnlocked }),
    [tree, color.edge, color.edgeUnlocked],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<SkillFlowNode>[]) => {
      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          dispatch(treeActions.moveSkill(change.id, change.position));
        } else if (change.type === 'dimensions' && change.dimensions) {
          const { id, dimensions } = change;
          setSizes((previous) => ({ ...previous, [id]: dimensions }));
        } else if (change.type === 'select') {
          // Selecting one skill deselects the previous one, in either order, so a deselect
          // only clears the selection if it is still that skill.
          const { id, selected } = change;
          onSelectedIdChange((previous) => (selected ? id : previous === id ? null : previous));
        }
        // Removals never arrive: React Flow's delete key is turned off below.
      }
    },
    [dispatch, onSelectedIdChange],
  );

  // Checked while dragging, so a target that would create a cycle looks invalid before
  // the pointer is released. The reducer checks again as a safety net.
  const isValidConnection = useCallback<IsValidConnection>(
    (connection: Edge | Connection) =>
      validateConnection(tree, connection.source, connection.target).ok,
    [tree],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      dispatch(treeActions.addPrerequisite(connection.source, connection.target));
    },
    [dispatch],
  );

  // The selection follows keyboard focus, so moving between skills with Tab shows each one
  // in the details panel, and Enter is free to act on it.
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const id = nodeIdOf(event.target);
    if (id) {
      onSelectedIdChange(id);
    }
  };

  // Touch screens have no hover, so the first tap on a skill only selects it (and shows
  // what acting on it would do); tapping it again acts. Whether it was already selected
  // must be read here, before React Flow selects it as the press starts.
  const onPointerDownCapture = (event: PointerEvent<HTMLDivElement>) => {
    const id = nodeIdOf(event.target);
    pressRef.current = id
      ? { id, pointerType: event.pointerType, wasSelected: id === selectedId }
      : null;
  };

  // React Flow doesn't send a click after a drag, so moving a skill never acts on it.
  const onNodeClick = (event: MouseEvent, node: SkillFlowNode) => {
    const press = pressRef.current;
    pressRef.current = null;
    if (event.target instanceof Element && event.target.closest('.react-flow__handle')) {
      return; // Pressing a handle starts a connection, not the skill's action.
    }
    if (press?.pointerType === 'touch' && !(press.id === node.id && press.wasSelected)) {
      return;
    }
    onActivate(node.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const id = nodeIdOf(event.target);
    if (!id) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      // Space would otherwise scroll the page; holding a key down acts only once.
      event.preventDefault();
      if (!event.repeat) {
        onActivate(id);
      }
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      // React Flow's own delete key is turned off below; this replaces it, so deleting
      // always goes through the confirmation. Only the focused node counts.
      event.preventDefault();
      onDeleteRequest(id);
    }
  };

  return (
    <div className={styles.canvas}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        isValidConnection={isValidConnection}
        deleteKeyCode={null}
        multiSelectionKeyCode={null}
        selectionKeyCode={null}
        fitView
        fitViewOptions={FIT_VIEW_OPTIONS}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onPointerDownCapture={onPointerDownCapture}
        aria-label="Skill tree"
      >
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
