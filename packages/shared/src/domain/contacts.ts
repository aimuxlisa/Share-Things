/**
 * Маскировка контактов в чате до оплаты (SPEC § 5, AC-08): телефоны, email,
 * ссылки и @username заменяются на «•••», чтобы сделку не увели мимо платформы.
 */
const PATTERNS: RegExp[] = [
  // email
  /[\w.+-]+@[\w-]+(\.[\w-]+)+/gi,
  // ссылки и домены: http(s)://…, www.…, t.me/…, wa.me/…
  /\b(?:https?:\/\/|www\.)\S+/gi,
  /\b(?:t\.me|wa\.me|vk\.com|instagram\.com)\/\S*/gi,
  // @username (Telegram, Instagram)
  /(^|[^\w@])@[a-z0-9_]{4,32}\b/gi,
  // телефоны: 7+ цифр с пробелами, скобками, дефисами, +
  /\+?\d(?:[\s()-]*\d){6,}/g,
];

export const MASK = '•••';

export function maskContacts(text: string): { text: string; flagged: boolean } {
  let out = text;
  for (const re of PATTERNS) {
    out = out.replace(re, (m: string, lead?: unknown) =>
      typeof lead === 'string' && m.startsWith(lead) && !m.startsWith('@')
        ? `${lead}${MASK}`
        : MASK,
    );
  }
  return { text: out, flagged: out !== text };
}
