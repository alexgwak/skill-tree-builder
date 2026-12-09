import {
  Background,
  ControlButton,
  Controls,
  ReactFlow,
  useConnection,
  useNodesInitialized,
  useReactFlow,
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
  useLayoutEffect,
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
import { describeKeys, matchesKey } from '../../keyboard/keyBindings';
import { useShortcut } from '../../keyboard/useShortcut';
import { useSkillTree } from '../../state/useSkillTree';
import { useSkillTreeActions } from '../../state/useSkillTreeActions';
import { useTheme } from '../../theme/useTheme';
import { Icon } from '../Icon/Icon';
import { SkillEdge } from '../SkillEdge/SkillEdge';
import { SkillNode, type SkillFlowNode } from '../SkillNode/SkillNode';
import { Tooltip } from '../Tooltip/Tooltip';
import { describeSkill } from './describeSkill';
import { toFlowEdges, toFlowNodes, type NodeSize } from './flowElements';
import styles from './SkillCanvas.module.css';
import { useCanvasNavigation } from './useCanvasNavigation';
import { type Insets, NO_INSETS, visibleArea } from './viewport';
import './reactFlow.css';

// Defined once, outside the component: React Flow remounts every node if these change.
const nodeTypes = { skill: SkillNode };
const edgeTypes = { skill: SkillEdge };

/** The id of the skill node an event happened in, if any. */
function nodeIdOf(target: EventTarget): SkillId | undefined {
  return target instanceof Element
    ? target.closest<HTMLElement>('.react-flow__node')?.dataset.id
    : undefined;
}

/** The skills on show: all of them, unless the search hides some. */
function visibleNodeIds(nodes: SkillFlowNode[]): SkillId[] {
  return nodes.filter((node) => !node.hidden).map((node) => node.id);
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
  /** How much of each edge of the canvas is covered, such as by panels floating over it. */
  viewInsets?: Insets;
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
  viewInsets = NO_INSETS,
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

  // When the visible part of the canvas gets smaller, such as when the details sheet opens
  // over it on a small screen, the selected skill could end up hidden: move the view to
  // keep it in.
  const { keepSkillInView, fitSkills } = useCanvasNavigation(viewInsets);
  const { zoomIn, zoomOut } = useReactFlow();
  const canZoomIn = useStore((state) => state.transform[2] < state.maxZoom);
  const canZoomOut = useStore((state) => state.transform[2] > state.minZoom);
  const canvasWidth = useStore((state) => state.width);
  const canvasHeight = useStore((state) => state.height);
  const { width: visibleWidth, height: visibleHeight } = visibleArea(
    { width: canvasWidth, height: canvasHeight },
    viewInsets,
  );
  const lastSize = useRef({ width: visibleWidth, height: visibleHeight });
  useEffect(() => {
    const last = lastSize.current;
    lastSize.current = { width: visibleWidth, height: visibleHeight };
    if (selectedId && (visibleWidth < last.width || visibleHeight < last.height)) {
      keepSkillInView(selectedId);
    }
  }, [visibleWidth, visibleHeight, selectedId, keepSkillInView]);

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
  // The view fits the tree when it first appears, once React Flow knows the size of every
  // skill. Before the first paint, so the tree doesn't jump. A tree that starts empty is
  // fitted when its first skill appears.
  const nodesInitialized = useNodesInitialized();
  const fitted = useRef(false);
  useLayoutEffect(() => {
    if (nodesInitialized && !fitted.current) {
      fitted.current = true;
      fitSkills(visibleNodeIds(nodes), false);
    }
  }, [nodesInitialized, nodes, fitSkills]);

  const fitAll = () => fitSkills(visibleNodeIds(nodes));
  const zoomInKey = useShortcut('zoomIn', () => void zoomIn());
  const zoomOutKey = useShortcut('zoomOut', () => void zoomOut());
  const fitViewKey = useShortcut('fitView', fitAll);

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
    if (matchesKey('activateSkill', event)) {
      // Space would otherwise scroll the page; holding a key down acts only once.
      event.preventDefault();
      if (!event.repeat) {
        onActivate(id);
      }
    } else if (matchesKey('deleteSkill', event)) {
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
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        onPointerDownCapture={onPointerDownCapture}
        aria-label="Skill tree"
      >
        <Background />
        {/*
          The app's own buttons in place of React Flow's: theirs have no tooltips, and
          their fit button centers on the whole canvas, under the panels.
        */}
        <Controls showZoom={false} showFitView={false} showInteractive={false}>
          <Tooltip label="Zoom in" shortcut={zoomInKey} side="right">
            <ControlButton
              aria-label="Zoom in"
              aria-keyshortcuts={zoomInKey}
              disabled={!canZoomIn}
              onClick={() => void zoomIn()}
            >
              <Icon name="plus" />
            </ControlButton>
          </Tooltip>
          <Tooltip label="Zoom out" shortcut={zoomOutKey} side="right">
            <ControlButton
              aria-label="Zoom out"
              aria-keyshortcuts={zoomOutKey}
              disabled={!canZoomOut}
              onClick={() => void zoomOut()}
            >
              <Icon name="minus" />
            </ControlButton>
          </Tooltip>
          <Tooltip label="Fit view" shortcut={fitViewKey} side="right">
            <ControlButton aria-label="Fit view" aria-keyshortcuts={fitViewKey} onClick={fitAll}>
              <Icon name="fit" />
            </ControlButton>
          </Tooltip>
        </Controls>
      </ReactFlow>
      {/* Read by screen readers through each skill's aria-describedby; never shown. */}
      <div hidden>
        <p id={matchNoteId}>Matches the search.</p>
        <p id={instructionsId}>{describeKeys('skill')}</p>
        {descriptions.map(({ id, text }) => (
          <p key={id} id={`${descriptionId}-${id}`}>
            {text}
          </p>
        ))}
      </div>
    </div>
  );
}
