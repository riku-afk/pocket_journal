import { AlignCenter, AlignLeft, AlignRight, Camera, ImagePlus, Minus, Plus, Type, X } from 'lucide-react-native';
import { memo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button, Chip, IconButton } from '@/components/ui/controls';
import { MemoryPhoto } from '@/components/ui/scrap';
import { Txt } from '@/components/ui/Txt';
import { editorFonts, fonts, radius } from '@/constants/theme';
import { useTheme } from '@/context/app';
import type { Memory } from '@/db/memories';

import { borderOptions } from '../CanvasView';
import { paperById, papers } from '../papers';
import type { CanvasElement, ElementStyle, PhotoFrameId } from '../schema';
import { stickerCategories, StickerArt, stickerCatalog, type StickerCategory, type StickerDef } from '../stickers';
import { TemplatePreview } from '../TemplatePreview';
import { templates, blankTemplate } from '../templates';

export type Tool = 'photos' | 'background' | 'stickers' | 'text' | 'frames' | 'templates';

export const TEXT_COLORS = ['#4E4037', '#80634F', '#C98583', '#B5605E', '#92947A', '#5E6248', '#4E6A75', '#2B2420', '#FFF8EC', '#FFFFFF'];

export function Panel({ title, onClose, children, scroll = true }: { title: string; onClose: () => void; children: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: t.surface, borderColor: t.line }]}>
      <View style={styles.panelHead}>
        <Txt v="kicker" tone="soft">
          {title}
        </Txt>
        <IconButton icon={X} label={`Close ${title}`} size={30} tone="plain" onPress={onClose} />
      </View>
      {scroll ? (
        <ScrollView style={{ maxHeight: 232 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </View>
  );
}

const hRow = { paddingHorizontal: 14, gap: 10, alignItems: 'center' as const };

/* ------------------------------ photos ------------------------------ */

export const PhotosPanel = memo(function PhotosPanel({
  memories,
  busy,
  onGallery,
  onCamera,
  onMemory,
  onClose,
  hasEmptySlot,
}: {
  memories: Memory[];
  busy: boolean;
  onGallery: () => void;
  onCamera: () => void;
  onMemory: (m: Memory) => void;
  onClose: () => void;
  hasEmptySlot: boolean;
}) {
  return (
    <Panel title="Photos" onClose={onClose}>
      <View style={styles.row}>
        <Button label="Gallery" icon={ImagePlus} variant="soft" small loading={busy} onPress={onGallery} />
        <Button label="Camera" icon={Camera} variant="olive" small disabled={busy} onPress={onCamera} />
        <Txt v="small" tone="faint" style={{ flex: 1 }}>
          {hasEmptySlot ? 'Fills the empty photo spots first.' : 'Pick several at once.'}
        </Txt>
      </View>
      <Txt v="small" tone="soft" style={{ paddingHorizontal: 14, marginTop: 4 }}>
        From your memories
      </Txt>
      {memories.length === 0 ? (
        <Txt v="small" tone="faint" style={{ paddingHorizontal: 14, paddingTop: 6 }}>
          Saved memories will show up here.
        </Txt>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[hRow, { paddingVertical: 8 }]}>
          {memories.map((m) => (
            <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`Add photo ${m.title || 'Untitled'}`} onPress={() => onMemory(m)}>
              <MemoryPhoto path={m.photoUri} style={{ width: 64, height: 64, borderRadius: radius.sm }} />
            </Pressable>
          ))}
        </ScrollView>
      )}
    </Panel>
  );
});

/* ---------------------------- backgrounds --------------------------- */

export const BackgroundPanel = memo(function BackgroundPanel({
  current,
  onPick,
  onClose,
}: {
  current?: string;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const t = useTheme();
  return (
    <Panel title="Background paper" onClose={onClose} scroll={false}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[hRow, { paddingVertical: 8, paddingBottom: 14 }]}>
        {papers.map((p) => {
          const on = paperById(current).id === p.id;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={p.label}
              accessibilityState={{ selected: on }}
              onPress={() => onPick(p.id)}
              style={{ alignItems: 'center', gap: 6 }}>
              <View style={[styles.swatch, { backgroundColor: p.swatch, borderColor: on ? t.accent : t.line, borderWidth: on ? 3 : 1 }]}>
                {p.id === 'gingham' ? <View style={styles.gingham} /> : null}
                {p.id === 'notebook' ? <View style={styles.notebook} /> : null}
              </View>
              <Txt v="small" style={{ fontSize: 11 }} tone={on ? 'ink' : 'faint'}>
                {p.label}
              </Txt>
            </Pressable>
          );
        })}
      </ScrollView>
    </Panel>
  );
});

