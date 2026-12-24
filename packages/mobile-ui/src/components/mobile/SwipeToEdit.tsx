import { useImperativeHandle, useRef, useState } from 'react';
import type { PointerEvent, ReactNode, Ref } from 'react';

import { Button } from '@myfinances/components/button';
import { SvgPencil1 } from '@myfinances/components/icons/v2';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { hapticThresholdCrossed } from '#util/haptics';

const ACTION_WIDTH = 96;
// Past this share of the row, letting go edits right away.
const FULL_SWIPE_RATIO = 0.55;
const INTENT_DISTANCE = 8;

type Drag = {
  x: number;
  y: number;
  base: number;
  width: number;
  isHorizontal: boolean;
  offset: number;
};

export type SwipeHandle = {
  isSwiping: () => boolean;
  // Tells a row press that was really the end of a swipe, or a tap that only
  // closes the open row, and should be ignored.
  consumeSwipe: () => boolean;
};

type SwipeToEditProps = {
  ref?: Ref<SwipeHandle>;
  label: string;
  editLabel: string;
  releaseLabel: string;
  isDisabled?: boolean;
  onEdit: () => void;
  children: ReactNode;
};

// Drag a row to the right to reveal the edit action; drag it further to edit.
export function SwipeToEdit({
  ref,
  label,
  editLabel,
  releaseLabel,
  isDisabled = false,
  onEdit,
  children,
}: SwipeToEditProps) {
  const drag = useRef<Drag | null>(null);
  const didSwipe = useRef(false);
  const [offset, setOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isArmed, setIsArmed] = useState(false);

  function close() {
    setOffset(0);
    setIsArmed(false);
  }

  useImperativeHandle(ref, () => ({
    isSwiping: () => didSwipe.current,
    consumeSwipe: () => {
      if (didSwipe.current) {
        didSwipe.current = false;
        return true;
      }
      if (offset > 0) {
        close();
        return true;
      }
      return false;
    },
  }));

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    didSwipe.current = false;
    if (isDisabled) {
      return;
    }
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      base: offset,
      width: event.currentTarget.offsetWidth || 400,
      isHorizontal: false,
      offset,
    };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current) {
      return;
    }
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.isHorizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < INTENT_DISTANCE) {
        return;
      }
      // A vertical gesture belongs to the list's scroll.
      if (Math.abs(dy) >= Math.abs(dx)) {
        drag.current = null;
        return;
      }
      current.isHorizontal = true;
      didSwipe.current = true;
      setIsDragging(true);
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    event.stopPropagation();

    const next = Math.min(current.width, Math.max(0, current.base + dx));
    const fullAt = current.width * FULL_SWIPE_RATIO;
    const crossed = (limit: number) => current.offset < limit !== next < limit;
    if (crossed(ACTION_WIDTH / 2) || crossed(fullAt)) {
      hapticThresholdCrossed();
    }
    current.offset = next;
    setOffset(next);
    setIsArmed(next >= fullAt);
  }

  function onPointerEnd() {
    const current = drag.current;
    drag.current = null;
    if (!current?.isHorizontal) {
      return;
    }
    // The release still reaches the row, so that its press handling ends; the
    // press itself is ignored through `consumeSwipe`.
    setIsDragging(false);
    if (current.offset >= current.width * FULL_SWIPE_RATIO) {
      close();
      onEdit();
      return;
    }
    setOffset(current.offset > ACTION_WIDTH / 2 ? ACTION_WIDTH : 0);
  }

  const progress = Math.min(1, offset / ACTION_WIDTH);
  const transition = isDragging
    ? 'none'
    : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), width 260ms cubic-bezier(0.22, 1, 0.36, 1)';

  return (
    <View
      data-testid="swipe-to-edit"
      style={{
        position: 'relative',
        width: '100%',
        flexShrink: 0,
        overflow: 'hidden',
        touchAction: 'pan-y',
        userSelect: 'none',
      }}
      onPointerDownCapture={onPointerDown}
      onPointerMoveCapture={onPointerMove}
      onPointerUpCapture={onPointerEnd}
      onPointerCancelCapture={onPointerEnd}
    >
      {offset > 0 && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            width: offset,
            overflow: 'hidden',
            backgroundColor: isArmed
              ? theme.mobileHighlightBackground
              : theme.mobileBadgeBackground,
            transition,
          }}
        >
          <Button
            variant="bare"
            aria-label={editLabel}
            onPress={() => {
              close();
              onEdit();
            }}
            style={{
              height: '100%',
              width: '100%',
              padding: 0,
              borderRadius: 0,
              justifyContent: 'center',
              gap: 8,
              color: theme.mobileContentText,
              opacity: progress,
            }}
          >
            <View
              style={{
                width: 34,
                height: 34,
                flexShrink: 0,
                borderRadius: 34,
                alignItems: 'center',
                justifyContent: 'center',
                border: `1.5px solid ${theme.mobileContentText}`,
                transform: `scale(${isArmed ? 1.15 : 0.6 + 0.4 * progress}) rotate(${isArmed ? -12 : 0}deg)`,
                transition: 'transform 160ms ease-out',
              }}
            >
              <SvgPencil1 width={15} height={15} />
            </View>
            {progress === 1 && (
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                {isArmed ? releaseLabel : label}
              </Text>
            )}
          </Button>
        </View>
      )}
      <View
        style={{
          position: 'relative',
          width: '100%',
          transform: `translateX(${offset}px)`,
          borderRadius: offset > 0 ? '14px 0 0 14px' : 0,
          overflow: 'hidden',
          ...(offset > 0 && { boxShadow: styles.shadowLarge.boxShadow }),
          transition,
        }}
      >
        {children}
      </View>
    </View>
  );
}
