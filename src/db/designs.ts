import { deleteStored } from '@/lib/files';
import type { Design } from '@/scrapbook/schema';

import { getDb, nowIso } from './database';

export interface DesignRecord {
  id: number;
  memoryId: number | null;
  title: string;
  canvasWidth: number;
  canvasHeight: number;
  templateId: string | null;
  design: Design;
  previewUri: string | null;
  createdAt: string;
  updatedAt: string;
}

interface DesignRow {
  id: number;
  memory_id: number | null;
  title: string;
  canvas_width: number;
  canvas_height: number;
  template_id: string | null;
  design_json: string;
  preview_uri: string | null;
  created_at: string;
  updated_at: string;
}

function fromRow(r: DesignRow): DesignRecord {
  let design: Design;
  try {
    design = JSON.parse(r.design_json) as Design;
  } catch {
    design = { version: 1, width: r.canvas_width, height: r.canvas_height, elements: [] };
  }
  return {
    id: r.id,
    memoryId: r.memory_id,
    title: r.title,
    canvasWidth: r.canvas_width,
    canvasHeight: r.canvas_height,
    templateId: r.template_id,
    design,
    previewUri: r.preview_uri,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function listDesigns(memoryId?: number): Promise<DesignRecord[]> {
  const db = await getDb();
  const rows =
    memoryId != null
      ? await db.getAllAsync<DesignRow>(
          'SELECT * FROM scrapbook_designs WHERE memory_id = ? ORDER BY updated_at DESC',
          [memoryId],
        )
      : await db.getAllAsync<DesignRow>('SELECT * FROM scrapbook_designs ORDER BY updated_at DESC');
  return rows.map(fromRow);
}

export async function getDesign(id: number): Promise<DesignRecord | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<DesignRow>('SELECT * FROM scrapbook_designs WHERE id = ?', [id]);
  return row ? fromRow(row) : null;
}

export interface DesignInput {
  memoryId: number | null;
  title: string;
  templateId: string | null;
  design: Design;
  previewUri: string | null;
}

export async function createDesign(input: DesignInput): Promise<number> {
  const db = await getDb();
  const now = nowIso();
  const res = await db.runAsync(
    `INSERT INTO scrapbook_designs
      (memory_id, title, canvas_width, canvas_height, template_id, design_json, preview_uri, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.memoryId,
      input.title,
      input.design.width,
      input.design.height,
      input.templateId,
      JSON.stringify(input.design),
      input.previewUri,
      now,
      now,
    ],
  );
  return res.lastInsertRowId;
}

export async function updateDesign(id: number, input: DesignInput) {
  const db = await getDb();
  const prev = await getDesign(id);
  await db.runAsync(
    `UPDATE scrapbook_designs
     SET memory_id = ?, title = ?, canvas_width = ?, canvas_height = ?, template_id = ?,
         design_json = ?, preview_uri = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.memoryId,
      input.title,
      input.design.width,
      input.design.height,
      input.templateId,
      JSON.stringify(input.design),
      input.previewUri,
      nowIso(),
      id,
    ],
  );
  if (prev?.previewUri && prev.previewUri !== input.previewUri) deleteStored(prev.previewUri);
}

/** Photos copied into the scrapbook folder are owned by their design. */
function ownedPhotos(design: Design) {
  return design.elements
    .filter((e) => e.type === 'photo' && e.assetUri?.startsWith('scrapbook/'))
    .map((e) => e.assetUri as string);
}

export async function deleteDesign(id: number) {
  const db = await getDb();
  const rec = await getDesign(id);
  if (!rec) return;
  await db.runAsync('DELETE FROM scrapbook_designs WHERE id = ?', [id]);
  deleteStored(rec.previewUri);
  // Only remove a photo if no other design still references it.
  const others = await listDesigns();
  const stillUsed = new Set(others.flatMap((d) => ownedPhotos(d.design)));
  for (const p of ownedPhotos(rec.design)) if (!stillUsed.has(p)) deleteStored(p);
}

export async function countDesigns() {
  const db = await getDb();
  const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM scrapbook_designs');
  return r?.n ?? 0;
}
