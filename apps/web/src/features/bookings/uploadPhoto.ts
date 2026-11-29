import { uploadOne, type Signature } from '@/features/items/PhotoUploader';
import { api, ApiError } from '@/lib/api';

/** Уменьшает снимок с телефона (часто 4–12 МБ) до JPEG по длинной стороне. */
async function shrink(file: File, max: number, quality: number): Promise<Blob> {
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

const toDataUrl = (blob: Blob) =>
  new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = fail;
    r.readAsDataURL(blob);
  });

/**
 * Фото для протокола и спора: в Cloudinary, а без ключей (разработка) — сжатый data:URL,
 * который API принимает только вне production.
 */
export async function uploadPhoto(file: File): Promise<string> {
  // Подпись живёт час — берём новую на каждое фото.
  const s = await api<Signature>('/bookings/photos/sign', { method: 'POST' }).catch(
    (e: unknown) => {
      if (e instanceof ApiError && e.code === 'NOT_CONFIGURED') return null;
      throw e;
    },
  );
  if (!s) return toDataUrl(await shrink(file, 960, 0.6));
  const blob = await shrink(file, 2000, 0.85);
  const photo = await uploadOne(new File([blob], 'photo.jpg', { type: 'image/jpeg' }), s);
  return photo.url;
}
