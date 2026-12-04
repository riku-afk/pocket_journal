import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowDown,
  ArrowUp,
  BringToFront,
  ChevronLeft,
  Copy,
  Crop,
  Droplet,
  Eye,
  Frame,
  Image as ImageIcon,
  LayoutTemplate,
  Minus,
  Palette,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  SendToBack,
  Share2,
  Sticker,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Alert, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/ui/controls';
import { Txt } from '@/components/ui/Txt';
import { fonts, palette, radius } from '@/constants/theme';
import { useTheme } from '@/context/app';
import { createDesign, getDesign, updateDesign } from '@/db/designs';
import { getMemory, listMemories, type Memory } from '@/db/memories';
import { formatStampDate } from '@/lib/dates';
import { copyStored, deleteStored, fileExists, importFile } from '@/lib/files';
import { DesignFrame, ElementBox, ElementContent } from '@/scrapbook/CanvasView';
import { EditableElement, type ViewState } from '@/scrapbook/editor/EditableElement';
import { clamp, defaultPhotoBox, dropPosition, photoAspect } from '@/scrapbook/editor/geometry';
import {
  BackgroundPanel,
  FramesPanel,
  PhotosPanel,
  StickersPanel,
  TemplatesPanel,
  TEXT_COLORS,
  TextPanel,
  type Tool,
} from '@/scrapbook/editor/panels';
import { SelectionOverlay } from '@/scrapbook/editor/SelectionOverlay';
import { RenderHost, type RenderHostHandle } from '@/scrapbook/RenderHost';
import {
  CANVAS_H,
  CANVAS_W,
  editorReducer,
  initialEditorState,
  makeId,
  type CanvasElement,
  type Design,
  type ElementStyle,
  type PhotoCrop,
  type PhotoFrameId,
} from '@/scrapbook/schema';
import { stickerById, stickerSize, type StickerDef } from '@/scrapbook/stickers';
import { buildDesign, designPhotos, templateById } from '@/scrapbook/templates';

const TOOLS: { id: Tool; label: string; icon: LucideIcon }[] = [
  { id: 'photos', label: 'Photos', icon: ImageIcon },
  { id: 'background', label: 'Paper', icon: Palette },
  { id: 'stickers', label: 'Stickers', icon: Sticker },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'frames', label: 'Frames', icon: Frame },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
];

const TINTS = ['#C98583', '#92947A', '#80634F', '#F0D58A', '#4E6A75', '#FFF8EC'];

