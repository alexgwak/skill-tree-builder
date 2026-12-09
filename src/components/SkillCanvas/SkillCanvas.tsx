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
  type EdgeChange,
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
import { GRID_SIZE } from '../../domain/grid';
import { getPreview, type PreviewIntent } from '../../domain/preview';
import type { SearchResult } from '../../domain/search';
import type { SkillId } from '../../domain/types';
import { useActiveEffects, useFeedbackSettings } from '../../feedback/useFeedback';
import { useEscapeLayer } from '../../keyboard/escapeStack';
import { isTyping } from '../../keyboard/isTyping';
import { describeKeys, matchesKey } from '../../keyboard/keyBindings';
import { useShortcut } from '../../keyboard/useShortcut';
import { useSkillTree } from '../../state/useSkillTree';
import { useSkillTreeActions } from '../../state/useSkillTreeActions';
import { useTheme } from '../../theme/useTheme';
import { Icon } from '../Icon/Icon';
import { SkillEdge, type SkillFlowEdge } from '../SkillEdge/SkillEdge';
import { SkillEdgeContext, type SkillEdgeContextValue } from '../SkillEdge/SkillEdgeContext';
import type { EditorMode } from '../SkillEditor/useEditorMode';
import { SkillNode, type SkillFlowNode } from '../SkillNode/SkillNode';
import { SkillNodeContext, type SkillNodeContextValue } from '../SkillNode/SkillNodeContext';
import { Tooltip } from '../Tooltip/Tooltip';
import { describeSkill } from './describeSkill';
import { toFlowEdges, toFlowNodes, type NodeSize } from './flowElements';
import styles from './SkillCanvas.module.css';
import { useCanvasNavigation } from './useCanvasNavigation';
import { type Insets, NO_INSETS, visibleArea } from './viewport';
import './reactFlow.css';

const SNAP_GRID: [number, number] = [GRID_SIZE, GRID_SIZE];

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

/**
 * Whether the element was focused with the keyboard, as opposed to by a click or tap: what
 * the browser shows a focus ring for.
 */
function hasKeyboardFocus(element: Element): boolean {
  try {
    return element.matches(':focus-visible');
  } catch {
    // An environment that doesn't know the selector: treat focus as the keyboard's.
    return true;
  }
}

/** How long a finger stays down on a skill before it counts as a press and hold. */
const HOLD_MS = 500;

/** How far a finger can drift during a press and hold, in pixels, before it is a pan. */
const HOLD_SLOP_PX = 8;

