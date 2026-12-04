import { Directory, File, FileMode, Paths } from 'expo-file-system';

import { getDb, nowIso } from '@/db/database';
import type { Prefs } from '@/context/app';

import { ensureDirs, refreshDirs, rootDir } from './files';

/**
 * Backup format: newline-delimited JSON (so large photo libraries stream instead of being
 * held in memory as one string).
 *   line 1: { app, format, createdAt, prefs, tables }
 *   line n: { path, b64 }   one per photo/preview
 */
const TABLES = ['memories', 'scrapbook_designs', 'collections', 'collection_memories', 'tags', 'memory_tags', 'app_settings'] as const;
const SAFE_PATH = /^(memories|scrapbook)\/[A-Za-z0-9._-]+$/;
const SAFE_COLUMN = /^[a-z_]+$/;

type Row = Record<string, string | number | null>;
interface Header {
  app: 'pocketjournal';
  format: 1;
  createdAt: string;
  prefs: Partial<Prefs> | null;
  tables: Record<(typeof TABLES)[number], Row[]>;
}

function collectFilePaths(tables: Header['tables']) {
  const paths = new Set<string>();
  const add = (p: unknown) => {
    if (typeof p === 'string' && SAFE_PATH.test(p)) paths.add(p);
  };
  for (const m of tables.memories) add(m.photo_uri);
  for (const d of tables.scrapbook_designs) {
    add(d.preview_uri);
    try {
      const design = JSON.parse(String(d.design_json)) as { elements?: { assetUri?: string; type?: string }[] };
      for (const e of design.elements ?? []) if (e.type === 'photo') add(e.assetUri);
    } catch {
      /* a corrupt design simply contributes no files */
    }
  }
  for (const c of tables.collections) add(c.cover_uri);
  return [...paths];
}

export async function createBackup(prefs: Prefs): Promise<{ uri: string; photos: number }> {
  ensureDirs();
  const db = await getDb();
  const tables = {} as Header['tables'];
  for (const t of TABLES) tables[t] = await db.getAllAsync<Row>(`SELECT * FROM ${t}`);

  const stamp = nowIso().slice(0, 10);
  const out = new File(Paths.cache, `pocketjournal-backup-${stamp}.pjbackup`);
  out.create({ overwrite: true });
  const header: Header = { app: 'pocketjournal', format: 1, createdAt: nowIso(), prefs, tables };
  await out.write(`${JSON.stringify(header)}\n`);

  let photos = 0;
  for (const path of collectFilePaths(tables)) {
    const src = new File(rootDir(), path);
    if (!src.exists) continue; // missing originals are skipped, not fatal
    const b64 = await src.base64();
    await out.write(`${JSON.stringify({ path, b64 })}\n`, { append: true });
    photos += 1;
  }
  return { uri: out.uri, photos };
}

/** Reads a file line by line without loading it whole. */
async function* readLines(file: File) {
  const handle = file.open(FileMode.ReadOnly);
  const decoder = new TextDecoder();
  try {
    let pending: Uint8Array[] = [];
    for (;;) {
      const chunk = await handle.readBytes(1024 * 1024);
      if (chunk.length === 0) break;
      let start = 0;
      for (let i = 0; i < chunk.length; i++) {
        if (chunk[i] !== 10) continue;
        pending.push(chunk.subarray(start, i));
        yield decoder.decode(concat(pending));
        pending = [];
        start = i + 1;
      }
      if (start < chunk.length) pending.push(chunk.slice(start));
    }
    if (pending.length) {
      const tail = decoder.decode(concat(pending)).trim();
      if (tail) yield tail;
    }
  } finally {
    handle.close();
  }
}

function concat(parts: Uint8Array[]) {
  if (parts.length === 1) return parts[0];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export class BackupError extends Error {}

/**
 * Replaces everything in the app with the contents of a backup. Files are staged first and the
 * database is replaced inside one transaction, so a bad file leaves existing data untouched.
 */
export async function restoreBackup(uri: string): Promise<{ memories: number; designs: number; prefs: Partial<Prefs> | null }> {
  const file = new File(uri);
  if (!file.exists) throw new BackupError('The backup file could not be read.');

  const staging = new Directory(Paths.document, 'pocketjournal-restore');
  if (staging.exists) staging.delete();
  staging.create({ intermediates: true });

  try {
    let header: Header | null = null;
    for await (const line of readLines(file)) {
      if (!line.trim()) continue;
      if (!header) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(line);
        } catch {
          throw new BackupError('This is not a Pocket Journal backup.');
        }
        const h = parsed as Partial<Header>;
        if (h.app !== 'pocketjournal' || h.format !== 1 || !h.tables) throw new BackupError('This is not a Pocket Journal backup (or it is from a newer version).');
        for (const t of TABLES) if (!Array.isArray(h.tables[t])) throw new BackupError('This backup is incomplete.');
        header = h as Header;
        continue;
      }
      const entry = JSON.parse(line) as { path?: string; b64?: string };
      if (!entry.path || !SAFE_PATH.test(entry.path) || typeof entry.b64 !== 'string') continue;
      const dest = new File(staging, entry.path);
      dest.create({ intermediates: true, overwrite: true });
      await dest.write(entry.b64, { encoding: 'base64' });
    }
    if (!header) throw new BackupError('The backup file is empty.');

    // Database: all-or-nothing.
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      await db.execAsync(
        'DELETE FROM collection_memories; DELETE FROM memory_tags; DELETE FROM tags; DELETE FROM collections; DELETE FROM scrapbook_designs; DELETE FROM memories; DELETE FROM app_settings;',
      );
      for (const t of TABLES) {
        for (const row of header!.tables[t]) {
          const cols = Object.keys(row).filter((c) => SAFE_COLUMN.test(c));
          if (!cols.length) continue;
          await db.runAsync(
            `INSERT OR REPLACE INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
            cols.map((c) => row[c] as string | number | null),
          );
        }
      }
    });

    // Files: swap the staged tree in place of the old one.
    const live = rootDir();
    if (live.exists) live.delete();
    staging.rename('pocketjournal');
    refreshDirs();

    return { memories: header.tables.memories.length, designs: header.tables.scrapbook_designs.length, prefs: header.prefs };
  } catch (e) {
    try {
      if (staging.exists) staging.delete();
    } catch {
      /* ignore */
    }
    throw e;
  }
}
