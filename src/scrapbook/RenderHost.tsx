import { forwardRef, type ComponentRef, useCallback, useImperativeHandle, useRef, useState } from 'react';
import { PixelRatio, Platform, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { DesignFrame } from './CanvasView';
import type { Design } from './schema';

export interface RenderOptions {
  /** Output size in real pixels. */
  width: number;
  height: number;
  format: 'png' | 'jpg';
  quality?: number;
}

export interface RenderHostHandle {
  /** Renders the design at exactly `width` x `height` pixels and resolves a temporary file URI. */
  render: (design: Design, opts: RenderOptions) => Promise<string>;
}

interface Job {
  design: Design;
  opts: RenderOptions;
  resolve: (uri: string) => void;
  reject: (e: unknown) => void;
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Mounts a dedicated, off-screen copy of the canvas laid out so that one *native pixel* equals
 * one output pixel (layout size = output / PixelRatio). The capture is therefore rendered at the
 * requested resolution, never a stretched preview.
 */
export const RenderHost = forwardRef<RenderHostHandle>(function RenderHost(_props, ref) {
  const [job, setJob] = useState<Job | null>(null);
  const viewRef = useRef<ComponentRef<typeof View>>(null);
  const settled = useRef(new Set<string>());
  const running = useRef(false);
  const queue = useRef<Job[]>([]);

  const pump = useCallback(async (next: Job) => {
    running.current = true;
    settled.current = new Set();
    setJob(next);
    const photoIds = next.design.elements.filter((e) => e.type === 'photo' && e.assetUri).map((e) => e.id);
    try {
      // Wait for the canvas to mount, then for every photo to load (or fail), with a safety timeout.
      await nextFrame();
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline && photoIds.some((id) => !settled.current.has(id))) await wait(60);
      await nextFrame();
      await nextFrame();
      await wait(80);

      const ratio = PixelRatio.get();
      const { width, height, format, quality } = next.opts;
      // iOS interprets width/height in points (x scale); Android in pixels.
      const sizing =
        Platform.OS === 'ios' ? { width: width / ratio, height: height / ratio } : { width, height };
      const uri = await captureRef(viewRef, {
        format,
        quality: format === 'jpg' ? (quality ?? 0.95) : 1,
        result: 'tmpfile',
        ...sizing,
      });
      next.resolve(uri);
    } catch (e) {
      next.reject(e);
    } finally {
      setJob(null);
      running.current = false;
      const waiting = queue.current.shift();
      if (waiting) void pump(waiting);
    }
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      render: (design, opts) =>
        new Promise<string>((resolve, reject) => {
          const j: Job = { design, opts, resolve, reject };
          if (running.current) queue.current.push(j);
          else void pump(j);
        }),
    }),
    [pump],
  );

  const onSettled = useCallback((id: string) => {
    settled.current.add(id);
  }, []);

  if (!job) return null;
  const ratio = PixelRatio.get();
  const { width, height } = job.opts;

  return (
    <View pointerEvents="none" style={styles.offscreen} collapsable={false}>
      <View ref={viewRef} collapsable={false} style={{ width: width / ratio, height: height / ratio }}>
        <DesignFrame
          design={job.design}
          frameW={width}
          frameH={height}
          pxPerUnit={1 / ratio}
          mode="export"
          onSettled={onSettled}
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  // Fully laid out and attached, but positioned outside the visible window.
  offscreen: { position: 'absolute', left: -20000, top: 0 },
});
