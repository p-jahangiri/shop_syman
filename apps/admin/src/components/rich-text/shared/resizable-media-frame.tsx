import { useEffect, useRef, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';

export interface ResizableMediaFrameProps {
  children: ReactNode;
  editable: boolean;
  selected: boolean;
  /** Inline mode (e.g. inline emoji / inline sticker) vs block mode (e.g. image / block sticker). */
  inline?: boolean;
  /** When true (e.g. block image inside sized wrapper), frame fills 100% of its parent wrapper. */
  fullWidth?: boolean;
  /** Centered alignment doubles horizontal drag delta so dragging one edge feels symmetric. */
  centered?: boolean;
  minPx: number;
  maxPx: number;
  /** Current numeric pixel value (when known) or computed from DOM bounding box on drag start. */
  valuePx?: number | null;
  /** Custom formatter for the live floating dimension badge while dragging. */
  formatBadge?: (px: number) => string;
  onResizeLive?: (nextPx: number) => void;
  onResizeCommit: (nextPx: number) => void;
  onResetSize?: () => void;
}

type HandleSide = 'left' | 'right' | 'corner-br' | 'corner-bl';

export function shouldStopMediaNodeEvent(event: Event): boolean {
  const target = event.target;
  if (!(target instanceof Element)) return false;
  if (
    target.closest('[data-rt-resize-handle]') ||
    target.closest('[data-rt-media-controls]') ||
    target.tagName === 'INPUT' ||
    target.tagName === 'BUTTON' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  ) {
    return true;
  }
  return false;
}

export function ResizableMediaFrame({
  children,
  editable,
  selected,
  inline = false,
  fullWidth = false,
  centered = false,
  minPx,
  maxPx,
  valuePx,
  formatBadge,
  onResizeLive,
  onResizeCommit,
  onResetSize,
}: ResizableMediaFrameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [draggingPx, setDraggingPx] = useState<number | null>(null);

  const callbacksRef = useRef({ onResizeLive, onResizeCommit, centered, inline, minPx, maxPx });
  callbacksRef.current = { onResizeLive, onResizeCommit, centered, inline, minPx, maxPx };

  const activeDragRef = useRef<{
    side: HandleSide;
    startX: number;
    startY: number;
    startPx: number;
    latestPx: number;
  } | null>(null);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const drag = activeDragRef.current;
      if (!drag) return;
      event.preventDefault();
      const { centered: isCentered, inline: isInline, minPx: min, maxPx: max } =
        callbacksRef.current;

      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      const multiplier = isCentered && !isInline ? 2 : 1;

      let delta = 0;
      if (drag.side === 'right') {
        delta = dx * multiplier;
      } else if (drag.side === 'left') {
        delta = -dx * multiplier;
      } else if (drag.side === 'corner-br') {
        delta = (Math.abs(dx) >= Math.abs(dy) ? dx : dy) * multiplier;
      } else {
        delta = (Math.abs(dx) >= Math.abs(dy) ? -dx : dy) * multiplier;
      }

      const nextPx = Math.max(min, Math.min(max, Math.round(drag.startPx + delta)));
      drag.latestPx = nextPx;
      setDraggingPx(nextPx);
      callbacksRef.current.onResizeLive?.(nextPx);
    };

    const onPointerUp = () => {
      const drag = activeDragRef.current;
      if (!drag) return;
      activeDragRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      const finalPx = drag.latestPx;
      setDraggingPx(null);
      callbacksRef.current.onResizeCommit(finalPx);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  function startDrag(side: HandleSide, event: React.PointerEvent<HTMLDivElement>) {
    if (!editable || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();

    const el = containerRef.current;
    const measured =
      typeof valuePx === 'number' && Number.isFinite(valuePx)
        ? valuePx
        : el
          ? Math.round(el.getBoundingClientRect().width)
          : minPx;
    const clampedStart = Math.max(minPx, Math.min(maxPx, measured));

    activeDragRef.current = {
      side,
      startX: event.clientX,
      startY: event.clientY,
      startPx: clampedStart,
      latestPx: clampedStart,
    };
    document.body.style.cursor = side === 'left' || side === 'right' ? 'ew-resize' : 'nwse-resize';
    document.body.style.userSelect = 'none';
    setDraggingPx(clampedStart);
    onResizeLive?.(clampedStart);
  }

  function blockProseMirror(event: React.SyntheticEvent) {
    event.preventDefault();
    event.stopPropagation();
  }

  const showHandles = editable && (selected || draggingPx !== null);

  const handleCommonProps = {
    'data-rt-resize-handle': 'true',
    draggable: false,
    onMouseDown: blockProseMirror,
    onDragStart: blockProseMirror,
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
    onDoubleClick: (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onResetSize?.();
    },
  };

  return (
    <Box
      ref={containerRef}
      component={inline ? 'span' : 'div'}
      className={`rt-resizable-frame ${selected ? 'is-selected' : ''} ${draggingPx !== null ? 'is-resizing' : ''} ${inline ? 'is-inline' : ''}`}
      sx={{
        position: 'relative',
        display: inline ? 'inline-flex' : fullWidth ? 'flex' : 'inline-flex',
        width: fullWidth && !inline ? '100%' : undefined,
        alignItems: 'center',
        justifyContent: 'center',
        maxWidth: '100%',
        verticalAlign: inline ? 'middle' : undefined,
        '&:hover .rt-resize-handle': editable ? { opacity: 1 } : undefined,
      }}
    >
      {children}

      {editable ? (
        <>
          <div
            {...handleCommonProps}
            role="separator"
            aria-orientation="vertical"
            aria-label="تغییر اندازه از سمت چپ"
            title="بکشید برای تغییر اندازه (دوبار کلیک = بازنشانی)"
            className={`rt-resize-handle rt-resize-left ${showHandles ? 'is-visible' : ''}`}
            onPointerDown={(e) => startDrag('left', e)}
          />
          <div
            {...handleCommonProps}
            role="separator"
            aria-orientation="vertical"
            aria-label="تغییر اندازه از سمت راست"
            title="بکشید برای تغییر اندازه (دوبار کلیک = بازنشانی)"
            className={`rt-resize-handle rt-resize-right ${showHandles ? 'is-visible' : ''}`}
            onPointerDown={(e) => startDrag('right', e)}
          />
          <div
            {...handleCommonProps}
            role="presentation"
            title="تغییر اندازه از گوشه (دوبار کلیک = بازنشانی)"
            className={`rt-resize-handle rt-resize-corner-br ${showHandles ? 'is-visible' : ''}`}
            onPointerDown={(e) => startDrag('corner-br', e)}
          />
          <div
            {...handleCommonProps}
            role="presentation"
            title="تغییر اندازه از گوشه (دوبار کلیک = بازنشانی)"
            className={`rt-resize-handle rt-resize-corner-bl ${showHandles ? 'is-visible' : ''}`}
            onPointerDown={(e) => startDrag('corner-bl', e)}
          />
        </>
      ) : null}

      {draggingPx !== null ? (
        <span className="rt-resize-badge" contentEditable={false}>
          {formatBadge ? formatBadge(draggingPx) : `${draggingPx}px`}
        </span>
      ) : null}
    </Box>
  );
}
