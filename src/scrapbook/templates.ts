import { stickerById, stickerSize } from './stickers';
import {
  CANVAS_H,
  CANVAS_W,
  emptyDesign,
  estimateTextHeight,
  makeId,
  type CanvasElement,
  type Design,
  type ElementStyle,
  type PhotoFrameId,
} from './schema';

export interface TemplateOptions {
  /** Stored paths of photos to place in the template's photo slots, in order. */
  photos: string[];
  /** e.g. "04 DEC 2026" */
  dateLabel: string;
  /** Memory title, if any. */
  title?: string;
  caption?: string;
}

export interface TemplateDef {
  id: string;
  name: string;
  blurb: string;
  photoSlots: number;
  paper: string;
  build: (o: TemplateOptions) => Omit<CanvasElement, 'zIndex' | 'id'>[];
}

type Draft = Omit<CanvasElement, 'zIndex' | 'id'>;

const photo = (
  x: number,
  y: number,
  width: number,
  height: number,
  rotation: number,
  frame: PhotoFrameId,
  uri: string | undefined,
  content?: string,
): Draft => ({
  type: 'photo',
  x,
  y,
  width,
  height,
  rotation,
  scale: 1,
  assetUri: uri,
  content,
  style: { frame, crop: { zoom: 1, x: 0, y: 0 } },
});

const text = (
  x: number,
  y: number,
  width: number,
  content: string,
  style: ElementStyle,
  rotation = 0,
): Draft => {
  const d: Draft = {
    type: 'text',
    x,
    y,
    width,
    height: 0,
    rotation,
    scale: 1,
    content,
    style: { fontId: 'hand', fontSize: 64, color: '#4E4037', align: 'left', ...style },
  };
  d.height = estimateTextHeight({ ...d, id: '', zIndex: 0 });
  return d;
};

const sticker = (id: string, x: number, y: number, rotation = 0, width?: number, tint?: string): Draft => {
  const def = stickerById(id);
  if (!def) throw new Error(`Unknown sticker ${id}`);
  const base = stickerSize(def);
  const k = width ? width / base.width : 1;
  return {
    type: def.type,
    x,
    y,
    width: base.width * k,
    height: base.height * k,
    rotation,
    scale: 1,
    assetUri: id,
    style: tint ? { tint } : undefined,
  };
};

const fallbackTitle = (o: TemplateOptions, alt: string) => (o.title?.trim() ? o.title.trim() : alt);

