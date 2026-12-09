import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import {
  createContext,
  useContext,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
} from 'react';
import styles from './Tooltip.module.css';

interface TooltipProps {
  /** What the tooltip says. */
  label: string;
  /** The control's keyboard shortcut, shown after the label, such as "N". */
  shortcut?: string;
  /** Preferred side. The tooltip flips to another side when there is no room. */
  side?: 'top' | 'right' | 'bottom' | 'left';
  /** The element the tooltip describes. Must be a single element that accepts a ref. */
  children: ReactNode;
}

/*
 * Whether focus is moving because the user pressed Tab. The flag is set as the key goes
 * down and cleared right after: the browser moves focus in between.
 */
let tabbing = false;
if (typeof document !== 'undefined') {
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Tab') {
        tabbing = true;
        setTimeout(() => {
          tabbing = false;
        });
      }
    },
    true,
  );
}

/**
 * Focus opens a tooltip only when the user tabbed to the control. Focus also arrives in
 * other ways, such as a dialog handing it back to the button that opened it. A tooltip
 * opened then would stay until the user did something else, since nothing moved to close
 * it. Stopping the event here keeps the tooltip closed.
 */
function ignoreFocusUnlessTabbing(event: FocusEvent) {
  if (!tabbing) {
    event.preventDefault();
  }
}

/** Whether a `TooltipProvider` is above, so a tooltip used without one can add its own. */
const ProvidedContext = createContext(false);

/**
 * A tooltip shown on hover and when tabbed to, for controls that show only an icon.
 * The control still needs its own accessible name; the tooltip is for people who can see
 * the icon and wonder what it does.
 *
 *   <Tooltip label="Add skill" shortcut="N">
 *     <button aria-label="Add skill">…</button>
 *   </Tooltip>
 */
export function Tooltip({ label, shortcut, side = 'bottom', children }: TooltipProps) {
  const provided = useContext(ProvidedContext);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // A modal dialog is drawn above everything outside it, so a tooltip for a control in
  // one has to be placed inside that dialog to be seen.
  const [container, setContainer] = useState<HTMLElement | null>(null);

  const tooltip = (
    <TooltipPrimitive.Root
      onOpenChange={(open) => {
        if (open) {
          setContainer(triggerRef.current?.closest('dialog') ?? null);
        }
      }}
    >
      <TooltipPrimitive.Trigger asChild ref={triggerRef} onFocus={ignoreFocusUnlessTabbing}>
        {children}
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal container={container ?? undefined}>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className={styles.tooltip}
        >
          {label}
          {shortcut && <kbd className={styles.shortcut}>{shortcut}</kbd>}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
  return provided ? tooltip : <TooltipProvider>{tooltip}</TooltipProvider>;
}

/**
 * Makes sure there is a `TooltipProvider` above `children`, adding one if there isn't. For
 * anything built on the same tooltip parts that might be used outside the app's provider.
 */
export function EnsureTooltipProvider({ children }: { children: ReactNode }) {
  return useContext(ProvidedContext) ? children : <TooltipProvider>{children}</TooltipProvider>;
}

/**
 * Shares the hover delay between the tooltips inside it: after one has shown, moving to a
 * nearby control shows the next one at once.
 */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <ProvidedContext.Provider value={true}>
      <TooltipPrimitive.Provider delayDuration={400} skipDelayDuration={300}>
        {children}
      </TooltipPrimitive.Provider>
    </ProvidedContext.Provider>
  );
}
