import { memo, useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { ElementBox, ElementContent } from '../CanvasView';
import { CANVAS_H, CANVAS_W, type CanvasElement } from '../schema';
import { clamp, gestureKey } from './geometry';

export interface ViewState {
  z: number;
  x: number;
  y: number;
}

interface Props {
  el: CanvasElement;
  s: number;
  /** Always-fresh zoom + canvas fit, read inside gesture callbacks. */
  viewRef: React.RefObject<ViewState>;
  fitRef: React.RefObject<number>;
  /** Stable callbacks (read through refs by the parent). */
  onSelect: (id: string | null) => void;
  onMove: (id: string, x: number, y: number, key: string) => void;
  disabled?: boolean;
}

/**
 * One canvas element with tap-to-select and drag-to-move. Drag deltas use window-absolute
 * coordinates divided by (fit * zoom) so they are correct at any zoom level on both platforms.
 */
export const EditableElement = memo(function EditableElement({ el, s, viewRef, fitRef, onSelect, onMove, disabled }: Props) {
  const elRef = useRef(el);
  useEffect(() => {
    elRef.current = el;
  }, [el]);
  const drag = useRef({ ax: 0, ay: 0, ex: 0, ey: 0, key: '' });

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .runOnJS(true)
      .maxPointers(1)
      .minDistance(3)
      .enabled(!disabled)
      .onBegin((e) => {
        drag.current = { ax: e.absoluteX, ay: e.absoluteY, ex: elRef.current.x, ey: elRef.current.y, key: gestureKey('move') };
        onSelect(elRef.current.id);
      })
      .onUpdate((e) => {
        const k = (fitRef.current ?? 1) * (viewRef.current?.z ?? 1);
        const cur = elRef.current;
        const x = drag.current.ex + (e.absoluteX - drag.current.ax) / k;
        const y = drag.current.ey + (e.absoluteY - drag.current.ay) / k;
        // Keep the element's center on the page so it can always be grabbed again.
        onMove(
          cur.id,
          clamp(x, -cur.width / 2, CANVAS_W - cur.width / 2),
          clamp(y, -cur.height / 2, CANVAS_H - cur.height / 2),
          drag.current.key,
        );
      });
    const tap = Gesture.Tap()
      .runOnJS(true)
      .enabled(!disabled)
      .maxDistance(10)
      .onEnd((_e, success) => {
        if (success) onSelect(elRef.current.id);
      });
    return Gesture.Race(pan, tap);
  }, [disabled, fitRef, onMove, onSelect, viewRef]);

  return (
    <ElementBox el={el} s={s}>
      {/* The detector wraps a plain native View that exactly covers the element. */}
      <GestureDetector gesture={gesture}>
        <View collapsable={false} style={{ width: el.width * s, height: el.height * s }}>
          <ElementContent el={el} s={s} mode="edit" />
        </View>
      </GestureDetector>
    </ElementBox>
  );
});
