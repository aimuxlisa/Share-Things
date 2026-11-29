import { uploadImage } from '@/lib/upload';

/** Фото для протокола и спора: Cloudinary или база ShareThings (D-41). */
export function uploadPhoto(file: File): Promise<string> {
  return uploadImage(file, '/bookings/photos/sign', 2000);
}
