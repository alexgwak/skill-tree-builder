import {
  Background,
  Controls,
  ReactFlow,
  useConnection,
  useStore,
  type Connection,
  type ConnectionState,
  type Edge,
  type FinalConnectionState,
  type IsValidConnection,
  type NodeChange,
} from '@xyflow/react';
import {
  useCallback,
  useEffect,
  useId,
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
import { getStatuses, validateConnection } from '../../domain/graph';
import { getPreview, type PreviewIntent } from '../../domain/preview';
import type { SearchResult } from '../../domain/search';
import type { SkillId } from '../../domain/types';
import { useActiveEffects } from '../../feedback/useFeedback';
import { useSkillTree } from '../../state/useSkillTree';
import { useSkillTreeActions } from '../../state/useSkillTreeActions';
import { useTheme } from '../../theme/useTheme';
import { SkillEdge } from '../SkillEdge/SkillEdge';
import { SkillNode, type SkillFlowNode } from '../SkillNode/SkillNode';
import { describeSkill } from './describeSkill';
import { toFlowEdges, toFlowNodes, type NodeSize } from './flowElements';
import styles from './SkillCanvas.module.css';
import { useCanvasNavigation } from './useCanvasNavigation';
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

/** Where a preview request comes from. The pointer wins over keyboard focus. */
export type PreviewSource = 'hover' | 'focus';

/**
 * The prerequisite being dragged, once it is over a skill it can connect to. A drag can
 * start from either end, so the handle it started from says which skill is the source.
 */
function selectConnection({
  inProgress,
  isValid,
  fromNode,
  fromHandle,
  toNode,
}: ConnectionState): PreviewIntent | null {
  if (!inProgress || !isValid || !toNode) {
    return null;
  }
  return fromHandle.type === 'source'
    ? { type: 'connect', source: fromNode.id, target: toNode.id }
    : { type: 'connect', source: toNode.id, target: fromNode.id };
}

/** Where the last press on a node started, to tell a first tap from a second one. */
interface Press {
  id: SkillId;
  pointerType: string;
  wasSelected: boolean;
}

export interface SkillCanvasProps {
  /** The selected skill, shared with the rest of the editor. One skill at a time. */
  selectedId: SkillId | null;
  onSelectedIdChange: Dispatch<SetStateAction<SkillId | null>>;
  /**
   * A skill's main action was asked for: a click, Enter or Space on its node, or on touch
   * screens a second tap. The editor decides what it does (unlock or re-lock).
   */
  onActivate: (id: SkillId) => void;
  /** The action to preview, as the editor decides it (after its delay). */
  preview: PreviewIntent | null;
  /** The pointer or focus moved onto a skill (its main action), or off it (`null`). */
  onPreview: (source: PreviewSource, intent: PreviewIntent | null) => void;
  /** Delete or Backspace on a focused skill asks to delete it; the editor confirms first. */
  onDeleteRequest: (id: SkillId) => void;
  /** The search's result, or `null` when there is no search. */
  search: SearchResult | null;
  /** Hide the skills and edges the search fades out. */
  showMatchesOnly: boolean;
}

/**
 * The skill tree drawn with React Flow.
 *
 * React Flow only renders: nodes and edges are rebuilt from the tree, and every change a
 * user makes on the canvas (moving a node, connecting two skills) goes through the reducer.
 * Node sizes are view state kept here; the selection belongs to the editor.
 *
 * Must be used inside a `ReactFlowProvider`: it follows connections being dragged.
 */
export function SkillCanvas({
  selectedId,
  onSelectedIdChange,
  onActivate,
  preview,
  onPreview,
  onDeleteRequest,
  search,
  showMatchesOnly,
}: SkillCanvasProps) {
  const tree = useSkillTree();
  const actions = useSkillTreeActions();
  const effects = useActiveEffects();
  const { color } = useTheme().tokens;
  const [sizes, setSizes] = useState<Record<SkillId, NodeSize>>({});
  const pressRef = useRef<Press | null>(null);
  const descriptionId = useId();
  const instructionsId = `${descriptionId}-instructions`;
  const matchNoteId = `${descriptionId}-match`;

  // When the canvas gets smaller, such as when the details sheet opens below it on a small
  // screen, the selected skill could end up out of view: move the view to keep it in.
  const { keepSkillInView } = useCanvasNavigation();
  const canvasWidth = useStore((state) => state.width);
  const canvasHeight = useStore((state) => state.height);
  const lastSize = useRef({ width: canvasWidth, height: canvasHeight });
  useEffect(() => {
    const last = lastSize.current;
    lastSize.current = { width: canvasWidth, height: canvasHeight };
    if (selectedId && (canvasWidth < last.width || canvasHeight < last.height)) {
      keepSkillInView(selectedId);
    }
  }, [canvasWidth, canvasHeight, selectedId, keepSkillInView]);

  // While a prerequisite is dragged onto a skill, its consequences show straight away.
  const connecting = useConnection(selectConnection);
  const previewed = useMemo(
    () => getPreview(tree, connecting ?? preview),
    [tree, connecting, preview],
  );

  const statuses = useMemo(() => getStatuses(tree), [tree]);
  const nodes = useMemo(
    () =>
      toFlowNodes(tree, {
        statuses,
        sizes,
        selectedId,
        preview: previewed,
        describedBy: (id) =>
          search?.skills[id] === 'match'
            ? `${descriptionId}-${id} ${matchNoteId} ${instructionsId}`
            : `${descriptionId}-${id} ${instructionsId}`,
        effects,
        search,
        showMatchesOnly,
      }),
    [
      tree,
      statuses,
      sizes,
      selectedId,
      previewed,
      descriptionId,
      instructionsId,
      matchNoteId,
      effects,
      search,
      showMatchesOnly,
    ],
  );
  const descriptions = useMemo(
    () =>
      Object.keys(tree.skills).map((id) => ({
        id,
        text: describeSkill(tree, id, statuses[id] ?? 'locked'),
      })),
    [tree, statuses],
  );
  const arrowColors = useMemo(
    () => ({
      default: color.edge,
      unlocked: color.edgeUnlocked,
      relock: color.previewRelock,
      remove: color.previewRemove,
      highlight: color.edgeHighlight,
      dimmed: color.edgeDimmed,
    }),
    [color],
  );
  const edges = useMemo(
    () => toFlowEdges(tree, { arrowColors, preview: previewed, effects, search, showMatchesOnly }),
    [tree, arrowColors, previewed, effects, search, showMatchesOnly],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<SkillFlowNode>[]) => {
      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          actions.moveSkill(change.id, change.position);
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
    [actions, onSelectedIdChange],
  );

  // Checked while dragging, so a target that would create a cycle looks invalid before
  // the pointer is released. The reducer checks again as a safety net.
  const isValidConnection = useCallback<IsValidConnection>(
    (connection: Edge | Connection) =>
      validateConnection(tree, connection.source, connection.target).ok,
    [tree],
  );

  const onConnect = useCallback(
    (connection: Connection) => actions.connect(connection.source, connection.target),
    [actions],
  );

  // A connection dropped on a skill it can't connect to ends here instead of in
  // `onConnect`. Trying it anyway lets the action layer explain why it was refused.
  const onConnectEnd = useCallback(
    (
      _event: unknown,
      { isValid, fromNode, fromHandle, toNode, toHandle }: FinalConnectionState,
    ) => {
      if (isValid !== false || !fromNode || !toNode || fromHandle?.type === toHandle?.type) {
        return;
      }
      if (fromHandle?.type === 'source') {
        actions.connect(fromNode.id, toNode.id);
      } else {
        actions.connect(toNode.id, fromNode.id);
      }
    },
    [actions],
  );

  // The selection follows keyboard focus, so moving between skills with Tab shows each one
  // in the details panel, and Enter is free to act on it.
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const id = nodeIdOf(event.target);
    if (id) {
      onSelectedIdChange(id);
      onPreview('focus', { type: 'activate', id });
    }
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (nodeIdOf(event.target)) {
      onPreview('focus', null);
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
        onConnectEnd={onConnectEnd}
        onNodeClick={onNodeClick}
        onNodeMouseEnter={(_, node) => onPreview('hover', { type: 'activate', id: node.id })}
        onNodeMouseLeave={() => onPreview('hover', null)}
        isValidConnection={isValidConnection}
        deleteKeyCode={null}
        multiSelectionKeyCode={null}
        selectionKeyCode={null}
        fitView
        fitViewOptions={FIT_VIEW_OPTIONS}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        onPointerDownCapture={onPointerDownCapture}
        aria-label="Skill tree"
      >
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
      {/* Read by screen readers through each skill's aria-describedby; never shown. */}
      <div hidden>
        <p id={matchNoteId}>Matches the search.</p>
        <p id={instructionsId}>
          Enter or Space unlocks or re-locks the skill. Arrow keys move it, and Delete removes it.
        </p>
        {descriptions.map(({ id, text }) => (
          <p key={id} id={`${descriptionId}-${id}`}>
            {text}
          </p>
        ))}
      </div>
    </div>
  );
}
