/**
 * Нужный размер из Cloudinary вместо оригинала (TASKS 19.2): f_auto — WebP/AVIF по браузеру,
 * q_auto — сжатие. Чужие адреса возвращаются без изменений.
 */
export function cld(url: string, w: number) {
  return url.includes('res.cloudinary.com') && url.includes('/upload/')
    ? url.replace('/upload/', `/upload/c_limit,w_${w},f_auto,q_auto/`)
    : url;
}

/** srcset из нескольких ширин; для чужих адресов — undefined. */
export function cldSrcSet(url: string, widths: readonly number[]) {
  if (!url.includes('res.cloudinary.com')) return undefined;
  return widths.map((w) => `${cld(url, w)} ${w}w`).join(', ');
}
