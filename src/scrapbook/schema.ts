/**
 * Scrapbook canvas data model. A design is plain JSON so it can be stored in SQLite and
 * rebuilt exactly when reopened. Coordinates are in "design units" on a fixed canvas.
 */

export type ElementType = 'photo' | 'text' | 'sticker' | 'background' | 'frame' | 'decoration';

export type PhotoFrameId = 'none' | 'classic' | 'polaroid' | 'rounded' | 'circle' | 'arch' | 'film' | 'taped';

export interface PhotoCrop {
  /** 1 = cover the frame exactly; larger zooms in. */
  zoom: number;
  /** Pan offset as a fraction of the frame size (-1..1). */
  x: number;
  y: number;
}

export interface ElementStyle {
  // photo
  frame?: PhotoFrameId;
  crop?: PhotoCrop;
  // text
  fontId?: string;
  fontSize?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  /** Optional highlight behind text (e.g. a paper label). */
  fill?: string;
  letterSpacing?: number;
  // sticker / decoration
  tint?: string;
  // background
  paper?: string;
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  /** Top-left of the unscaled, unrotated box. Rotation and scale pivot on its center. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees */
  rotation: number;
  scale: number;
  zIndex: number;
  /** photo: stored file path. sticker/decoration/frame: catalog id. */
  assetUri?: string;
  style?: ElementStyle;
  /** text: the text. photo: optional polaroid caption. */
  content?: string;
}

export interface Design {
  version: 1;
  width: number;
  height: number;
  elements: CanvasElement[];
}

export const CANVAS_W = 1080;
export const CANVAS_H = 1350;

export type ExportFormatId = 'portrait' | 'story' | 'square' | 'landscape';

export interface ExportFormat {
  id: ExportFormatId;
  label: string;
  width: number;
  height: number;
  hint: string;
}

export const exportFormats: ExportFormat[] = [
  { id: 'portrait', label: 'Instagram Portrait', width: 1080, height: 1350, hint: 'Instagram feed' },
  { id: 'story', label: 'Instagram Story', width: 1080, height: 1920, hint: 'Stories' },
  { id: 'square', label: 'Square', width: 1080, height: 1080, hint: 'Instagram / Facebook' },
  { id: 'landscape', label: 'Landscape', width: 1200, height: 675, hint: 'X posts' },
];

export const formatById = (id: string | null | undefined) =>
  exportFormats.find((f) => f.id === id) ?? exportFormats[0];

export function makeId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export const byZ = (a: CanvasElement, b: CanvasElement) => a.zIndex - b.zIndex;

export function sortedElements(elements: CanvasElement[]) {
  return [...elements].sort(byZ);
}

export function topZ(elements: CanvasElement[]) {
  return elements.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1;
}

/** Rough text-box height so selection frames fit text without a native measure pass. */
export function estimateTextHeight(el: CanvasElement) {
  const size = el.style?.fontSize ?? 64;
  const font = el.style?.fontId ?? 'hand';
  const charW: Record<string, number> = { hand: 0.42, handBold: 0.44, serif: 0.52, serifItalic: 0.5, type: 0.6, sans: 0.54 };
  const per = (charW[font] ?? 0.5) * size + (el.style?.letterSpacing ?? 0);
  const perLine = Math.max(1, Math.floor(el.width / per));
  const lines = (el.content ?? '')
    .split('\n')
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / perLine)), 0);
  const pad = el.style?.fill ? size * 0.5 : 0;
  return Math.ceil(lines * size * 1.22 + pad);
}

