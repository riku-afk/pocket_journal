# Pocket Journal

*Your little place for the things you don't want to forget.*

A cozy, vintage-inspired photo journal and scrapbook maker built with Expo (SDK 58), React Native and TypeScript.
Local-first: no account, no backend, no analytics. Everything stays on the device and works offline.

## Run it

```bash
npm install
npx expo start          # then open in a development build / simulator
npx tsc --noEmit        # typecheck
npx expo lint           # lint
npx expo-doctor         # config + dependency health
```

The native modules used (SQLite, view-shot, media library, …) are bundled with the SDK, but the app has only been
verified through typecheck, lint and a successful Android + iOS Metro bundle. Run it on a device or emulator
(`npx expo run:android` / `npx expo run:ios`) to try it for real.

## What's inside

| Area | Where |
|---|---|
| Tabs: Home, Memories, Studio, Profile | `src/app/(tabs)/` |
| Add / edit memory (modal) · details | `src/app/memory/` |
| Template picker · editor · export | `src/app/studio/` |
| SQLite schema + repositories | `src/db/` |
| Photo files (relative paths under `pocketjournal/`) · backup/restore | `src/lib/` |
| Canvas data model, undo/redo reducer, templates | `src/scrapbook/schema.ts`, `templates.ts` |
| Paper backgrounds, stickers (all SVG, no image assets) | `src/scrapbook/papers.tsx`, `stickers.tsx` |
| One renderer for editor, preview and export | `src/scrapbook/CanvasView.tsx` |
| Exact-pixel export renderer | `src/scrapbook/RenderHost.tsx` |

## Storage

- **SQLite** (`pocketjournal.db`): `memories`, `scrapbook_designs` (canvas as JSON), `collections`, `collection_memories`,
  `tags`, `memory_tags`, `app_settings`.
- **Files** in the app's private document directory under `pocketjournal/{memories,scrapbook,exports,thumbnails,assets}`.
  The database stores *relative* paths (e.g. `memories/abc.jpg`) so records survive the OS relocating the app container.
- **AsyncStorage**: lightweight preferences (theme, name, default export format/type).
- A memory's original photo is never modified. Scrapbook designs hold their own copy of the photos they use.

## Export

The export canvas is laid out at `outputPixels / PixelRatio` points so one native pixel equals one output pixel, then
captured with `react-native-view-shot`. It is never a stretched preview. The same `DesignFrame` component draws the
editor, the preview and the export. If the chosen format's aspect ratio differs from the design's (4:5), the design is
fit inside and the paper background fills the rest.

Sharing uses the system share sheet; the user picks Instagram, Facebook, X or any other app. Not every app accepts images
from a share sheet, so *Save to gallery* is always available.

## Backup format

`.pjbackup` is newline-delimited JSON: line 1 holds the database tables and preferences, each following line is one
photo as base64. Restore stages files first and replaces the database in one transaction.