export default function EditorScreen() {
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ designId?: string; templateId?: string; memoryId?: string }>();

  const [state, dispatch] = useReducer(editorReducer, [], () => initialEditorState([]));
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState('');
  const [templateId, setTemplateId] = useState<string | null>(params.templateId ?? null);
  const [recordId, setRecordId] = useState<number | null>(params.designId ? Number(params.designId) : null);
  const [memoryId, setMemoryId] = useState<number | null>(params.memoryId ? Number(params.memoryId) : null);
  const [dateLabel, setDateLabel] = useState(() => formatStampDate(new Date()));
  const [tool, setTool] = useState<Tool | null>(null);
  const [croppingId, setCroppingId] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [memories, setMemories] = useState<Memory[]>([]);
  const unsavedFiles = useRef<string[]>([]);
  const host = useRef<RenderHostHandle>(null);

  /* ----------------------------- view / zoom ---------------------------- */
  const [ws, setWs] = useState({ w: 0, h: 0 });
  const [view, setViewState] = useState<ViewState>({ z: 1, x: 0, y: 0 });
  const viewRef = useRef<ViewState>({ z: 1, x: 0, y: 0 });
  const fit = ws.w > 0 ? Math.min((ws.w - 28) / CANVAS_W, (ws.h - 28) / CANVAS_H) : 0.3;
  const fitRef = useRef(fit);
  useEffect(() => {
    fitRef.current = fit;
  }, [fit]);

  const setView = useCallback((next: ViewState) => {
    viewRef.current = next;
    setViewState(next);
  }, []);

  const zoomBy = (factor: number) => {
    const z = clamp(viewRef.current.z * factor, 1, 4);
    setView(z === 1 ? { z: 1, x: 0, y: 0 } : { ...viewRef.current, z });
  };

  const gestureStart = useRef({ z: 1, x: 0, y: 0, ax: 0, ay: 0 });
  /* eslint-disable react-hooks/refs -- gesture callbacks only run on touch events, never during render */
  const canvasGesture = useMemo(() => {
    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onBegin(() => {
        gestureStart.current = { ...gestureStart.current, z: viewRef.current.z };
      })
      .onUpdate((e) => {
        const z = clamp(gestureStart.current.z * e.scale, 1, 4);
        setView(z === 1 ? { z: 1, x: 0, y: 0 } : { ...viewRef.current, z });
      });
    const pan = Gesture.Pan()
      .runOnJS(true)
      .minPointers(2)
      .onBegin((e) => {
        gestureStart.current = { ...gestureStart.current, x: viewRef.current.x, y: viewRef.current.y, ax: e.absoluteX, ay: e.absoluteY };
      })
      .onUpdate((e) => {
        if (viewRef.current.z <= 1) return;
        setView({
          ...viewRef.current,
          x: gestureStart.current.x + (e.absoluteX - gestureStart.current.ax),
          y: gestureStart.current.y + (e.absoluteY - gestureStart.current.ay),
        });
      });
    const tap = Gesture.Tap()
      .runOnJS(true)
      .maxDistance(10)
      .onEnd((_e, ok) => {
        if (ok) dispatch({ type: 'select', id: null });
      });
    return Gesture.Simultaneous(pinch, pan, tap);
  }, [setView]);
  /* eslint-enable react-hooks/refs */

  /* ------------------------------- loading ------------------------------ */
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const mem = params.memoryId ? await getMemory(Number(params.memoryId)) : null;
        if (!alive) return;
        listMemories()
          .then((l) => alive && setMemories(l.slice(0, 30)))
          .catch(() => {});

        if (params.designId) {
          const rec = await getDesign(Number(params.designId));
          if (!alive) return;
          if (!rec) {
            Alert.alert('Design not found', 'It may have been deleted.', [{ text: 'OK', onPress: () => router.back() }]);
            return;
          }
          dispatch({ type: 'load', elements: rec.design.elements });
          setTitle(rec.title);
          setTemplateId(rec.templateId);
          setMemoryId(rec.memoryId);
          setDateLabel(formatStampDate(rec.createdAt));
          setReady(true);
          return;
        }

        let photos: string[] = [];
        if (mem && fileExists(mem.photoUri)) {
          const stored = await copyStored(mem.photoUri, 'scrapbook');
          unsavedFiles.current.push(stored);
          photos = [stored];
        }
        const tid = params.templateId && templateById(params.templateId) ? params.templateId : 'blank';
        const label = formatStampDate(mem?.memoryDate ?? new Date());
        const design = buildDesign(tid, { photos, dateLabel: label, title: mem?.title, caption: mem?.caption });
        if (!alive) return;
        dispatch({ type: 'load', elements: design.elements });
        setTemplateId(tid);
        setDateLabel(label);
        setTitle(mem?.title || templateById(tid)?.name || '');
        setReady(true);
      } catch {
        if (alive) Alert.alert('Could not open the editor', 'Please go back and try again.', [{ text: 'OK', onPress: () => router.back() }]);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------------ selection ----------------------------- */
  const elements = state.elements;
  const selected = useMemo(() => elements.find((e) => e.id === state.selectedId), [elements, state.selectedId]);
  const background = elements.find((e) => e.type === 'background');
  const border = elements.find((e) => e.type === 'frame');
  const design: Design = useMemo(() => ({ version: 1, width: CANVAS_W, height: CANVAS_H, elements }), [elements]);

  /** Crop mode belongs to one photo; it ends automatically when the selection moves elsewhere. */
  const cropping = !!selected && selected.type === 'photo' && croppingId === selected.id;

  const onSelect = useCallback((id: string | null) => {
    dispatch({ type: 'select', id });
    const el = id ? stateRef.current.elements.find((e) => e.id === id) : null;
    if (el?.type === 'text') setTool('text');
    // Empty template photo slot: jump straight to choosing a photo for it.
    if (el?.type === 'photo' && !el.assetUri) setTool('photos');
  }, []);

  const onMove = useCallback((id: string, x: number, y: number, key: string) => dispatch({ type: 'update', id, patch: { x, y }, key }), []);
  const onTransform = useCallback(
    (id: string, patch: { scale: number; rotation: number }, key: string) => dispatch({ type: 'update', id, patch, key }),
    [],
  );
  const onCrop = useCallback(
    (id: string, crop: PhotoCrop, key: string) => dispatch({ type: 'update', id, patch: {}, styleP: { crop }, key }),
    [],
  );
  const onDelete = useCallback((id: string) => dispatch({ type: 'remove', id }), []);

  /* ------------------------------- adding ------------------------------- */
  const addElement = (el: Omit<CanvasElement, 'id' | 'zIndex'>) => dispatch({ type: 'add', elements: [{ ...el, id: makeId(), zIndex: 0 }] });

  /** Imports photos into the scrapbook folder, filling empty template slots first. */
  const placePhotos = async (sources: { uri: string; copy?: boolean }[]) => {
    setBusy(true);
    try {
      const stored: string[] = [];
      for (const src of sources) {
        const path = src.copy ? await copyStored(src.uri, 'scrapbook') : await importFile(src.uri, 'scrapbook');
        unsavedFiles.current.push(path);
        stored.push(path);
      }
      const current = stateRef.current;
      const selectedEl = current.elements.find((e) => e.id === current.selectedId);
      const empties = current.elements
        .filter((e) => e.type === 'photo' && !e.assetUri)
        .sort((a, b) => (a.id === selectedEl?.id ? -1 : b.id === selectedEl?.id ? 1 : a.zIndex - b.zIndex));
      const fresh: CanvasElement[] = [];
      let i = 0;
      for (const path of stored) {
        const slot = empties.shift();
        if (slot) {
          dispatch({ type: 'update', id: slot.id, patch: { assetUri: path }, styleP: { crop: { zoom: 1, x: 0, y: 0 } } });
          continue;
        }
        const aspect = await photoAspect(path);
        const box = defaultPhotoBox(aspect, 'polaroid', 560);
        const pos = dropPosition(box.width, box.height, i++);
        fresh.push({
          id: makeId(),
          type: 'photo',
          ...box,
          ...pos,
          rotation: ((i * 37) % 9) - 4,
          scale: 1,
          zIndex: 0,
          assetUri: path,
          style: { frame: 'polaroid', crop: { zoom: 1, x: 0, y: 0 } },
        });
      }
      if (fresh.length) dispatch({ type: 'add', elements: fresh });
    } catch {
      Alert.alert('Could not add photo', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const pickGallery = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 8, quality: 1 });
      if (!res.canceled && res.assets.length) await placePhotos(res.assets.map((a) => ({ uri: a.uri })));
    } catch {
      Alert.alert('Could not open your photos', 'Please try again.');
    }
  };

  const pickCamera = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return Alert.alert('Camera access is off', 'Allow camera access in your phone’s Settings, or pick from your gallery.');
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      if (!res.canceled && res.assets[0]) await placePhotos([{ uri: res.assets[0].uri }]);
    } catch {
      Alert.alert('Could not open the camera', 'Please try again.');
    }
  };

  const replacePhoto = async () => {
    const sel = stateRef.current.elements.find((e) => e.id === stateRef.current.selectedId);
    if (!sel || sel.type !== 'photo') return;
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (res.canceled || !res.assets[0]) return;
      const path = await importFile(res.assets[0].uri, 'scrapbook');
      unsavedFiles.current.push(path);
      dispatch({ type: 'update', id: sel.id, patch: { assetUri: path }, styleP: { crop: { zoom: 1, x: 0, y: 0 } } });
    } catch {
      Alert.alert('Could not replace the photo', 'Please try again.');
    }
  };

  const addSticker = (def: StickerDef) => {
    const size = stickerSize(def);
    const pos = dropPosition(size.width, size.height, elements.length);
    addElement({
      type: def.type,
      ...size,
      ...pos,
      rotation: def.category === 'washi' ? ((elements.length * 13) % 17) - 8 : 0,
      scale: 1,
      assetUri: def.id,
      style: undefined,
    });
  };

  const addText = (kind: 'text' | 'date' | 'caption') => {
    const base: Record<typeof kind, { content: string; style: ElementStyle; width: number; rotation: number }> = {
      text: { content: 'Your words here', width: 700, rotation: 0, style: { fontId: 'hand', fontSize: 90, color: '#4E4037', align: 'center' } },
      date: { content: dateLabel, width: 520, rotation: 0, style: { fontId: 'type', fontSize: 44, color: '#80634F', align: 'center', fill: '#FFF8EC' } },
      caption: { content: 'a little caption', width: 760, rotation: -2, style: { fontId: 'hand', fontSize: 80, color: '#80634F', align: 'center' } },
    };
    const b = base[kind];
    const pos = dropPosition(b.width, 160, elements.length);
    addElement({ type: 'text', ...pos, width: b.width, height: 160, rotation: b.rotation, scale: 1, content: b.content, style: b.style });
  };

  /* -------------------------- element adjustments ----------------------- */
  const upd = (patch: Partial<CanvasElement>, styleP?: Partial<ElementStyle>, key?: string) => {
    if (selected) dispatch({ type: 'update', id: selected.id, patch, styleP, key });
  };

  const applyTemplate = (id: string) => {
    const run = () => {
      const photos = designPhotos(design);
      const next = buildDesign(id, { photos, dateLabel, title: title || undefined });
      dispatch({ type: 'replace', elements: next.elements });
      setTemplateId(id);
    };
    const hasContent = elements.some((e) => e.type !== 'background');
    if (!hasContent) return run();
    Alert.alert('Switch template?', 'Your photos carry over. Text, stickers and positions will be replaced. You can undo this.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Switch', onPress: run },
    ]);
  };

  /* ------------------------------ save / exit --------------------------- */
  const persist = async (): Promise<number | null> => {
    setSaving(true);
    try {
      let previewUri: string | null = null;
      try {
        const tmp = await host.current?.render(design, { width: 540, height: 675, format: 'jpg', quality: 0.85 });
        if (tmp) previewUri = await importFile(tmp, 'scrapbook', 'jpg');
      } catch {
        previewUri = null; // a missing thumbnail must never block saving the design itself
      }
      const input = { memoryId, title: title.trim(), templateId, design, previewUri };
      let id = recordId;
      if (id) {
        const prev = await getDesign(id);
        await updateDesign(id, { ...input, previewUri: previewUri ?? prev?.previewUri ?? null });
      } else {
        id = await createDesign(input);
        setRecordId(id);
      }
      unsavedFiles.current = [];
      dispatch({ type: 'saved' });
      return id;
    } catch {
      Alert.alert('Could not save', 'Your design is still open. Please try again.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const discardAndLeave = () => {
    unsavedFiles.current.forEach((p) => deleteStored(p));
    unsavedFiles.current = [];
    router.back();
  };

  // Always call the latest persist(): the back handler outlives the render that created it.
  const persistRef = useRef(persist);
  useEffect(() => {
    persistRef.current = persist;
  });

  const requestBack = useCallback(() => {
    const s = stateRef.current;
    if (!s.dirty) return router.back();
    Alert.alert('Save your design?', 'You have changes that are not saved yet.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: discardAndLeave },
      {
        text: 'Save',
        onPress: async () => {
          if (await persistRef.current()) router.back();
        },
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (previewing) {
        setPreviewing(false);
        return true;
      }
      requestBack();
      return true;
    });
    return () => sub.remove();
  }, [requestBack, previewing]);

  const exportNow = async () => {
    const id = state.dirty || !recordId ? await persist() : recordId;
    if (id) router.push({ pathname: '/studio/export', params: { designId: String(id) } });
  };

  /* ------------------------------- rendering ---------------------------- */
  const renderElement = useCallback(
    (el: CanvasElement, s: number) =>
      el.type === 'frame' ? (
        <ElementBox key={el.id} el={el} s={s}>
          <ElementContent el={el} s={s} mode="edit" />
        </ElementBox>
      ) : (
        <EditableElement key={el.id} el={el} s={s} viewRef={viewRef} fitRef={fitRef} onSelect={onSelect} onMove={onMove} />
      ),
    [onMove, onSelect],
  );

  const canvas = useMemo(
    () => <DesignFrame design={design} frameW={CANVAS_W} frameH={CANVAS_H} pxPerUnit={fit} mode="edit" renderElement={renderElement} />,
    [design, fit, renderElement],
  );

  const cw = CANVAS_W * fit;
  const ch = CANVAS_H * fit;
  const firstPhoto = designPhotos(design)[0] ?? null;
  const hasEmptySlot = elements.some((e) => e.type === 'photo' && !e.assetUri);
  const canUndo = state.past.length > 0;
  const canRedo = state.future.length > 0;

  const closePanel = useCallback(() => setTool(null), []);
  const frameChange = useCallback(
    (id: PhotoFrameId) => selected && dispatch({ type: 'update', id: selected.id, patch: {}, styleP: { frame: id } }),
    [selected],
  );

  if (!ready) {
    return (
      <View style={[styles.flex, { backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }]}>
        <Txt v="hand">Opening your page…</Txt>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: t.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <IconButton icon={ChevronLeft} label="Back" size={40} onPress={requestBack} />
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Untitled design"
          placeholderTextColor={t.inkFaint}
          maxLength={60}
          style={[styles.title, { color: t.ink }]}
          accessibilityLabel="Design title"
        />
        <IconButton icon={Undo2} label="Undo" size={38} disabled={!canUndo} onPress={() => dispatch({ type: 'undo' })} />
        <IconButton icon={Redo2} label="Redo" size={38} disabled={!canRedo} onPress={() => dispatch({ type: 'redo' })} />
        <IconButton icon={Eye} label="Preview" size={38} onPress={() => { dispatch({ type: 'select', id: null }); setPreviewing(true); }} />
        <IconButton icon={Share2} label="Export" size={38} tone="accent" onPress={exportNow} disabled={saving} />
      </View>

      {/* Workspace */}
      <GestureDetector gesture={canvasGesture}>
        <View style={styles.workspace} onLayout={(e) => setWs({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
          <View
            style={{
              width: cw,
              height: ch,
              transform: [{ translateX: view.x }, { translateY: view.y }, { scale: view.z }],
            }}>
            <View style={styles.canvasShadow}>{canvas}</View>
            {selected && selected.type !== 'background' && selected.type !== 'frame' ? (
              <SelectionOverlay
                el={selected}
                s={fit}
                zoom={view.z}
                viewRef={viewRef}
                fitRef={fitRef}
                cropping={cropping}
                onTransform={onTransform}
                onCrop={onCrop}
                onDelete={onDelete}
              />
            ) : null}
          </View>

          <View style={styles.zoom}>
            <IconButton icon={ZoomOut} label="Zoom out" size={34} disabled={view.z <= 1} onPress={() => zoomBy(1 / 1.4)} />
            <Pressable accessibilityRole="button" accessibilityLabel="Reset zoom" onPress={() => setView({ z: 1, x: 0, y: 0 })}>
              <Txt v="label" style={{ minWidth: 44, textAlign: 'center' }}>
                {Math.round(view.z * 100)}%
              </Txt>
            </Pressable>
            <IconButton icon={ZoomIn} label="Zoom in" size={34} disabled={view.z >= 4} onPress={() => zoomBy(1.4)} />
          </View>
        </View>
      </GestureDetector>

      {/* Contextual actions for the selected item */}
      {selected && selected.type !== 'background' && selected.type !== 'frame' ? (
        <View style={[styles.actionBar, { backgroundColor: t.surface, borderColor: t.line }]}>
          {cropping && selected.type === 'photo' ? (
            <CropBar
              crop={selected.style?.crop ?? { zoom: 1, x: 0, y: 0 }}
              onZoom={(z) => upd({}, { crop: { zoom: z, x: z === 1 ? 0 : (selected.style?.crop?.x ?? 0), y: z === 1 ? 0 : (selected.style?.crop?.y ?? 0) } })}
              onDone={() => setCroppingId(null)}
            />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actions}>
              {selected.type === 'photo' ? (
                <>
                  <Act icon={Crop} label="Crop" onPress={() => setCroppingId(selected.id)} />
                  <Act icon={RefreshCw} label="Replace" onPress={replacePhoto} />
                </>
              ) : null}
              <Act icon={RotateCcw} label="Left" onPress={() => upd({ rotation: ((selected.rotation - 15 + 180) % 360) - 180 })} />
              <Act icon={RotateCw} label="Right" onPress={() => upd({ rotation: ((selected.rotation + 15 + 180) % 360) - 180 })} />
              <Act icon={Minus} label="Smaller" onPress={() => upd({ scale: clamp(selected.scale * 0.9, 0.15, 6) })} />
              <Act icon={Plus} label="Bigger" onPress={() => upd({ scale: clamp(selected.scale * 1.1, 0.15, 6) })} />
              <Act icon={BringToFront} label="To front" onPress={() => dispatch({ type: 'order', id: selected.id, to: 'front' })} />
              <Act icon={ArrowUp} label="Forward" onPress={() => dispatch({ type: 'order', id: selected.id, to: 'forward' })} />
              <Act icon={ArrowDown} label="Back one" onPress={() => dispatch({ type: 'order', id: selected.id, to: 'backward' })} />
              <Act icon={SendToBack} label="To back" onPress={() => dispatch({ type: 'order', id: selected.id, to: 'back' })} />
              {selected.type === 'sticker' && stickerIsTintable(selected) ? (
                <Act
                  icon={Droplet}
                  label="Color"
                  onPress={() => {
                    const i = TINTS.indexOf(selected.style?.tint ?? '');
                    upd({}, { tint: TINTS[(i + 1) % TINTS.length] });
                  }}
                />
              ) : null}
              {selected.type === 'text' ? (
                <Act
                  icon={Droplet}
                  label="Color"
                  onPress={() => {
                    const i = TEXT_COLORS.indexOf(selected.style?.color ?? '');
                    upd({}, { color: TEXT_COLORS[(i + 1) % TEXT_COLORS.length] });
                  }}
                />
              ) : null}
              <Act icon={Copy} label="Duplicate" onPress={() => dispatch({ type: 'duplicate', id: selected.id })} />
              <Act icon={Trash2} label="Delete" danger onPress={() => dispatch({ type: 'remove', id: selected.id })} />
            </ScrollView>
          )}
        </View>
      ) : null}

      {/* Active tool panel */}
      {tool === 'photos' ? (
        <PhotosPanel
          memories={memories}
          busy={busy}
          hasEmptySlot={hasEmptySlot}
          onGallery={pickGallery}
          onCamera={pickCamera}
          onMemory={(m) => {
            if (!fileExists(m.photoUri)) return Alert.alert('Photo missing', 'That memory’s photo file is no longer on this phone.');
            void placePhotos([{ uri: m.photoUri, copy: true }]);
          }}
          onClose={closePanel}
        />
      ) : null}
      {tool === 'background' ? (
        <BackgroundPanel current={background?.style?.paper} onPick={(id) => dispatch({ type: 'setBackground', paper: id })} onClose={closePanel} />
      ) : null}
      {tool === 'stickers' ? <StickersPanel onAdd={addSticker} onClose={closePanel} /> : null}
      {tool === 'text' ? (
        <TextPanel selected={selected?.type === 'text' ? selected : undefined} onAdd={addText} onChange={upd} onClose={closePanel} />
      ) : null}
      {tool === 'frames' ? (
        <FramesPanel
          selectedPhoto={selected?.type === 'photo' ? selected : undefined}
          border={border?.assetUri}
          onFrame={frameChange}
          onCaption={(text) => upd({ content: text }, undefined, `caption-${selected?.id}`)}
          onBorder={(id) => dispatch({ type: 'setBorder', frameId: id })}
          onClose={closePanel}
        />
      ) : null}
      {tool === 'templates' ? <TemplatesPanel currentId={templateId} photo={firstPhoto} onApply={applyTemplate} onClose={closePanel} /> : null}

      {/* Toolbar */}
      <View style={[styles.toolbar, { backgroundColor: t.surface, borderTopColor: t.line, paddingBottom: Math.max(insets.bottom, 8) }]}>
        {TOOLS.map((tl) => {
          const on = tool === tl.id;
          const Icon = tl.icon;
          return (
            <Pressable
              key={tl.id}
              accessibilityRole="button"
              accessibilityLabel={tl.label}
              accessibilityState={{ selected: on }}
              onPress={() => setTool(on ? null : tl.id)}
              style={styles.tool}>
              <View style={[styles.toolIcon, on && { backgroundColor: t.accentSoft }]}>
                <Icon size={21} color={on ? t.accent : t.inkSoft} />
              </View>
              <Txt v="small" style={{ fontSize: 10.5, lineHeight: 13 }} tone={on ? 'ink' : 'faint'}>
                {tl.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      {/* Preview (clean render, no editing chrome) */}
      {previewing ? (
        <View style={[styles.preview, { backgroundColor: 'rgba(40,30,22,0.92)', paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.previewTop}>
            <Txt v="kicker" tone="#F7EBDD">
              Preview · exactly what you’ll export
            </Txt>
            <IconButton icon={X} label="Close preview" size={38} onPress={() => setPreviewing(false)} />
          </View>
          <View style={styles.previewBody}>
            <PreviewCanvas design={design} />
          </View>
          <View style={styles.previewBtns}>
            <Button label="Keep editing" variant="soft" onPress={() => setPreviewing(false)} style={{ flex: 1 }} />
            <Button
              label="Export"
              icon={Share2}
              onPress={() => {
                setPreviewing(false);
                void exportNow();
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      ) : null}

      {saving ? (
        <View style={styles.saving} pointerEvents="auto">
          <View style={[styles.savingBox, { backgroundColor: t.surface }]}>
            <Txt v="hand">Saving your page…</Txt>
          </View>
        </View>
      ) : null}

      {/* Off-screen renderer used for the saved thumbnail */}
      <RenderHost ref={host} />
    </KeyboardAvoidingView>
  );
}

function stickerIsTintable(el: CanvasElement) {
  return !!stickerById(el.assetUri)?.tintable;
}

function PreviewCanvas({ design }: { design: Design }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const fit = box.w ? Math.min(box.w / CANVAS_W, box.h / CANVAS_H) : 0.2;
  return (
    <View style={styles.flex} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ borderRadius: 4, overflow: 'hidden' }}>
          <DesignFrame design={design} frameW={CANVAS_W} frameH={CANVAS_H} pxPerUnit={fit} mode="export" />
        </View>
      </View>
    </View>
  );
}

function Act({ icon: Icon, label, onPress, danger }: { icon: LucideIcon; label: string; onPress: () => void; danger?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.act, pressed && { opacity: 0.55 }]}>
      <Icon size={19} color={danger ? t.danger : t.ink} />
      <Txt v="small" style={{ fontSize: 10, lineHeight: 12 }} tone={danger ? 'danger' : 'soft'}>
        {label}
      </Txt>
    </Pressable>
  );
}

function CropBar({ crop, onZoom, onDone }: { crop: PhotoCrop; onZoom: (z: number) => void; onDone: () => void }) {
  return (
    <View style={styles.cropBar}>
      <Txt v="small" tone="soft" style={{ flex: 1 }}>
        Drag the photo to reposition. Pinch or use +/− to zoom.
      </Txt>
      <IconButton icon={Minus} label="Zoom photo out" size={36} onPress={() => onZoom(clamp(crop.zoom - 0.25, 1, 4))} />
      <Txt v="label" style={{ minWidth: 40, textAlign: 'center' }}>
        {crop.zoom.toFixed(1)}×
      </Txt>
      <IconButton icon={Plus} label="Zoom photo in" size={36} onPress={() => onZoom(clamp(crop.zoom + 0.25, 1, 4))} />
      <Button label="Done" small onPress={onDone} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingBottom: 8 },
  title: { flex: 1, fontFamily: fonts.serif, fontSize: 17, paddingHorizontal: 6, paddingVertical: 6 },
  workspace: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  canvasShadow: { shadowColor: '#5B4333', shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6, backgroundColor: palette.paperCream },
  zoom: { position: 'absolute', right: 10, bottom: 8, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,250,241,0.92)', borderRadius: radius.pill, paddingHorizontal: 4 },
  actionBar: { borderTopWidth: 1, minHeight: 58, justifyContent: 'center' },
  actions: { paddingHorizontal: 10, gap: 2, alignItems: 'center' },
  act: { alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 10, paddingVertical: 6, minWidth: 56, minHeight: 50 },
  cropBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  toolbar: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 6 },
  tool: { flex: 1, alignItems: 'center', gap: 2, minHeight: 50 },
  toolIcon: { width: 46, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  preview: { ...StyleSheet.absoluteFill, paddingHorizontal: 18, gap: 12 },
  previewTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  previewBody: { flex: 1 },
  previewBtns: { flexDirection: 'row', gap: 10 },
  saving: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(40,30,22,0.25)' },
  savingBox: { paddingHorizontal: 24, paddingVertical: 16, borderRadius: radius.lg },
});