export const templates: TemplateDef[] = [
  {
    id: 'classic-polaroid',
    name: 'Classic Polaroid',
    blurb: 'One big instant photo with a handwritten line.',
    photoSlots: 1,
    paper: 'cream',
    build: (o) => [
      photo(160, 170, 760, 930, -3, 'polaroid', o.photos[0], fallbackTitle(o, 'a little moment')),
      sticker('washi-rose-dots', 360, 120, 3, 360),
      sticker('sparkles-trio', 820, 130, 8, 170),
      sticker('heart-rose', 130, 1010, -12, 130),
      text(150, 1180, 780, o.caption?.trim() || 'the little things are the big things', { fontSize: 66, color: '#80634F', align: 'center' }, -1),
      text(700, 1260, 330, o.dateLabel, { fontId: 'type', fontSize: 34, color: '#80634F', align: 'right' }),
    ],
  },
  {
    id: 'vintage-diary',
    name: 'Vintage Diary',
    blurb: 'Lined notebook page, typewriter title, postmark.',
    photoSlots: 1,
    paper: 'notebook',
    build: (o) => [
      text(190, 130, 700, fallbackTitle(o, 'Dear diary,'), { fontId: 'type', fontSize: 74, color: '#4E4037' }),
      text(190, 250, 500, o.dateLabel, { fontId: 'type', fontSize: 38, color: '#B5605E' }),
      photo(250, 360, 640, 560, 3, 'classic', o.photos[0]),
      sticker('washi-sage-stripe', 470, 330, -4, 330),
      sticker('stamp-postmark', 620, 130, -8, 330),
      sticker('stamp-flower', 780, 840, 6, 200),
      text(190, 980, 740, o.caption?.trim() || 'Today felt like one of those days worth writing down…', { fontSize: 66, color: '#5C4A3D' }),
      sticker('flower-lavender', 110, 780, -6, 120),
    ],
  },
  {
    id: 'pink-scrapbook',
    name: 'Pink Scrapbook',
    blurb: 'Gingham, hearts and two tilted photos.',
    photoSlots: 2,
    paper: 'gingham',
    build: (o) => [
      photo(120, 140, 640, 780, -5, 'polaroid', o.photos[0], fallbackTitle(o, 'sweet day')),
      photo(520, 720, 460, 460, 6, 'rounded', o.photos[1]),
      sticker('washi-butter-hearts', 250, 100, -6, 340),
      sticker('butterfly-rose', 740, 150, 14, 230),
      sticker('heart-rose', 90, 960, -10, 170),
      sticker('label-xoxo', 150, 1130, -4, 280),
      sticker('sparkles-trio', 860, 1130, 0, 150),
      text(560, 1210, 470, o.dateLabel, { fontId: 'handBold', fontSize: 52, color: '#B5605E', align: 'right' }, 3),
    ],
  },
  {
    id: 'travel-memories',
    name: 'Travel Memories',
    blurb: 'Stamps, a postmark and a few snapshots.',
    photoSlots: 3,
    paper: 'kraft',
    build: (o) => [
      photo(130, 150, 820, 560, -2, 'taped', o.photos[0]),
      photo(110, 780, 420, 440, -6, 'polaroid', o.photos[1]),
      photo(560, 810, 400, 400, 5, 'polaroid', o.photos[2]),
      sticker('stamp-postmark', 640, 60, 6, 330),
      sticker('stamp-house', 820, 560, 8, 190),
      text(150, 680, 520, fallbackTitle(o, 'wish you were here'), { fontId: 'handBold', fontSize: 78, color: '#FFF8EC' }, -3),
      sticker('doodle-arrow', 480, 1220, 0, 190, '#FFF8EC'),
      text(660, 1240, 360, o.dateLabel, { fontId: 'type', fontSize: 36, color: '#FFF8EC', align: 'right' }),
    ],
  },
  {
    id: 'minimal-journal',
    name: 'Minimal Photo Journal',
    blurb: 'Quiet and clean: one photo, one line.',
    photoSlots: 1,
    paper: 'cream',
    build: (o) => [
      photo(90, 110, 900, 940, 0, 'none', o.photos[0]),
      text(90, 1100, 900, fallbackTitle(o, 'untitled morning'), { fontId: 'serif', fontSize: 76, color: '#4E4037' }),
      text(90, 1210, 900, o.dateLabel, { fontId: 'type', fontSize: 34, color: '#80634F', letterSpacing: 4 }),
      sticker('doodle-underline', 90, 1180, 0, 240),
    ],
  },
  {
    id: 'daily-moments',
    name: 'Daily Moments',
    blurb: 'A 2×2 collage for the whole day.',
    photoSlots: 4,
    paper: 'blush',
    build: (o) => [
      text(90, 90, 900, fallbackTitle(o, 'daily moments'), { fontId: 'handBold', fontSize: 100, color: '#80634F', align: 'center' }),
      photo(90, 270, 450, 450, -2, 'classic', o.photos[0]),
      photo(540, 290, 450, 450, 3, 'classic', o.photos[1]),
      photo(80, 770, 450, 450, 2, 'classic', o.photos[2]),
      photo(550, 760, 450, 450, -3, 'classic', o.photos[3]),
      sticker('washi-gingham', 350, 240, -8, 280),
      sticker('star-butter', 480, 700, 12, 120),
      sticker('heart-rose', 40, 230, -14, 110),
      text(90, 1250, 900, o.dateLabel, { fontId: 'type', fontSize: 36, color: '#80634F', align: 'center' }),
    ],
  },
  {
    id: 'floral-memories',
    name: 'Floral Memories',
    blurb: 'An arched photo among pressed flowers.',
    photoSlots: 1,
    paper: 'floral',
    build: (o) => [
      photo(250, 150, 580, 800, 0, 'arch', o.photos[0]),
      sticker('flower-wild', 90, 650, -10, 250),
      sticker('flower-daisy', 800, 560, 12, 230),
      sticker('flower-blossom', 780, 130, 0, 200),
      sticker('butterfly-lilac', 120, 190, -12, 190),
      text(140, 1040, 800, fallbackTitle(o, 'in full bloom'), { fontId: 'serifItalic', fontSize: 80, color: '#4E4037', align: 'center', fill: '#FFF8EC' }),
      text(240, 1200, 600, o.dateLabel, { fontId: 'type', fontSize: 36, color: '#80634F', align: 'center', fill: '#F7EBDD' }),
    ],
  },
  {
    id: 'film-camera',
    name: 'Film Camera Aesthetic',
    blurb: 'A strip of frames, like a roll of 35mm.',
    photoSlots: 3,
    paper: 'butter',
    build: (o) => [
      photo(150, 140, 780, 330, 0, 'film', o.photos[0]),
      photo(150, 500, 780, 330, 0, 'film', o.photos[1]),
      photo(150, 860, 780, 330, 0, 'film', o.photos[2]),
      text(150, 1210, 520, fallbackTitle(o, '36 exposures'), { fontId: 'type', fontSize: 48, color: '#2B2420' }),
      text(620, 1224, 310, o.dateLabel, { fontId: 'type', fontSize: 36, color: '#B5605E', align: 'right' }),
      sticker('sticker-camera', 880, 70, 8, 130),
    ],
  },
];

export const blankTemplate: TemplateDef = {
  id: 'blank',
  name: 'Blank page',
  blurb: 'Start from scratch.',
  photoSlots: 0,
  paper: 'cream',
  build: () => [],
};

export const allTemplates = [blankTemplate, ...templates];
export const templateById = (id?: string | null) => allTemplates.find((t) => t.id === id);

export function buildDesign(templateId: string, opts: TemplateOptions): Design {
  const t = templateById(templateId) ?? blankTemplate;
  const base = emptyDesign();
  const bgEl = { ...base.elements[0], style: { paper: t.paper } };
  let z = 1;
  const drafts = t.build(opts);
  const elements: CanvasElement[] = [
    bgEl,
    ...drafts.map((d) => ({ ...d, id: makeId(), zIndex: z++ })),
  ];
  // Border overlays are part of a template's look.
  if (t.id === 'film-camera') {
    elements.push({
      id: makeId(),
      type: 'frame',
      x: 0,
      y: 0,
      width: CANVAS_W,
      height: CANVAS_H,
      rotation: 0,
      scale: 1,
      zIndex: z++,
      assetUri: 'border-film',
    });
  }
  return { version: 1, width: CANVAS_W, height: CANVAS_H, elements };
}

/** Photos referenced by a design (used to carry them over when switching templates). */
export function designPhotos(d: Design) {
  return d.elements.filter((e) => e.type === 'photo' && e.assetUri).map((e) => e.assetUri as string);
}
