import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';

import { styles } from '@myfinances/components/styles';

import { hapticThresholdCrossed } from '#util/haptics';

// Long enough not to be a tap, short enough not to feel like waiting.
const HOLD_MS = 300;
// Moving this far before the hold ends is a scroll or a swipe.
const TOLERANCE = 8;
// Holding a row this close to the edge of the screen scrolls the list.
const SCROLL_EDGE = 120;
const SCROLL_STEP = 8;

type Gesture = {
  id: string;
  from: number;
  to: number;
  x: number;
  y: number;
  pointerY: number;
  // Of every sibling, as rows need not be the same height.
  heights: number[];
  isDragging: boolean;
  element: HTMLElement;
  timer: number;
  scroller: HTMLElement | null;
  scrollStart: number;
  interval?: number;
};

type Drag = {
  id: string;
  from: number;
  to: number;
  offset: number;
  height: number;
};

const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);

// The place a row lands once it covers half of the neighbor it passes.
export function getDropIndex(heights: number[], from: number, offset: number) {
  let to = from;
  let passed = 0;
  while (to + 1 < heights.length && offset > passed + heights[to + 1] / 2) {
    to += 1;
    passed += heights[to];
  }
  while (to > 0 && -offset > passed + heights[to - 1] / 2) {
    to -= 1;
    passed += heights[to];
  }
  return to;
}

export function moveItem<T>(items: readonly T[], from: number, to: number) {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

function findScroller(element: HTMLElement) {
  let node = element.parentElement;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (
      /auto|scroll/.test(overflowY) &&
      node.scrollHeight > node.clientHeight
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

// Hold a row, then drag it up or down: it follows the finger and the others
// make room.
export function useHoldToReorder(
  savedIds: readonly string[],
  // `targetId` is the row it now comes before, or null at the end.
  onMove: (id: string, targetId: string | null) => void,
) {
  // Shows the new order at once, until the saved one arrives.
  const [moved, setMoved] = useState<{ from: string; ids: string[] } | null>(
    null,
  );
  const savedKey = savedIds.join();
  const ids = moved?.from === savedKey ? moved.ids : [...savedIds];
  const [list, setList] = useState<HTMLElement | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const gesture = useRef<Gesture | null>(null);
  // The release of a drag still looks like a tap to the row under it.
  const didDrag = useRef(false);

  useEffect(() => {
    if (!list) return;
    // Only a listener that isn't passive can hold the page still, and it also
    // keeps pull-to-refresh out of the drag.
    const onTouchMove = (event: TouchEvent) => {
      if (gesture.current?.isDragging) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    list.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => list.removeEventListener('touchmove', onTouchMove);
  }, [list]);

  function follow() {
    const current = gesture.current;
    if (!current?.isDragging) return;
    const scrolled = (current.scroller?.scrollTop ?? 0) - current.scrollStart;
    const distance = current.pointerY - current.y + scrolled;
    const { from, heights } = current;
    const offset = Math.max(
      -sum(heights.slice(0, from)),
      Math.min(sum(heights.slice(from + 1)), distance),
    );
    const to = getDropIndex(heights, from, offset);
    if (to !== current.to) {
      current.to = to;
      hapticThresholdCrossed();
    }
    setDrag({
      id: current.id,
      from: current.from,
      to,
      offset,
      height: current.heights[current.from],
    });
  }

  function finish() {
    const current = gesture.current;
    gesture.current = null;
    if (!current) return null;
    window.clearTimeout(current.timer);
    window.clearInterval(current.interval);
    setDrag(null);
    return current;
  }

  function start() {
    const current = gesture.current;
    if (!current) return;
    current.isDragging = true;
    didDrag.current = true;
    current.scroller = findScroller(current.element);
    current.scrollStart = current.scroller?.scrollTop ?? 0;
    current.interval = window.setInterval(() => {
      const { scroller, pointerY } = current;
      const step =
        pointerY < SCROLL_EDGE
          ? -SCROLL_STEP
          : pointerY > window.innerHeight - SCROLL_EDGE
            ? SCROLL_STEP
            : 0;
      if (scroller && step) {
        scroller.scrollTop += step;
        follow();
      }
    }, 16);
    hapticThresholdCrossed();
    follow();
  }

  function getItemProps(id: string) {
    const index = ids.indexOf(id);
    const isDragged = drag?.id === id;
    let shift = 0;
    if (drag) {
      if (isDragged) {
        shift = drag.offset;
      } else if (index > drag.from && index <= drag.to) {
        shift = -drag.height;
      } else if (index < drag.from && index >= drag.to) {
        shift = drag.height;
      }
    }

    return {
      'data-reorder-id': id,
      'data-dragging': isDragged || undefined,
      style: {
        position: 'relative' as const,
        transform: shift ? `translateY(${shift}px)` : undefined,
        // The dragged row keeps up with the finger; the others glide.
        transition: drag && !isDragged ? 'transform 160ms ease-out' : 'none',
        zIndex: isDragged ? 1 : 0,
        ...(isDragged && {
          boxShadow: styles.shadowLarge.boxShadow,
          scale: '1.02',
        }),
      },
    };
  }

  // For what is held to drag: the row itself or a part of it.
  function getHandleProps(id: string) {
    return {
      style: { touchAction: 'pan-y', userSelect: 'none' as const },
      onPointerDownCapture(event: PointerEvent<HTMLElement>) {
        finish();
        didDrag.current = false;
        if (event.button !== 0) return;
        const element =
          event.currentTarget.closest<HTMLElement>('[data-reorder-id]');
        if (!element?.parentElement) return;
        const index = ids.indexOf(id);
        const heights = [...element.parentElement.children]
          .filter(child => child instanceof HTMLElement)
          .filter(child => child.hasAttribute('data-reorder-id'))
          .map(child => child.offsetHeight);
        gesture.current = {
          id,
          from: index,
          to: index,
          x: event.clientX,
          y: event.clientY,
          pointerY: event.clientY,
          heights,
          isDragging: false,
          element: event.currentTarget,
          timer: window.setTimeout(start, HOLD_MS),
          scroller: null,
          scrollStart: 0,
        };
      },
      onPointerMoveCapture(event: PointerEvent<HTMLElement>) {
        const current = gesture.current;
        if (!current) return;
        current.pointerY = event.clientY;
        if (current.isDragging) {
          // Keeps the row's swipe from answering the same movement.
          event.stopPropagation();
          current.element.setPointerCapture?.(event.pointerId);
          follow();
        } else if (
          Math.abs(event.clientX - current.x) > TOLERANCE ||
          Math.abs(event.clientY - current.y) > TOLERANCE
        ) {
          finish();
        }
      },
      onPointerUpCapture() {
        const current = finish();
        if (current?.isDragging && current.to !== current.from) {
          const next = moveItem(ids, current.from, current.to);
          setMoved({ from: savedKey, ids: next });
          onMove(current.id, next[current.to + 1] ?? null);
        }
      },
      onPointerCancelCapture() {
        finish();
      },
      onContextMenu(event: MouseEvent) {
        event.preventDefault();
      },
    };
  }

  return {
    ids,
    listRef: setList,
    getItemProps,
    getHandleProps,
    consumeDrag: () => {
      const dragged = didDrag.current;
      didDrag.current = false;
      return dragged;
    },
  };
}