/** A touch on a skill in Play mode, from the finger going down to the click after it. */
interface Press {
  id: SkillId;
  x: number;
  y: number;
  /** It became a press and hold. */
  held: boolean;
  holdTimer: ReturnType<typeof setTimeout>;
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

export interface SkillCanvasProps {
  /**
   * The selected skill, shared with the rest of the editor. One skill at a time, and only
   * in Edit mode: in Play mode a click acts on a skill and lets go of it, so nothing is
   * ever selected.
   */
  selectedId: SkillId | null;
  onSelectedIdChange: Dispatch<SetStateAction<SkillId | null>>;
  /**
   * What a click on a skill means. In `edit` it selects the skill, and skills can be moved,
   * connected and deleted. In `play` it acts on the skill, and none of that is possible.
   */
  mode: EditorMode;
  /**
   * In Play mode, a skill's main action was asked for: a click or tap on its node, or
   * Enter or Space. The editor decides what it does (unlock or re-lock).
   */
  onActivate: (id: SkillId) => void;
  /** In Edit mode, Enter or Space on a focused skill asks to edit it. */
  onEditRequest: (id: SkillId) => void;
  /** The action to preview, as the editor decides it (after its delay). */
  preview: PreviewIntent | null;
  /** The preview was dismissed here, such as by closing a skill's details card. */
  onPreviewDismiss: () => void;
  /**
   * In Play mode, the pointer or focus moved onto a skill (its main action), or off it
   * (`null`). In Edit mode a click changes nothing, so there is nothing to preview.
   */
  onPreview: (source: PreviewSource, intent: PreviewIntent | null) => void;
  /**
   * In Edit mode, Delete or Backspace on a focused skill asks to delete it; the editor
   * confirms first.
   */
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
  mode,
  onActivate,
  onEditRequest,
  preview,
  onPreview,
  onPreviewDismiss,
  onDeleteRequest,
  search,
  showMatchesOnly,
  viewInsets = NO_INSETS,
}: SkillCanvasProps) {
  const tree = useSkillTree();
  const actions = useSkillTreeActions();
  const effects = useActiveEffects();
  const { settings: feedback } = useFeedbackSettings();
  const { color } = useTheme().tokens;
  const [sizes, setSizes] = useState<Record<SkillId, NodeSize>>({});
  const descriptionId = useId();
  const instructionsId = `${descriptionId}-instructions`;
  const matchNoteId = `${descriptionId}-match`;

  const { keepSkillInView, fitSkills, adjustToResize, markViewMoved } =
    useCanvasNavigation(viewInsets);
  const { zoomIn, zoomOut } = useReactFlow();
  const canZoomIn = useStore((state) => state.transform[2] < state.maxZoom);
  const canZoomOut = useStore((state) => state.transform[2] > state.minZoom);
  const canvasWidth = useStore((state) => state.width);
  const canvasHeight = useStore((state) => state.height);
  const visible = visibleArea({ width: canvasWidth, height: canvasHeight }, viewInsets);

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
  // Zooming is the user moving the view, so it no longer counts as fitted.
  const zoomInBy = () => {
    markViewMoved();
    void zoomIn();
  };
  const zoomOutBy = () => {
    markViewMoved();
    void zoomOut();
  };
  const zoomInKey = useShortcut('zoomIn', zoomInBy);
  const zoomOutKey = useShortcut('zoomOut', zoomOutBy);
  const fitViewKey = useShortcut('fitView', fitAll);

  // When the visible part of the canvas changes size (the window is resized, a phone is
  // turned, the page is zoomed), the view follows: see `adjustToResize`. Before the
  // browser paints, so the tree doesn't jump. If the selected skill would still end up
  // out of view, the view moves a little more to keep it in.
  const { x: visibleX, y: visibleY, width: visibleWidth, height: visibleHeight } = visible;
  const lastVisible = useRef(visible);
  const latest = useRef({ nodes, selectedId });
  useEffect(() => {
    latest.current = { nodes, selectedId };
  });
  useLayoutEffect(() => {
    const previous = lastVisible.current;
    const current = { x: visibleX, y: visibleY, width: visibleWidth, height: visibleHeight };
    lastVisible.current = current;
    const changed =
      previous.x !== current.x ||
      previous.y !== current.y ||
      previous.width !== current.width ||
      previous.height !== current.height;
    // Nothing to follow until the canvas has a size and the tree has been fitted once.
    if (!changed || previous.width === 0 || previous.height === 0 || !fitted.current) {
      return;
    }
    adjustToResize(previous, visibleNodeIds(latest.current.nodes));
    const selected = latest.current.selectedId;
    if (selected && (current.width < previous.width || current.height < previous.height)) {
      keepSkillInView(selected);
    }
  }, [visibleX, visibleY, visibleWidth, visibleHeight, adjustToResize, keepSkillInView]);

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
  // In Edit mode a connection can be selected instead of a skill, never both. Kept here:
  // nothing outside the canvas needs to know which.
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const editing = mode === 'edit';
  const activeEdgeId = editing ? selectedEdgeId : null;
  const activeEdge = tree.prerequisites.find((edge) => edge.id === activeEdgeId);
  const edges = useMemo(
    () =>
      toFlowEdges(tree, {
        arrowColors,
        preview: previewed,
        effects,
        search,
        showMatchesOnly,
        editable: editing,
        selectedEdgeId: activeEdgeId,
      }),
    [tree, arrowColors, previewed, effects, search, showMatchesOnly, editing, activeEdgeId],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange<SkillFlowEdge>[]) => {
      for (const change of changes) {
        if (change.type === 'select') {
          const { id, selected } = change;
          setSelectedEdgeId((previous) => (selected ? id : previous === id ? null : previous));
          if (selected) {
            onSelectedIdChange(null);
          }
        }
      }
    },
    [onSelectedIdChange],
  );

  const deleteConnection = useCallback(
    (source: SkillId, target: SkillId) => {
      actions.disconnect(source, target);
      setSelectedEdgeId(null);
      onPreview('hover', null);
    },
    [actions, onPreview],
  );

  // Escape lets go of the selected connection, in turn with everything else it dismisses.
  useEscapeLayer(activeEdge !== undefined, () => setSelectedEdgeId(null), activeEdgeId);

  // Delete removes the selected connection. A connection can't have keyboard focus, so
  // the key is listened for on the whole page while one is selected.
  useEffect(() => {
    if (!activeEdge) {
      return;
    }
    const onDeleteKey = (event: globalThis.KeyboardEvent) => {
      if (matchesKey('deleteSkill', event) && !event.defaultPrevented && !isTyping(event.target)) {
        event.preventDefault();
        deleteConnection(activeEdge.source, activeEdge.target);
      }
    };
    document.addEventListener('keydown', onDeleteKey);
    return () => document.removeEventListener('keydown', onDeleteKey);
  }, [activeEdge, deleteConnection]);

  const edgeContext = useMemo<SkillEdgeContextValue>(
    () => ({ onDelete: deleteConnection, onPreview }),
    [deleteConnection, onPreview],
  );

  const playing = mode === 'play';

  const onNodesChange = useCallback(
    (changes: NodeChange<SkillFlowNode>[]) => {
      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          actions.moveSkill(change.id, change.position);
        } else if (change.type === 'dimensions' && change.dimensions) {
          const { id, dimensions } = change;
          setSizes((previous) => ({ ...previous, [id]: dimensions }));
        } else if (change.type === 'select' && !playing) {
          // Selecting one skill deselects the previous one, in either order, so a deselect
          // only clears the selection if it is still that skill.
          const { id, selected } = change;
          onSelectedIdChange((previous) => (selected ? id : previous === id ? null : previous));
        }
        // Removals never arrive: React Flow's delete key is turned off below.
      }
    },
    [actions, onSelectedIdChange, playing],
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

  // One end of the selected connection was dragged to another skill.
  const onReconnect = useCallback(
    (previous: SkillFlowEdge, connection: Connection) =>
      actions.reconnect(previous, { source: connection.source, target: connection.target }),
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

  // In Play mode a card with a skill's details shows beside it. With a mouse or keyboard
  // it goes with the preview: the skill under the pointer or with focus, after the
  // preview's short delay. Touch has neither, so there the card is asked for directly
  // (`peekId`): by pressing and holding a skill, or for the skill that was just tapped.
  const [peekId, setPeekId] = useState<SkillId | null>(null);
  const press = useRef<Press | null>(null);
  const previewedId = preview?.type === 'activate' ? preview.id : null;
  const detailsId = playing ? (peekId ?? previewedId) : null;

  const cancelHold = () => {
    clearTimeout(press.current?.holdTimer);
  };
  useEffect(() => cancelHold, []);

  const onPointerDownCapture = (event: PointerEvent<HTMLDivElement>) => {
    cancelHold();
    const id = nodeIdOf(event.target);
    // A press anywhere else puts away the card that touch asked for, and its preview.
    if (peekId !== null && id !== peekId) {
      setPeekId(null);
      onPreview('hover', null);
    }
    if (!playing || !id || event.pointerType !== 'touch') {
      press.current = null;
      return;
    }
    const current: Press = {
      id,
      x: event.clientX,
      y: event.clientY,
      held: false,
      // Still down after a moment, without moving: a press and hold, which shows the
      // skill's details as hovering it would, and isn't a tap.
      holdTimer: setTimeout(() => {
        current.held = true;
        setPeekId(id);
        // Holding a skill is touch's way to hover it, so it previews the skill as well.
        onPreview('hover', { type: 'activate', id });
        if (feedback.haptics) {
          navigator.vibrate?.(10);
        }
      }, HOLD_MS),
    };
    press.current = current;
  };

  // A finger that moves is panning the canvas, not holding a skill.
  const onPointerMoveCapture = (event: PointerEvent<HTMLDivElement>) => {
    const current = press.current;
    if (
      current &&
      Math.hypot(event.clientX - current.x, event.clientY - current.y) > HOLD_SLOP_PX
    ) {
      cancelHold();
    }
  };

  // In Edit mode the selection follows keyboard focus, so moving between skills with Tab
  // selects each one, with its buttons. In Play mode keyboard focus previews the skill,
  // as the pointer does. Only focus that came from the keyboard: a click focuses a skill
  // too, and that focus stays after the pointer has moved on, so its preview would come
  // back every time the pointer left another skill.
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const id = nodeIdOf(event.target);
    if (!id) {
      return;
    }
    if (!playing) {
      onSelectedIdChange(id);
      setSelectedEdgeId(null);
    } else if (hasKeyboardFocus(event.target)) {
      onPreview('focus', { type: 'activate', id });
    }
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (nodeIdOf(event.target)) {
      onPreview('focus', null);
    }
  };

  // In Play mode a click or tap acts on the skill. In Edit mode it only selects it, which
  // React Flow reports through `onNodesChange`.
  const onNodeClick = (_event: MouseEvent, node: SkillFlowNode) => {
    const current = press.current;
    cancelHold();
    press.current = null;
    if (!playing || current?.held) {
      return; // Lifting the finger after a press and hold isn't a tap.
    }
    onActivate(node.id);
    if (current) {
      // A tap: the details show for the skill that was tapped.
      setPeekId(node.id);
    }
  };

  const nodeContext = useMemo<SkillNodeContextValue>(
    () => ({
      mode,
      detailsId,
      onDismissDetails: () => {
        setPeekId(null);
        onPreviewDismiss();
      },
      onEdit: onEditRequest,
      onDelete: onDeleteRequest,
      onPreview,
    }),
    [mode, detailsId, onPreviewDismiss, onEditRequest, onDeleteRequest, onPreview],
  );

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const id = nodeIdOf(event.target);
    if (!id) {
      return;
    }
    if (playing) {
      if (matchesKey('activateSkill', event)) {
        // Space would otherwise scroll the page; holding a key down acts only once.
        event.preventDefault();
        if (!event.repeat) {
          onActivate(id);
        }
      }
    } else if (matchesKey('editSkill', event)) {
      event.preventDefault();
      if (!event.repeat) {
        onEditRequest(id);
      }
    } else if (matchesKey('deleteSkill', event)) {
      // React Flow's own delete key is turned off below; this replaces it, so deleting
      // always goes through the confirmation. Only the focused node counts.
      event.preventDefault();
      onDeleteRequest(id);
    }
  };

  return (
    <div className={styles.canvas} data-mode={mode}>
      <SkillEdgeContext.Provider value={edgeContext}>
        <SkillNodeContext.Provider value={nodeContext}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={onNodesChange}
            onConnect={onConnect}
            // A pan or zoom by hand. React Flow passes no event when the code moved the view.
            onMoveStart={(event) => event && markViewMoved()}
            onEdgesChange={onEdgesChange}
            onReconnect={onReconnect}
            // The selected connection is drawn over the skills, so its ends can be grabbed
            // where they meet a skill's own handles.
            elevateEdgesOnSelect
            onConnectEnd={onConnectEnd}
            onNodeClick={onNodeClick}
            onNodeMouseEnter={(_, node) =>
              playing && onPreview('hover', { type: 'activate', id: node.id })
            }
            // Skills snap to the grid as they are dragged, and the arrow keys move them a
            // grid step at a time.
            snapToGrid
            snapGrid={SNAP_GRID}
            nodesDraggable={!playing}
            nodesConnectable={!playing}
            elementsSelectable={!playing}
            onNodeMouseLeave={() => onPreview('hover', null)}
            isValidConnection={isValidConnection}
            deleteKeyCode={null}
            multiSelectionKeyCode={null}
            selectionKeyCode={null}
            onKeyDown={onKeyDown}
            onPointerDownCapture={onPointerDownCapture}
            onPointerMoveCapture={onPointerMoveCapture}
            onPointerUpCapture={cancelHold}
            onPointerCancelCapture={cancelHold}
            // On touch screens the browser's own menu would open on a press and hold.
            onNodeContextMenu={(event) => playing && event.preventDefault()}
            onFocus={onFocus}
            onBlur={onBlur}
            aria-label="Skill tree"
          >
            <Background gap={GRID_SIZE} />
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
                  onClick={zoomInBy}
                >
                  <Icon name="plus" />
                </ControlButton>
              </Tooltip>
              <Tooltip label="Zoom out" shortcut={zoomOutKey} side="right">
                <ControlButton
                  aria-label="Zoom out"
                  aria-keyshortcuts={zoomOutKey}
                  disabled={!canZoomOut}
                  onClick={zoomOutBy}
                >
                  <Icon name="minus" />
                </ControlButton>
              </Tooltip>
              <Tooltip label="Fit view" shortcut={fitViewKey} side="right">
                <ControlButton
                  aria-label="Fit view"
                  aria-keyshortcuts={fitViewKey}
                  onClick={fitAll}
                >
                  <Icon name="fit" />
                </ControlButton>
              </Tooltip>
            </Controls>
          </ReactFlow>
        </SkillNodeContext.Provider>
      </SkillEdgeContext.Provider>
      {/* Read by screen readers through each skill's aria-describedby; never shown. */}
      <div hidden>
        <p id={matchNoteId}>Matches the search.</p>
        <p id={instructionsId}>{describeKeys(mode)}</p>
        {descriptions.map(({ id, text }) => (
          <p key={id} id={`${descriptionId}-${id}`}>
            {text}
          </p>
        ))}
      </div>
    </div>
  );
}