export function emptyDesign(): Design {
  return {
    version: 1,
    width: CANVAS_W,
    height: CANVAS_H,
    elements: [
      {
        id: makeId(),
        type: 'background',
        x: 0,
        y: 0,
        width: CANVAS_W,
        height: CANVAS_H,
        rotation: 0,
        scale: 1,
        zIndex: 0,
        style: { paper: 'cream' },
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Editor state with undo / redo                                       */
/* ------------------------------------------------------------------ */

export interface EditorState {
  elements: CanvasElement[];
  selectedId: string | null;
  past: CanvasElement[][];
  future: CanvasElement[][];
  /** Key of the last coalesced edit (so typing does not create one undo step per letter). */
  lastKey: string | null;
  dirty: boolean;
}

export type EditorAction =
  | { type: 'load'; elements: CanvasElement[] }
  | { type: 'select'; id: string | null }
  | { type: 'add'; elements: CanvasElement[]; select?: boolean }
  | { type: 'update'; id: string; patch: Partial<CanvasElement>; styleP?: Partial<ElementStyle>; key?: string }
  | { type: 'remove'; id: string }
  | { type: 'duplicate'; id: string }
  | { type: 'order'; id: string; to: 'front' | 'back' | 'forward' | 'backward' }
  | { type: 'setBackground'; paper: string }
  | { type: 'setBorder'; frameId: string | null }
  | { type: 'replace'; elements: CanvasElement[] }
  | { type: 'saved' }
  | { type: 'undo' }
  | { type: 'redo' };

const HISTORY_LIMIT = 80;

export function initialEditorState(elements: CanvasElement[]): EditorState {
  return { elements, selectedId: null, past: [], future: [], lastKey: null, dirty: false };
}

function push(state: EditorState, elements: CanvasElement[], key: string | null = null): EditorState {
  const coalesce = key !== null && key === state.lastKey;
  return {
    ...state,
    elements,
    past: coalesce ? state.past : [...state.past, state.elements].slice(-HISTORY_LIMIT),
    future: [],
    lastKey: key,
    dirty: true,
  };
}

function renumber(list: CanvasElement[]) {
  return list.map((e, i) => (e.zIndex === i ? e : { ...e, zIndex: i }));
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'load':
      return initialEditorState(action.elements);
    case 'select':
      return state.selectedId === action.id ? state : { ...state, selectedId: action.id, lastKey: null };
    case 'add': {
      let z = topZ(state.elements);
      const added = action.elements.map((e) => ({ ...e, zIndex: z++ }));
      const next = push(state, [...state.elements, ...added]);
      const last = added[added.length - 1];
      return action.select === false || !last ? next : { ...next, selectedId: last.id };
    }
    case 'update': {
      const elements = state.elements.map((e) => {
        if (e.id !== action.id) return e;
        const merged: CanvasElement = {
          ...e,
          ...action.patch,
          style: action.styleP ? { ...e.style, ...action.styleP } : e.style,
        };
        if (merged.type === 'text') merged.height = estimateTextHeight(merged);
        return merged;
      });
      return push(state, elements, action.key ?? null);
    }
    case 'remove': {
      const el = state.elements.find((e) => e.id === action.id);
      if (!el || el.type === 'background') return state;
      const next = push(
        state,
        state.elements.filter((e) => e.id !== action.id),
      );
      return { ...next, selectedId: state.selectedId === action.id ? null : state.selectedId };
    }
    case 'duplicate': {
      const el = state.elements.find((e) => e.id === action.id);
      if (!el || el.type === 'background') return state;
      const copy: CanvasElement = { ...el, id: makeId(), x: el.x + 40, y: el.y + 40, zIndex: topZ(state.elements) };
      return { ...push(state, [...state.elements, copy]), selectedId: copy.id };
    }
    case 'order': {
      const list = sortedElements(state.elements);
      const i = list.findIndex((e) => e.id === action.id);
      if (i < 1) return state; // background (index 0) never moves; unknown ids ignored
      const [el] = list.splice(i, 1);
      let j = i;
      if (action.to === 'front') j = list.length;
      else if (action.to === 'back') j = 1;
      else if (action.to === 'forward') j = Math.min(list.length, i + 1);
      else j = Math.max(1, i - 1);
      list.splice(j, 0, el);
      return push(state, renumber(list));
    }
    case 'setBackground': {
      const elements = state.elements.map((e) =>
        e.type === 'background' ? { ...e, style: { ...e.style, paper: action.paper } } : e,
      );
      return push(state, elements);
    }
    case 'setBorder': {
      const without = state.elements.filter((e) => e.type !== 'frame');
      if (!action.frameId) return push(state, without);
      const border: CanvasElement = {
        id: makeId(),
        type: 'frame',
        x: 0,
        y: 0,
        width: CANVAS_W,
        height: CANVAS_H,
        rotation: 0,
        scale: 1,
        zIndex: topZ(state.elements),
        assetUri: action.frameId,
      };
      return push(state, [...without, border]);
    }
    case 'replace':
      return { ...push(state, action.elements), selectedId: null };
    case 'saved':
      return { ...state, dirty: false };
    case 'undo': {
      if (!state.past.length) return state;
      const prev = state.past[state.past.length - 1];
      const selectedId = prev.some((e) => e.id === state.selectedId) ? state.selectedId : null;
      return {
        ...state,
        elements: prev,
        past: state.past.slice(0, -1),
        future: [state.elements, ...state.future],
        selectedId,
        lastKey: null,
        dirty: true,
      };
    }
    case 'redo': {
      if (!state.future.length) return state;
      const [next, ...rest] = state.future;
      const selectedId = next.some((e) => e.id === state.selectedId) ? state.selectedId : null;
      return {
        ...state,
        elements: next,
        past: [...state.past, state.elements],
        future: rest,
        selectedId,
        lastKey: null,
        dirty: true,
      };
    }
    default:
      return state;
  }
}
