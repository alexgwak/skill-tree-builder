import {
  Background,
  Controls,
  ReactFlow,
  type Connection,
  type Edge,
  type IsValidConnection,
  type NodeChange,
} from '@xyflow/react';
import { useCallback, useMemo, useState } from 'react';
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

/**
 * The skill tree drawn with React Flow.
 *
 * React Flow only renders: nodes and edges are rebuilt from the tree, and every change a
 * user makes on the canvas (moving a node, connecting two skills) goes through the reducer.
 * Node sizes and selection are view state, kept here.
 */
export function SkillCanvas() {
  const tree = useSkillTree();
  const dispatch = useSkillTreeDispatch();
  const { color } = useTheme().tokens;
  const [sizes, setSizes] = useState<Record<SkillId, NodeSize>>({});
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<SkillId>>(() => new Set());

  const statuses = useMemo(() => getStatuses(tree), [tree]);
  const nodes = useMemo(
    () => toFlowNodes(tree, { statuses, sizes, selectedIds }),
    [tree, statuses, sizes, selectedIds],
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
          const { id, selected } = change;
          setSelectedIds((previous) => {
            const next = new Set(previous);
            if (selected) {
              next.add(id);
            } else {
              next.delete(id);
            }
            return next;
          });
        }
        // Removals never arrive: the delete key is turned off below, so deleting always goes
        // through the app's own confirmation.
      }
    },
    [dispatch],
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

  return (
    <div className={styles.canvas}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onConnect={onConnect}
        isValidConnection={isValidConnection}
        deleteKeyCode={null}
        fitView
        aria-label="Skill tree"
      >
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
