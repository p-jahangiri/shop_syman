import type { CSSProperties } from 'react';
import {
  BUILTIN_STICKERS_BY_ID,
  type RichTextStickerItem,
} from '../../lib/content/rich-text-assets';

function StickerGlyph({ icon }: { icon: RichTextStickerItem['icon'] }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (icon) {
    case 'percent':
      return (
        <g {...common}>
          <line x1="19" y1="5" x2="5" y2="19" />
          <circle cx="6.5" cy="6.5" r="2.5" />
          <circle cx="17.5" cy="17.5" r="2.5" />
        </g>
      );
    case 'bolt':
      return <polygon {...common} points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />;
    case 'shield':
      return (
        <g {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </g>
      );
    case 'sparkles':
      return (
        <g {...common}>
          <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z" />
        </g>
      );
    case 'flame':
      return (
        <path
          {...common}
          d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5Z"
        />
      );
    case 'star':
      return (
        <polygon
          {...common}
          points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
        />
      );
    case 'gift':
      return (
        <g {...common}>
          <rect x="3" y="8" width="18" height="4" rx="1" />
          <path d="M12 8v13" />
          <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
          <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
        </g>
      );
    case 'truck':
      return (
        <g {...common}>
          <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
          <path d="M15 18H9" />
          <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
          <circle cx="17" cy="18" r="2" />
          <circle cx="7" cy="18" r="2" />
        </g>
      );
    case 'phone':
      return (
        <g {...common}>
          <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
          <line x1="12" y1="18" x2="12.01" y2="18" />
        </g>
      );
    case 'battery':
      return (
        <g {...common}>
          <rect x="2" y="7" width="16" height="10" rx="2" ry="2" />
          <line x1="22" y1="11" x2="22" y2="13" />
          <line x1="6" y1="10" x2="6" y2="14" />
          <line x1="10" y1="10" x2="10" y2="14" />
          <line x1="14" y1="10" x2="14" y2="14" />
        </g>
      );
    case 'check':
      return (
        <g {...common}>
          <circle cx="12" cy="12" r="10" />
          <path d="m9 12 2 2 4-4" />
        </g>
      );
    case 'heart':
      return (
        <path
          {...common}
          d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
        />
      );
    case 'party':
      return (
        <g {...common}>
          <path d="M5.8 11.3 2 22l10.7-3.79" />
          <path d="M4 3h.01" />
          <path d="M22 8h.01" />
          <path d="M15 2h.01" />
          <path d="M22 20h.01" />
          <path d="m22 2-2.24.75a2.9 2.9 0 0 0-1.96 3.12c.1.86-.57 1.63-1.45 1.63h-.38c-.86 0-1.6.6-1.76 1.44L14 10" />
          <path d="M11 13c1.93 1.93 2.83 4.17 2 5-.83.83-3.07-.07-5-2-1.93-1.93-2.83-4.17-2-5 .83-.83 3.07.07 5 2Z" />
        </g>
      );
    case 'thumbsUp':
      return (
        <path
          {...common}
          d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2h0a3.13 3.13 0 0 1 3 3.88Z"
        />
      );
    case 'crown':
      return <path {...common} d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14" />;
    case 'clock':
      return (
        <g {...common}>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </g>
      );
    case 'headset':
      return (
        <g {...common}>
          <path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z" />
          <path d="M21 16v2a4 4 0 0 1-4 4h-5" />
        </g>
      );
    case 'award':
      return (
        <g {...common}>
          <circle cx="12" cy="8" r="6" />
          <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
        </g>
      );
    case 'tag':
      return (
        <g {...common}>
          <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
          <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
        </g>
      );
    case 'lock':
      return (
        <g {...common}>
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </g>
      );
    case 'rocket':
      return (
        <g {...common}>
          <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
          <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
          <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
          <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
        </g>
      );
    case 'bulb':
      return (
        <g {...common}>
          <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
          <path d="M9 18h6" />
          <path d="M10 22h4" />
        </g>
      );
    case 'alert':
      return (
        <g {...common}>
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </g>
      );
    case 'gem':
      return (
        <g {...common}>
          <path d="M6 3h12l4 6-10 13L2 9Z" />
          <path d="M11 3 8 9l4 13 4-13-3-6" />
          <path d="M2 9h20" />
        </g>
      );
  }
}

export function BuiltinStickerBadge({
  stickerId,
  locale = 'fa',
  size = 'md',
  inline = false,
  customLabel,
  widthPx,
}: {
  stickerId: string;
  locale?: 'fa' | 'en';
  size?: 'sm' | 'md' | 'lg';
  inline?: boolean;
  customLabel?: string | null;
  widthPx?: number | null;
}) {
  const item = BUILTIN_STICKERS_BY_ID.get(stickerId);
  if (!item) return null;
  const text = customLabel?.trim() || (locale === 'fa' ? item.badgeTextFa : item.badgeTextEn);
  const scaled = typeof widthPx === 'number' && widthPx >= 24 && widthPx <= 480;
  const dynamicFontPx = scaled ? Math.max(10, Math.min(34, Math.round(widthPx * 0.11))) : undefined;
  const dynamicIconPx = scaled
    ? Math.max(12, Math.min(40, Math.round(widthPx * 0.14)))
    : size === 'sm'
      ? 14
      : size === 'lg'
        ? 24
        : 18;
  const style: CSSProperties = {
    background: `linear-gradient(135deg, ${item.accentFrom}, ${item.accentTo})`,
    color: item.textColor,
    ...(scaled
      ? {
          minWidth: `${widthPx}px`,
          maxWidth: '100%',
          justifyContent: 'center',
          fontSize: `${dynamicFontPx}px`,
          padding: `${Math.max(4, Math.round(dynamicFontPx! * 0.36))}px ${Math.max(10, Math.round(dynamicFontPx! * 0.9))}px`,
        }
      : {}),
  };
  return (
    <span
      className={`rt-sticker-badge rt-sticker-${size} ${inline ? 'rt-sticker-inline' : 'rt-sticker-block-badge'}`}
      style={style}
      role="img"
      aria-label={text}
    >
      <svg
        className="rt-sticker-icon"
        viewBox="0 0 24 24"
        width={dynamicIconPx}
        height={dynamicIconPx}
        aria-hidden="true"
      >
        <StickerGlyph icon={item.icon} />
      </svg>
      <span className="rt-sticker-text">{text}</span>
    </span>
  );
}
