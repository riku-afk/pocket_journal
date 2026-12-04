import { memo, useMemo } from 'react';
import { View } from 'react-native';

import { radius, shadow } from '@/constants/theme';

import { DesignFrame } from './CanvasView';
import { CANVAS_H, CANVAS_W } from './schema';
import { buildDesign } from './templates';

/** A miniature, non-interactive render of a template (optionally filled with a photo). */
export const TemplatePreview = memo(function TemplatePreview({
  templateId,
  width,
  photo,
}: {
  templateId: string;
  width: number;
  photo?: string | null;
}) {
  const design = useMemo(
    () =>
      buildDesign(templateId, {
        photos: photo ? [photo, photo, photo, photo] : [],
        dateLabel: '04 DEC 2026',
        title: undefined,
      }),
    [templateId, photo],
  );
  const ppu = width / CANVAS_W;
  return (
    <View pointerEvents="none" style={[{ width, height: CANVAS_H * ppu, borderRadius: radius.sm, overflow: 'hidden' }, shadow]}>
      <DesignFrame design={design} frameW={CANVAS_W} frameH={CANVAS_H} pxPerUnit={ppu} mode="edit" />
    </View>
  );
});