/* ----------------------------- stickers ----------------------------- */

export const StickersPanel = memo(function StickersPanel({ onAdd, onClose }: { onAdd: (def: StickerDef) => void; onClose: () => void }) {
  const [cat, setCat] = useState<StickerCategory>('washi');
  const items = stickerCatalog.filter((s) => s.category === cat);
  return (
    <Panel title="Stickers & decorations" onClose={onClose} scroll={false}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[hRow, { paddingBottom: 8 }]}>
        {stickerCategories.map((c) => (
          <Chip key={c.id} label={c.label} selected={cat === c.id} onPress={() => setCat(c.id)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[hRow, { paddingVertical: 6, paddingBottom: 14 }]}>
        {items.map((def) => {
          const wide = def.text ? 120 : Math.min(120, Math.max(56, 76 * (def.vw / def.vh)));
          const h = def.text ? 40 : Math.min(76, wide * (def.vh / def.vw));
          return (
            <Pressable key={def.id} accessibilityRole="button" accessibilityLabel={`Add ${def.label}`} onPress={() => onAdd(def)} style={styles.stickerCell}>
              <View style={{ width: wide, height: h }}>
                <StickerArt id={def.id} width={wide} height={h} />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Panel>
  );
});

/* -------------------------------- text ------------------------------ */

export const TextPanel = memo(function TextPanel({
  selected,
  onAdd,
  onChange,
  onClose,
}: {
  selected?: CanvasElement;
  onAdd: (kind: 'text' | 'date' | 'caption') => void;
  onChange: (patch: Partial<CanvasElement>, style?: Partial<ElementStyle>, key?: string) => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const st = selected?.style ?? {};
  const size = st.fontSize ?? 64;
  return (
    <Panel title="Text" onClose={onClose}>
      <View style={styles.row}>
        <Button label="Text" icon={Type} variant="soft" small onPress={() => onAdd('text')} />
        <Button label="Date label" variant="olive" small onPress={() => onAdd('date')} />
        <Button label="Caption" variant="soft" small onPress={() => onAdd('caption')} />
      </View>

      {selected ? (
        <View style={{ paddingHorizontal: 14, gap: 12, marginTop: 6 }}>
          <TextInput
            value={selected.content ?? ''}
            onChangeText={(v) => onChange({ content: v }, undefined, `text-${selected.id}`)}
            multiline
            placeholder="Type something…"
            placeholderTextColor={t.inkFaint}
            style={[styles.textInput, { color: t.ink, borderColor: t.line }]}
            accessibilityLabel="Text content"
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {editorFonts.map((f) => (
              <Pressable
                key={f.id}
                accessibilityRole="button"
                accessibilityLabel={`Font ${f.label}`}
                accessibilityState={{ selected: st.fontId === f.id }}
                onPress={() => onChange({}, { fontId: f.id })}
                style={[styles.fontChip, { borderColor: st.fontId === f.id ? t.accent : t.line, backgroundColor: st.fontId === f.id ? t.accentSoft : t.bg }]}>
                <Txt style={{ fontFamily: f.family, fontSize: 18, lineHeight: 22 }}>{f.label}</Txt>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.row2}>
            <IconButton icon={Minus} label="Smaller text" size={36} onPress={() => onChange({}, { fontSize: Math.max(24, size - 6) })} />
            <Txt v="label" style={{ minWidth: 38, textAlign: 'center' }}>
              {Math.round(size)}
            </Txt>
            <IconButton icon={Plus} label="Larger text" size={36} onPress={() => onChange({}, { fontSize: Math.min(220, size + 6) })} />
            <View style={{ flex: 1 }} />
            {([['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]] as const).map(([a, Icon]) => (
              <IconButton key={a} icon={Icon} label={`Align ${a}`} size={36} active={(st.align ?? 'left') === a} onPress={() => onChange({}, { align: a })} />
            ))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, alignItems: 'center' }}>
            {TEXT_COLORS.map((c) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={`Text color ${c}`}
                accessibilityState={{ selected: st.color === c }}
                onPress={() => onChange({}, { color: c })}
                style={[styles.colorDot, { backgroundColor: c, borderColor: st.color === c ? t.accent : t.line, borderWidth: st.color === c ? 3 : 1 }]}
              />
            ))}
            <View style={{ width: 8 }} />
            <Chip label="Label" selected={!!st.fill} onPress={() => onChange({}, { fill: st.fill ? undefined : '#FFF8EC' })} />
          </ScrollView>
        </View>
      ) : (
        <Txt v="small" tone="faint" style={{ paddingHorizontal: 14, paddingTop: 8 }}>
          Add text, or tap a text box on the page to restyle it.
        </Txt>
      )}
    </Panel>
  );
});

/* ------------------------------- frames ----------------------------- */

const photoFrames: { id: PhotoFrameId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'classic', label: 'Classic' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'arch', label: 'Arch' },
  { id: 'film', label: 'Film' },
  { id: 'taped', label: 'Taped' },
];

export const FramesPanel = memo(function FramesPanel({
  selectedPhoto,
  border,
  onFrame,
  onCaption,
  onBorder,
  onClose,
}: {
  selectedPhoto?: CanvasElement;
  border?: string;
  onFrame: (id: PhotoFrameId) => void;
  onCaption: (text: string) => void;
  onBorder: (id: string | null) => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const current = selectedPhoto?.style?.frame ?? 'none';
  return (
    <Panel title="Frames" onClose={onClose}>
      <Txt v="small" tone="soft" style={{ paddingHorizontal: 14 }}>
        {selectedPhoto ? 'Photo frame' : 'Select a photo on the page to change its frame.'}
      </Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[hRow, { paddingVertical: 8 }]}>
        {photoFrames.map((f) => (
          <Chip key={f.id} label={f.label} selected={!!selectedPhoto && current === f.id} onPress={() => selectedPhoto && onFrame(f.id)} />
        ))}
      </ScrollView>
      {selectedPhoto && current === 'polaroid' ? (
        <TextInput
          value={selectedPhoto.content ?? ''}
          onChangeText={onCaption}
          placeholder="Polaroid caption"
          placeholderTextColor={t.inkFaint}
          maxLength={40}
          style={[styles.captionInput, { color: t.ink, borderColor: t.line }]}
          accessibilityLabel="Polaroid caption"
        />
      ) : null}
      <Txt v="small" tone="soft" style={{ paddingHorizontal: 14, marginTop: 6 }}>
        Page border
      </Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[hRow, { paddingVertical: 8 }]}>
        <Chip label="None" selected={!border} onPress={() => onBorder(null)} />
        {borderOptions.map((b) => (
          <Chip key={b.id} label={b.label} selected={border === b.id} onPress={() => onBorder(b.id)} />
        ))}
      </ScrollView>
    </Panel>
  );
});

/* ----------------------------- templates ---------------------------- */

export const TemplatesPanel = memo(function TemplatesPanel({
  currentId,
  photo,
  onApply,
  onClose,
}: {
  currentId?: string | null;
  photo?: string | null;
  onApply: (id: string) => void;
  onClose: () => void;
}) {
  const t = useTheme();
  return (
    <Panel title="Templates" onClose={onClose} scroll={false}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[hRow, { paddingVertical: 8, paddingBottom: 14, alignItems: 'flex-start' }]}>
        {[blankTemplate, ...templates].map((tpl) => (
          <Pressable key={tpl.id} accessibilityRole="button" accessibilityLabel={`Apply template ${tpl.name}`} onPress={() => onApply(tpl.id)} style={{ width: 92, gap: 6 }}>
            <View style={{ borderRadius: radius.sm + 2, borderWidth: currentId === tpl.id ? 2.5 : 0, borderColor: t.accent }}>
              <TemplatePreview templateId={tpl.id} width={92} photo={photo} />
            </View>
            <Txt v="small" style={{ fontSize: 11, lineHeight: 14 }} numberOfLines={2} tone={currentId === tpl.id ? 'ink' : 'soft'}>
              {tpl.name}
            </Txt>
          </Pressable>
        ))}
      </ScrollView>
    </Panel>
  );
});

const styles = StyleSheet.create({
  panel: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderWidth: 1, borderBottomWidth: 0, paddingTop: 6 },
  panelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 6 },
  row2: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 64, height: 64, borderRadius: radius.md, overflow: 'hidden' },
  gingham: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(232,169,165,0.35)' },
  notebook: { ...StyleSheet.absoluteFill, borderLeftWidth: 10, borderLeftColor: 'rgba(227,154,154,0.5)' },
  stickerCell: { padding: 8, borderRadius: radius.md, backgroundColor: 'rgba(234,215,192,0.35)', alignItems: 'center', justifyContent: 'center', minHeight: 56 },
  textInput: { fontFamily: fonts.sans, fontSize: 16, minHeight: 56, maxHeight: 96, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, textAlignVertical: 'top' },
  fontChip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1.5, minHeight: 40, justifyContent: 'center' },
  colorDot: { width: 34, height: 34, borderRadius: 17 },
  captionInput: { fontFamily: fonts.hand, fontSize: 20, marginHorizontal: 14, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8 },
});
