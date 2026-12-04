import { Maximize2, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { palette } from '@/constants/theme';

import type { CanvasElement, PhotoCrop } from '../schema';
import { clamp, deg, gestureKey, photoInner, rotateVec } from './geometry';
import type { ViewState } from './EditableElement';

interface Props {
  el: CanvasElement;
  /** px per design unit (canvas fit) */
  s: number;
  zoom: number;
  viewRef: React.RefObject<ViewState>;
  fitRef: React.RefObject<number>;
  cropping: boolean;
  onTransform: (id: string, patch: { scale: number; rotation: number }, key: string) => void;
  onCrop: (id: string, crop: PhotoCrop, key: string) => void;
  onDelete: (id: string) => void;
}

const ACCENT = '#C98583';

/* eslint-disable react-hooks/refs -- gesture callbacks only run on touch events, never during render */
/** Selection frame with delete + resize/rotate handles, and the crop interaction layer. */
export function SelectionOverlay({ el, s, zoom, viewRef, fitRef, cropping, onTransform, onCrop, onDelete }: Props) {
  const elRef = useRef(el);
  useEffect(() => {
    elRef.current = el;
  }, [el]);
  const start = useRef({ ax: 0, ay: 0, scale: 1, rot: 0, vx: 1, vy: 1, key: '' });

  const k = zoom * el.scale;
  const handle = 36 / k;
  const border = 1.8 / k;

  const transform = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .maxPointers(1)
        .minDistance(0)
        .onBegin((e) => {
          const cur = elRef.current;
          const v = rotateVec((cur.width * cur.scale) / 2, (cur.height * cur.scale) / 2, cur.rotation);
          start.current = { ax: e.absoluteX, ay: e.absoluteY, scale: cur.scale, rot: cur.rotation, vx: v.x, vy: v.y, key: gestureKey('xform') };
        })
        .onUpdate((e) => {
          const kk = (fitRef.current ?? 1) * (viewRef.current?.z ?? 1);
          const st = start.current;
          const vx = st.vx + (e.absoluteX - st.ax) / kk;
          const vy = st.vy + (e.absoluteY - st.ay) / kk;
          const len0 = Math.hypot(st.vx, st.vy) || 1;
          const scale = clamp((st.scale * Math.hypot(vx, vy)) / len0, 0.15, 6);
          let rot = st.rot + deg(Math.atan2(vy, vx) - Math.atan2(st.vy, st.vx));
          rot = ((rot + 180) % 360) - 180;
          // Gentle snapping to upright / quarter turns.
          for (const snap of [-180, -90, 0, 90, 180]) if (Math.abs(rot - snap) < 3) rot = snap;
          onTransform(elRef.current.id, { scale, rotation: rot }, st.key);
        }),
    [fitRef, onTransform, viewRef],
  );

  const cropStart = useRef({ ax: 0, ay: 0, crop: { zoom: 1, x: 0, y: 0 } as PhotoCrop, key: '' });
  const cropGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .runOnJS(true)
      .maxPointers(1)
      .minDistance(1)
      .onBegin((e) => {
        const cur = elRef.current;
        cropStart.current = {
          ax: e.absoluteX,
          ay: e.absoluteY,
          crop: cur.style?.crop ?? { zoom: 1, x: 0, y: 0 },
          key: gestureKey('crop'),
        };
      })
      .onUpdate((e) => {
        const cur = elRef.current;
        const kk = (fitRef.current ?? 1) * (viewRef.current?.z ?? 1);
        const c = cropStart.current.crop;
        const inner = photoInner(cur);
        const maxX = ((c.zoom - 1) / 2) * inner.w;
        const maxY = ((c.zoom - 1) / 2) * inner.h;
        // Screen delta -> design units -> the element's own (unrotated, unscaled) space.
        const local = rotateVec(
          (e.absoluteX - cropStart.current.ax) / kk,
          (e.absoluteY - cropStart.current.ay) / kk,
          -cur.rotation,
        );
        const dx = local.x / cur.scale;
        const dy = local.y / cur.scale;
        onCrop(
          cur.id,
          {
            zoom: c.zoom,
            x: maxX > 0 ? clamp(c.x + dx / maxX, -1, 1) : 0,
            y: maxY > 0 ? clamp(c.y + dy / maxY, -1, 1) : 0,
          },
          cropStart.current.key,
        );
      });
    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onBegin(() => {
        cropStart.current = { ...cropStart.current, crop: elRef.current.style?.crop ?? { zoom: 1, x: 0, y: 0 }, key: gestureKey('crop') };
      })
      .onUpdate((e) => {
        const c = cropStart.current.crop;
        const zoomNext = clamp(c.zoom * e.scale, 1, 4);
        onCrop(elRef.current.id, { zoom: zoomNext, x: zoomNext === 1 ? 0 : c.x, y: zoomNext === 1 ? 0 : c.y }, cropStart.current.key);
      });
    return Gesture.Simultaneous(pan, pinch);
  }, [fitRef, onCrop, viewRef]);

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: el.x * s,
          top: el.y * s,
          width: el.width * s,
          height: el.height * s,
          transform: [{ rotate: `${el.rotation}deg` }, { scale: el.scale }],
        }}>
        <View
          pointerEvents="none"
          style={{
            ...StyleSheet.absoluteFill,
            borderWidth: border,
            borderColor: cropping ? '#FFFDF8' : ACCENT,
            borderStyle: cropping ? 'solid' : 'dashed',
          }}
        />

        {cropping && el.type === 'photo' ? (
          <GestureDetector gesture={cropGesture}>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(78,64,55,0.12)' }]} />
          </GestureDetector>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete selected item"
              onPress={() => onDelete(el.id)}
              style={[styles.handle, { width: handle, height: handle, borderRadius: handle / 2, left: -handle / 2, top: -handle / 2, backgroundColor: '#B4584F' }]}>
              <X size={handle * 0.55} color={palette.white} strokeWidth={3} />
            </Pressable>
            <GestureDetector gesture={transform}>
              <View
                accessibilityLabel="Drag to resize and rotate"
                accessible
                style={[styles.handle, { width: handle, height: handle, borderRadius: handle / 2, right: -handle / 2, bottom: -handle / 2, backgroundColor: ACCENT }]}>
                <Maximize2 size={handle * 0.5} color={palette.white} strokeWidth={3} />
              </View>
            </GestureDetector>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  handle: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderColor: '#FFFDF8', borderWidth: 1 },
});
