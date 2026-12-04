import { Image } from 'react-native';

import { toUri } from '@/lib/files';

import { frameLayout } from '../CanvasView';
import { CANVAS_H, CANVAS_W, type CanvasElement, type PhotoFrameId } from '../schema';

let gestureSeq = 0;
/** Unique key per gesture so a whole drag is a single undo step. */
export function gestureKey(prefix: string) {
  gestureSeq += 1;
  return `${prefix}-${gestureSeq}`;
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const rad = (deg: number) => (deg * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;

export function rotateVec(x: number, y: number, degrees: number) {
  const a = rad(degrees);
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
}

/** Natural pixel size of a stored photo (falls back to 4:3 when it cannot be read). */
export function photoAspect(stored: string): Promise<number> {
  const uri = toUri(stored);
  if (!uri) return Promise.resolve(4 / 3);
  return new Promise((resolve) => {
    Image.getSize(
      uri,
      (w, h) => resolve(w > 0 && h > 0 ? w / h : 4 / 3),
      () => resolve(4 / 3),
    );
  });
}

/** A sensible element box for a photo with the given aspect ratio (w / h) inside a frame. */
export function defaultPhotoBox(aspect: number, frame: PhotoFrameId, width = 600) {
  const a = clamp(aspect, 0.5, 2);
  const probe = frameLayout(frame, width, width);
  const innerW = width - probe.padL - probe.padR;
  if (frame === 'polaroid') {
    const innerH = innerW / clamp(a, 0.8, 1.25);
    return { width, height: innerH + width * 0.07 + width * 0.26 };
  }
  const innerH = innerW / a;
  return { width, height: innerH + probe.padT + probe.padB };
}

/** Inner photo area of a photo element, in design units. */
export function photoInner(el: CanvasElement) {
  const L = frameLayout(el.style?.frame ?? 'none', el.width, el.height);
  return { w: el.width - L.padL - L.padR, h: el.height - L.padT - L.padB };
}

/** Where to drop a new element so it is visible and slightly staggered. */
export function dropPosition(width: number, height: number, index = 0) {
  const jitter = (index % 5) * 36;
  return {
    x: clamp((CANVAS_W - width) / 2 + jitter - 72, 20, Math.max(20, CANVAS_W - width - 20)),
    y: clamp((CANVAS_H - height) / 2 + jitter - 120, 20, Math.max(20, CANVAS_H - height - 20)),
  };
}
