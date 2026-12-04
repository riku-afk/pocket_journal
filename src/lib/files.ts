import { Directory, File, Paths } from 'expo-file-system';

/**
 * All user files live inside the app's private document directory:
 *   pocketjournal/{memories,scrapbook,exports,thumbnails,assets}
 *
 * The database stores paths *relative* to the `pocketjournal` root (e.g. "memories/abc.jpg")
 * so records survive the OS moving the app container (which changes absolute URIs).
 */
export type Bucket = 'memories' | 'scrapbook' | 'exports' | 'thumbnails' | 'assets';
const BUCKETS: Bucket[] = ['memories', 'scrapbook', 'exports', 'thumbnails', 'assets'];

const root = () => new Directory(Paths.document, 'pocketjournal');
export const rootDir = root;
const bucketDir = (b: Bucket) => new Directory(root(), b);

let ready = false;
export function ensureDirs() {
  if (ready) return;
  root().create({ idempotent: true, intermediates: true });
  for (const b of BUCKETS) bucketDir(b).create({ idempotent: true, intermediates: true });
  ready = true;
}

/** Re-creates the folder tree (e.g. after a restore replaced it). */
export function refreshDirs() {
  ready = false;
  ensureDirs();
}

const isAbsolute = (p: string) => /^(file|content|https?|data|asset):/.test(p);

/** Turn a stored relative path into a URI the UI can render. */
export function toUri(stored: string | null | undefined): string | null {
  if (!stored) return null;
  if (isAbsolute(stored)) return stored;
  return new File(root(), stored).uri;
}

function randomName(ext: string) {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
}

function extensionOf(uri: string, fallback = 'jpg') {
  const clean = uri.split('?')[0];
  const dot = clean.lastIndexOf('.');
  const ext = dot >= 0 ? clean.slice(dot + 1).toLowerCase() : '';
  return /^[a-z0-9]{2,5}$/.test(ext) ? ext : fallback;
}

/**
 * Copy a file (e.g. a temporary picker/camera/capture URI) to a stable location.
 * Returns the stored relative path.
 */
export async function importFile(sourceUri: string, bucket: Bucket, fallbackExt = 'jpg') {
  ensureDirs();
  const name = randomName(extensionOf(sourceUri, fallbackExt));
  const dest = new File(bucketDir(bucket), name);
  await new File(sourceUri).copy(dest);
  return `${bucket}/${name}`;
}

/** Copy an already-stored file into another bucket (e.g. memory photo -> scrapbook). */
export async function copyStored(stored: string, bucket: Bucket) {
  const uri = toUri(stored);
  if (!uri) throw new Error('Missing file');
  return importFile(uri, bucket);
}

export function fileExists(stored: string | null | undefined) {
  const uri = toUri(stored);
  if (!uri) return false;
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

/** Delete a stored file; never throws (a missing file is fine). */
export function deleteStored(stored: string | null | undefined) {
  const uri = toUri(stored);
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* ignore */
  }
}

export function directorySize(dir: Directory): number {
  let total = 0;
  try {
    if (!dir.exists) return 0;
    for (const item of dir.list()) {
      if (item instanceof Directory) total += directorySize(item);
      else total += item.size ?? 0;
    }
  } catch {
    /* ignore */
  }
  return total;
}

export function storageUsage() {
  ensureDirs();
  const out = {} as Record<Bucket, number> & { total: number };
  let total = 0;
  for (const b of BUCKETS) {
    out[b] = directorySize(bucketDir(b));
    total += out[b];
  }
  out.total = total;
  return out;
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** Delete rendered exports only (originals and designs are untouched). */
export function clearExports() {
  try {
    const d = bucketDir('exports');
    if (d.exists) d.delete();
  } catch {
    /* ignore */
  }
  refreshDirs();
}

/** Remove every user file (used by "Clear application data"). */
export function wipeAllFiles() {
  try {
    const r = root();
    if (r.exists) r.delete();
  } catch {
    /* ignore */
  }
  ready = false;
  ensureDirs();
}

/**
 * Copies a rendered export (temporary file) into the exports folder under a stable name,
 * replacing the previous export of the same design/format.
 */
export async function saveExport(tmpUri: string, name: string) {
  ensureDirs();
  const dest = new File(bucketDir('exports'), name);
  await new File(tmpUri).copy(dest, { overwrite: true });
  return `exports/${name}`;
}

export function newStoredFile(bucket: Bucket, ext: string) {
  ensureDirs();
  const name = randomName(ext);
  return { stored: `${bucket}/${name}`, file: new File(bucketDir(bucket), name) };
}

export { File, Directory, Paths };
