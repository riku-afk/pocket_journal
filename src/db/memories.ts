import { deleteStored } from '@/lib/files';

import { getDb, nowIso } from './database';

export interface Memory {
  id: number;
  title: string;
  caption: string;
  /** Stored relative path (resolve with toUri). */
  photoUri: string;
  /** ISO date-time string */
  memoryDate: string;
  mood: string | null;
  createdAt: string;
  updatedAt: string;
  tags: string[];
}

export interface MemoryInput {
  title: string;
  caption: string;
  photoUri: string;
  memoryDate: string;
  mood: string | null;
  tags: string[];
}

interface MemoryRow {
  id: number;
  title: string;
  caption: string;
  photo_uri: string;
  memory_date: string;
  mood: string | null;
  created_at: string;
  updated_at: string;
  tag_list: string | null;
}

const SELECT = `
  SELECT m.*, (
    SELECT GROUP_CONCAT(t.name, char(31))
    FROM memory_tags mt JOIN tags t ON t.id = mt.tag_id
    WHERE mt.memory_id = m.id
  ) AS tag_list
  FROM memories m
`;

function fromRow(r: MemoryRow): Memory {
  return {
    id: r.id,
    title: r.title,
    caption: r.caption,
    photoUri: r.photo_uri,
    memoryDate: r.memory_date,
    mood: r.mood,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    tags: r.tag_list ? r.tag_list.split('\u001f') : [],
  };
}

export function normalizeTag(raw: string) {
  return raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 24);
}

export interface MemoryFilter {
  search?: string;
  mood?: string | null;
  tag?: string | null;
}

export async function listMemories(filter: MemoryFilter = {}): Promise<Memory[]> {
  const db = await getDb();
  const where: string[] = [];
  const params: (string | number)[] = [];
  const q = filter.search?.trim();
  if (q) {
    const like = `%${q.replace(/[%_]/g, (c) => `\\${c}`)}%`;
    where.push(
      `(m.title LIKE ? ESCAPE '\\' OR m.caption LIKE ? ESCAPE '\\' OR EXISTS (
        SELECT 1 FROM memory_tags mt JOIN tags t ON t.id = mt.tag_id
        WHERE mt.memory_id = m.id AND t.name LIKE ? ESCAPE '\\'))`,
    );
    params.push(like, like, like);
  }
  if (filter.mood) {
    where.push('m.mood = ?');
    params.push(filter.mood);
  }
  if (filter.tag) {
    where.push(
      `EXISTS (SELECT 1 FROM memory_tags mt JOIN tags t ON t.id = mt.tag_id
               WHERE mt.memory_id = m.id AND t.name = ? COLLATE NOCASE)`,
    );
    params.push(filter.tag);
  }
  const sql = `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY m.memory_date DESC, m.id DESC`;
  const rows = await db.getAllAsync<MemoryRow>(sql, params);
  return rows.map(fromRow);
}

export async function getMemory(id: number): Promise<Memory | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<MemoryRow>(`${SELECT} WHERE m.id = ?`, [id]);
  return row ? fromRow(row) : null;
}

async function writeTags(memoryId: number, tags: string[]) {
  const db = await getDb();
  await db.runAsync('DELETE FROM memory_tags WHERE memory_id = ?', [memoryId]);
  const seen = new Set<string>();
  for (const raw of tags) {
    const name = normalizeTag(raw);
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    await db.runAsync('INSERT OR IGNORE INTO tags (name) VALUES (?)', [name]);
    const t = await db.getFirstAsync<{ id: number }>('SELECT id FROM tags WHERE name = ? COLLATE NOCASE', [name]);
    if (t) await db.runAsync('INSERT OR IGNORE INTO memory_tags (memory_id, tag_id) VALUES (?, ?)', [memoryId, t.id]);
  }
  await db.runAsync('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM memory_tags)');
}

export async function createMemory(input: MemoryInput): Promise<number> {
  const db = await getDb();
  const now = nowIso();
  let id = 0;
  await db.withTransactionAsync(async () => {
    const res = await db.runAsync(
      `INSERT INTO memories (title, caption, photo_uri, memory_date, mood, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [input.title.trim(), input.caption.trim(), input.photoUri, input.memoryDate, input.mood, now, now],
    );
    id = res.lastInsertRowId;
    await writeTags(id, input.tags);
  });
  return id;
}

export async function updateMemory(id: number, input: MemoryInput) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE memories SET title = ?, caption = ?, photo_uri = ?, memory_date = ?, mood = ?, updated_at = ?
       WHERE id = ?`,
      [input.title.trim(), input.caption.trim(), input.photoUri, input.memoryDate, input.mood, nowIso(), id],
    );
    await writeTags(id, input.tags);
  });
}

/**
 * Deletes a memory and its original photo. Scrapbook designs made from it are kept
 * (they hold their own copy of the photo) and simply become unlinked.
 */
export async function deleteMemory(id: number) {
  const db = await getDb();
  const m = await getMemory(id);
  if (!m) return;
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM memories WHERE id = ?', [id]);
    await db.runAsync('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM memory_tags)');
  });
  deleteStored(m.photoUri);
}

export async function listTags(): Promise<{ name: string; count: number }[]> {
  const db = await getDb();
  return db.getAllAsync<{ name: string; count: number }>(
    `SELECT t.name AS name, COUNT(mt.memory_id) AS count
     FROM tags t JOIN memory_tags mt ON mt.tag_id = t.id
     GROUP BY t.id ORDER BY count DESC, t.name COLLATE NOCASE`,
  );
}

export async function countMemories() {
  const db = await getDb();
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM memories');
  return r?.n ?? 0;
}

export async function countMemoriesInMonth(date = new Date()) {
  const db = await getDb();
  const start = new Date(date.getFullYear(), date.getMonth(), 1).toISOString();
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 1).toISOString();
  const r = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM memories WHERE memory_date >= ? AND memory_date < ?',
    [start, end],
  );
  return r?.n ?? 0;
}

/** Memories from the same month/day in earlier years. */
export async function listOnThisDay(date = new Date()): Promise<Memory[]> {
  const all = await listMemories();
  return all.filter((m) => {
    const d = new Date(m.memoryDate);
    return (
      d.getMonth() === date.getMonth() && d.getDate() === date.getDate() && d.getFullYear() < date.getFullYear()
    );
  });
}
