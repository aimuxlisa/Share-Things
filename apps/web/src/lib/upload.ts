import { uploadOne, type Signature } from '@/features/items/PhotoUploader';
import { API_PREFIX } from '@sharethings/shared';
import { api, API_URL, ApiError, getAccessToken, refreshSession } from '@/lib/api';

/** Уменьшает снимок (с телефона часто 4–12 МБ) до JPEG по длинной стороне. */
export async function shrink(file: Blob, max: number, quality: number): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error('encode'))), 'image/jpeg', quality),
  );
}

/**
 * Загрузка картинки: в Cloudinary, если ключи есть, иначе — в базу ShareThings (D-41).
 * signPath — эндпоинт подписи Cloudinary для нужной папки. Возвращает адрес фото.
 */
export async function uploadImage(file: File, signPath: string, maxSide = 1600): Promise<string> {
  const blob = await shrink(file, maxSide, 0.82);
  const sig = await api<Signature>(signPath, { method: 'POST' }).catch((e: unknown) => {
    if (e instanceof ApiError && e.code === 'NOT_CONFIGURED') return null;
    throw e;
  });
  if (sig) {
    const photo = await uploadOne(new File([blob], 'photo.jpg', { type: 'image/jpeg' }), sig);
    return photo.url;
  }
  const token = getAccessToken() ?? (await refreshSession());
  const r = await fetch(`${API_URL}${API_PREFIX}/uploads`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/jpeg', Authorization: `Bearer ${token}` },
    body: blob,
    credentials: 'include',
  });
  if (!r.ok) throw new Error('upload');
  const j = (await r.json()) as { data: { url: string } };
  return j.data.url;
}
