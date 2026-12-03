import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  txt: 'text/plain',
  csv: 'text/csv',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

const ALLOWED_MIME = new Set(Object.values(MIME_BY_EXT));

/** Gitignored local store. Not a public URL and not a money ledger. */
export function bookingFilesRoot() {
  return path.resolve(process.cwd(), '.data', 'booking-files');
}

export function sanitizeBookingFilename(name: string) {
  const base = path.basename(String(name || '').replace(/[\x00-\x1f\x7f]/g, ''));
  const clean = base.replace(/[\\/]/g, '_').trim().slice(0, 180);
  return clean || 'document';
}

export function bookingFileMime(filename: string, mimeType: string) {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const fromExt = MIME_BY_EXT[ext];
  const mime = String(mimeType || '').split(';')[0].trim().toLowerCase();
  if (ALLOWED_MIME.has(mime)) return mime;
  if (fromExt) return fromExt;
  throw new Error('Use PDF, PNG, JPEG, plain text, CSV, Word, or Excel');
}

export function assertBookingFileMime(mimeType: string) {
  const mime = String(mimeType || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_MIME.has(mime))
    throw new Error('Use PDF, PNG, JPEG, plain text, CSV, Word, or Excel');
  return mime;
}

export function resolveBookingFilePath(bookingId: string, fileId: string) {
  if (!UUID.test(bookingId) || !UUID.test(fileId)) throw new Error('Invalid booking file');
  const root = bookingFilesRoot();
  const dest = path.resolve(root, bookingId, fileId);
  if (!dest.startsWith(root + path.sep)) throw new Error('Invalid booking file');
  return dest;
}

export function bookingFileStorageKey(bookingId: string, fileId: string) {
  resolveBookingFilePath(bookingId, fileId);
  return `booking-files/${bookingId}/${fileId}`;
}

/** Write bytes under .data/booking-files/<booking>/<file>. Does not post money. */
export async function writeBookingFileBytes(bookingId: string, fileId: string, bytes: Buffer) {
  if (!bytes.length || bytes.length > 10 * 1024 * 1024)
    throw new Error('File must be 1 byte to 10 MB');
  const dest = resolveBookingFilePath(bookingId, fileId);
  await mkdir(path.dirname(dest), { recursive: true, mode: 0o700 });
  await writeFile(dest, bytes, { mode: 0o600 });
  return {
    sha256: createHash('sha256').update(bytes).digest('hex'),
    byte_length: bytes.length,
    storage_key: bookingFileStorageKey(bookingId, fileId),
    path: dest,
  };
}
