import { ImageResponse } from 'next/og';
import { THEME_TOKENS } from '@/lib/theme/tokens';

/** Иконки сайта и PWA (TASKS 19.4): PNG 192 и 512 из токенов темы, генерируются при сборке. */
export function generateImageMetadata() {
  return [192, 512].map((size) => ({
    id: String(size),
    size: { width: size, height: size },
    contentType: 'image/png',
  }));
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const size = Number(await id);
  const t = THEME_TOKENS.dark;
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: t.bg,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size * 0.7,
          height: size * 0.7,
          borderRadius: size * 0.16,
          background: t.accent,
          color: t['on-accent'],
          fontSize: size * 0.34,
          fontWeight: 800,
          letterSpacing: -size * 0.01,
          transform: 'rotate(-4deg)',
        }}
      >
        ST
      </div>
    </div>,
    { width: size, height: size },
  );
}
