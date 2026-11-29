import { createHash } from 'node:crypto';
import type { Env } from '../env';
import { notConfigured } from './errors';

export type UploadSignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
};

/**
 * Подписанная загрузка (D-08): браузер грузит файл прямо в Cloudinary,
 * секрет остаётся на сервере. Подпись — SHA-1 от отсортированных параметров + секрет.
 * https://cloudinary.com/documentation/authentication_signatures
 */
export function signUpload(env: Env, folder: string): UploadSignature {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey } = env;
  const secret = env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !secret) throw notConfigured('Загрузка фото (Cloudinary)');
  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `folder=${folder}&timestamp=${timestamp}`;
  const signature = createHash('sha1')
    .update(toSign + secret)
    .digest('hex');
  return { cloudName, apiKey, timestamp, folder, signature };
}

/** Принимаем только свои картинки: из своего облака Cloudinary или загруженные в базу (D-41). */
export function isOwnCloudinaryUrl(env: Env, url: string): boolean {
  if (
    /^\/api\/v1\/uploads\/[a-z0-9]+$/.test(url.slice(env.WEB_URL.length)) &&
    url.startsWith(env.WEB_URL)
  )
    return true;
  if (!env.CLOUDINARY_CLOUD_NAME) return false;
  return url.startsWith(`https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/upload/`);
}
