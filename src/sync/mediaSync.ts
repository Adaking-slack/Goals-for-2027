import { db } from '@/db/database';
import { MEDIA_BUCKET, supabase } from './supabaseClient';

export const MEDIA_REF_PREFIX = 'lifeos-media://';
const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24; // 24 hours
const REFRESH_BUFFER_MS = 5 * 60 * 1000; // Refresh if < 5 min remaining

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

function sanitizeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'item';
}

function isDataImageUrl(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('data:image/');
}

function isMediaRef(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(MEDIA_REF_PREFIX);
}

/**
 * If a string is a Supabase Storage signed URL pointing to `lifeos-media`,
 * recover its canonical `lifeos-media://{path}` reference so expiring signed URLs
 * are never written back to Postgres.
 */
function recoverMediaRefFromSignedUrl(value: string): string | null {
  if (!value.includes(`/storage/v1/object/sign/${MEDIA_BUCKET}/`)) return null;
  try {
    const parsed = new URL(value);
    const marker = `/storage/v1/object/sign/${MEDIA_BUCKET}/`;
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    const rawPath = decodeURIComponent(parsed.pathname.slice(idx + marker.length));
    return rawPath ? `${MEDIA_REF_PREFIX}${rawPath}` : null;
  } catch {
    return null;
  }
}

async function dataUrlToBlob(dataUrl: string): Promise<{ blob: Blob; mimeType: string }> {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) throw new Error('Malformed data URL');
  const header = dataUrl.slice(5, commaIdx);
  const mimeType = header.split(';')[0] || 'image/jpeg';
  const base64 = dataUrl.slice(commaIdx + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: mimeType }), mimeType };
}

async function uploadDataUrlIfNeeded(
  userId: string,
  tableName: string,
  recordId: string,
  slot: string,
  value: string,
): Promise<{ ref: string; uploaded: boolean }> {
  if (isMediaRef(value)) return { ref: value, uploaded: false };

  const recovered = recoverMediaRefFromSignedUrl(value);
  if (recovered) return { ref: recovered, uploaded: false };

  if (!isDataImageUrl(value) || !supabase) {
    return { ref: value, uploaded: false };
  }

  const { blob, mimeType } = await dataUrlToBlob(value);
  const ext = MIME_EXTENSIONS[mimeType] ?? 'jpg';
  const storagePath = `${sanitizeSegment(userId)}/${sanitizeSegment(tableName)}/${sanitizeSegment(recordId)}/${sanitizeSegment(slot)}.${ext}`;

  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(storagePath, blob, {
    contentType: mimeType,
    upsert: true,
    cacheControl: '3600',
  });

  if (error) {
    throw new Error(`Image upload failed: ${error.message}`);
  }

  // Prime signed URL cache right away so the uploading device displays the durable URL smoothly.
  const { data: signedData } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);

  if (signedData?.signedUrl) {
    await db.mediaCache.put({
      storagePath,
      signedUrl: signedData.signedUrl,
      expiresAt: Date.now() + SIGNED_URL_TTL_SECONDS * 1000,
      updatedAt: new Date().toISOString(),
    });
  }

  return { ref: `${MEDIA_REF_PREFIX}${storagePath}`, uploaded: true };
}

async function resolveMediaUrl(refOrUrl: string): Promise<string> {
  if (!isMediaRef(refOrUrl) || !supabase) return refOrUrl;
  const storagePath = refOrUrl.slice(MEDIA_REF_PREFIX.length);
  if (!storagePath) return refOrUrl;

  const cached = await db.mediaCache.get(storagePath);
  if (cached && cached.expiresAt - REFRESH_BUFFER_MS > Date.now()) {
    return cached.signedUrl;
  }

  const { data, error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    return cached?.signedUrl ?? '';
  }

  await db.mediaCache.put({
    storagePath,
    signedUrl: data.signedUrl,
    expiresAt: Date.now() + SIGNED_URL_TTL_SECONDS * 1000,
    updatedAt: new Date().toISOString(),
  });

  return data.signedUrl;
}

/**
 * Walks a record payload and uploads any inline base64 `data:image/...` strings
 * into the user's private Supabase Storage bucket, returning a cloud-safe payload
 * whose media fields use durable `lifeos-media://{path}` references.
 */
export async function preparePayloadForCloud(
  userId: string,
  tableName: string,
  recordId: string,
  payload: Record<string, unknown>,
): Promise<{ cloudPayload: Record<string, unknown>; mediaUploaded: number }> {
  const clone = JSON.parse(JSON.stringify(payload)) as Record<string, unknown>;
  let mediaUploaded = 0;

  const singleFields = ['imageDataUrl', 'coverImageDataUrl', 'coverDataUrl'] as const;
  for (const field of singleFields) {
    const val = clone[field];
    if (typeof val === 'string' && val.length > 0) {
      const { ref, uploaded } = await uploadDataUrlIfNeeded(userId, tableName, recordId, field, val);
      clone[field] = ref;
      if (uploaded) mediaUploaded += 1;
    }
  }

  const arrayFields = ['attachments', 'screenshots'] as const;
  for (const field of arrayFields) {
    const list = clone[field];
    if (!Array.isArray(list)) continue;
    for (let i = 0; i < list.length; i += 1) {
      const item = list[i] as Record<string, unknown> | null;
      if (!item || typeof item.dataUrl !== 'string' || item.dataUrl.length === 0) continue;
      const slot = typeof item.id === 'string' && item.id ? `${field}-${item.id}` : `${field}-${i}`;
      const { ref, uploaded } = await uploadDataUrlIfNeeded(
        userId,
        tableName,
        recordId,
        slot,
        item.dataUrl,
      );
      item.dataUrl = ref;
      if (uploaded) mediaUploaded += 1;
    }
  }

  return { cloudPayload: clone, mediaUploaded };
}

/**
 * Hydrates `lifeos-media://` references in a pulled cloud payload into fresh
 * signed URLs cached in IndexedDB so existing `<img>` elements render seamlessly.
 */
export async function hydratePayloadFromCloud(
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const clone = JSON.parse(JSON.stringify(payload)) as Record<string, unknown>;

  const singleFields = ['imageDataUrl', 'coverImageDataUrl', 'coverDataUrl'] as const;
  for (const field of singleFields) {
    const val = clone[field];
    if (isMediaRef(val)) {
      clone[field] = await resolveMediaUrl(val);
    }
  }

  const arrayFields = ['attachments', 'screenshots'] as const;
  for (const field of arrayFields) {
    const list = clone[field];
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      const item = entry as Record<string, unknown> | null;
      if (item && isMediaRef(item.dataUrl)) {
        item.dataUrl = await resolveMediaUrl(item.dataUrl);
      }
    }
  }

  return clone;
}
