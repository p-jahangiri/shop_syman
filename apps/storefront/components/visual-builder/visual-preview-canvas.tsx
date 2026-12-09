'use client';
/* eslint-disable @next/next/no-img-element -- Visual preview canvas renders live draft image URLs inside the admin iframe. */
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Trash2 } from 'lucide-react';
import type {
  Category,
  HomeBlock,
  Product,
  SiteAppearance,
  SiteContent,
} from '@sayman/web-shared/lib/shared/types.ts';
import type { SitePalette } from '@sayman/web-shared/lib/content/site-palette.ts';
import { resolveStorefrontColors } from '@sayman/web-shared/lib/content/brand-colors.ts';
import { ProductGrid } from '@/components/catalog/product-card';
import { RichHomeBlock } from '@/components/content/home-rich-blocks';
import {
  applyProductBlockRule,
  formatJalaliTehran,
} from '@sayman/web-shared/lib/content/home-blocks-contract.ts';
import './visual-preview-canvas.css';

type SyncPayload = {
  type: 'sayman:vb:sync';
  hero?: SiteContent['hero'];
  blocks?: HomeBlock[];
  announcement?: string;
  appearance?: SiteAppearance;
  palette?: SitePalette;
  font?: 'vazirmatn' | 'noto-arabic' | 'system';
  selectedId?: string | null;
  theme?: 'light' | 'dark';
  viewport?: 'desktop' | 'tablet' | 'mobile';
  previewOnly?: boolean;
  xray?: boolean;
};

const ALLOWED_ADMIN_ORIGINS = new Set(['http://127.0.0.1:3173', 'http://localhost:3173']);

const PADDING_MAP = {
  none: '0.35rem',
  sm: '1.1rem',
  md: '2.25rem',
  lg: '3.75rem',
} as const;

const BLOCK_LABELS: Record<HomeBlock['kind'], string> = {
  categories: 'دسته‌بندی‌ها',
  collection: 'محصولات منتخب',
  promotions: 'بنرهای تبلیغاتی',
  products: 'فهرست محصولات',
  spotlight: 'لحظهٔ سایمان',
  brands: 'برندها',
  cheque: 'معرفی خرید چکی',
  hero_slider: 'اسلایدر تمام‌عرض',
  flash_sale: 'فروش ویژه (شمارش معکوس)',
  bento_banners: 'بنرهای موزاییکی (بنتو)',
  trust_badges: 'نوار اعتماد و مزایا',
  split_feature: 'معرفی دوتکه (متن + تصویر)',
  faq_block: 'پرسش‌های متداول',
  rich_promo: 'بنر کمپین متنی',
};

export function VisualPreviewCanvas({
  initialHero,
  initialBlocks,
  categories,
  products,
  locale,
}: {
  initialHero: SiteContent['hero'];
  initialBlocks: HomeBlock[];
  categories: Category[];
  products: Product[];
  locale: 'fa' | 'en';
}) {
  const [hero, setHero] = useState<SiteContent['hero']>(initialHero);
  const [blocks, setBlocks] = useState<HomeBlock[]>(initialBlocks);
  const [announcement, setAnnouncement] = useState<string>('');
  const [appearance, setAppearance] = useState<SiteAppearance>({});
  const [palette, setPalette] = useState<SitePalette | undefined>(undefined);
  const [font, setFont] = useState<'vazirmatn' | 'noto-arabic' | 'system'>('vazirmatn');
  const [selectedId, setSelectedId] = useState<string | null>('hero');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [previewOnly, setPreviewOnly] = useState(false);
  const [xray, setXray] = useState(false);
  const [parentOrigin, setParentOrigin] = useState<string>('http://127.0.0.1:3173');

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    root.dataset.shopCorners = appearance.corners ?? 'rounded';
    root.dataset.shopDensity = appearance.density ?? 'comfortable';
    root.dataset.shopCards = appearance.cards ?? 'classic';
    root.dataset.shopSurface = appearance.surface ?? 'glass';
    root.dataset.shopHero = appearance.heroLayout ?? 'split';
    root.dataset.shopFont = font;
    root.dataset.shopMotion = appearance.motion ?? 'full';
    const colors = resolveStorefrontColors(theme, palette);
    root.style.setProperty('--primary', colors.brand.fill);
    root.style.setProperty('--primary-fill', colors.brand.fill);
    root.style.setProperty('--primary-foreground', colors.brand.text);
    root.style.setProperty('--sf-radius', appearance.corners === 'soft' ? '10px' : '20px');
    root.style.setProperty('--surface', colors.regions.cards);
    root.style.setProperty('--surface-soft', colors.regions.canvas);
    root.style.setProperty('--foreground', theme === 'dark' ? '#f1f4f0' : '#181c18');
    root.style.setProperty('--muted', theme === 'dark' ? '#a6b3aa' : '#5e6860');
    root.style.setProperty(
      '--border',
      theme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(24,28,24,0.12)',
    );
  }, [theme, appearance, palette, font]);

  useEffect(() => {
    if (!selectedId) return;
    const target = document.querySelector<HTMLElement>(`[data-vb-id="${CSS.escape(selectedId)}"]`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selectedId]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (!ALLOWED_ADMIN_ORIGINS.has(event.origin) && event.origin !== window.location.origin) {
        return;
      }
      const data = event.data as SyncPayload | null;
      if (!data || data.type !== 'sayman:vb:sync') return;
      setParentOrigin(event.origin);
      if (data.hero) setHero(data.hero);
      if (Array.isArray(data.blocks)) setBlocks(data.blocks);
      if (typeof data.announcement === 'string') setAnnouncement(data.announcement);
      if (data.appearance) setAppearance(data.appearance);
      if (data.palette !== undefined) setPalette(data.palette);
      if (data.font === 'vazirmatn' || data.font === 'noto-arabic' || data.font === 'system') {
        setFont(data.font);
      }
      if (data.selectedId !== undefined) setSelectedId(data.selectedId);
      if (data.theme === 'light' || data.theme === 'dark') setTheme(data.theme);
      if (data.viewport === 'desktop' || data.viewport === 'tablet' || data.viewport === 'mobile') {
        setViewport(data.viewport);
      }
      if (typeof data.previewOnly === 'boolean') setPreviewOnly(data.previewOnly);
      if (typeof data.xray === 'boolean') setXray(data.xray);
    }
    window.addEventListener('message', onMessage);
    if (window.parent && window.parent !== window) {
      for (const origin of ALLOWED_ADMIN_ORIGINS) {
        try {
          window.parent.postMessage({ type: 'sayman:vb:ready' }, origin);
        } catch {
          // Ignore mismatched target origins.
        }
      }
    }
    return () => window.removeEventListener('message', onMessage);
  }, []);

  function notifySelect(id: string) {
    setSelectedId(id);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'sayman:vb:select', id }, parentOrigin);
    }
  }

  function notifyAction(id: string, action: 'up' | 'down' | 'duplicate' | 'toggle' | 'delete') {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'sayman:vb:action', id, action }, parentOrigin);
    }
  }

  function notifyInlineEdit(
    target: 'hero' | 'announcement' | 'block',
    field: string,
    value: string,
    id?: string,
  ) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        { type: 'sayman:vb:inline-edit', target, field, value, ...(id ? { id } : {}) },
        parentOrigin,
      );
    }
  }

  const cardRadius = appearance.corners === 'soft' ? '8px' : '18px';
  const sectionPadding = appearance.density === 'compact' ? '1.35rem 1.25rem' : '2.25rem 1.75rem';
  const primaryColor =
    theme === 'dark' ? (palette?.primaryDark ?? '#8dd1b6') : (palette?.primaryLight ?? '#405833');
  const canvasBg =
    theme === 'dark'
      ? (palette?.sections?.canvas?.dark ?? '#101412')
      : (palette?.sections?.canvas?.light ?? '#fafaf8');
  const heroBg =
    theme === 'dark'
      ? `linear-gradient(135deg, ${palette?.heroDark ?? '#1b241d'} 0%, #141916 100%)`
      : `linear-gradient(135deg, ${palette?.heroLight ?? '#e5efe0'} 0%, #f8f9f5 100%)`;
  const blockBgMap = {
    default: 'transparent',
    surface: theme === 'dark' ? '#1b221e' : '#edf1ea',
    accent: theme === 'dark' ? `${primaryColor}26` : `${primaryColor}1a`,
    dark: '#141815',
  } as const;
  const isCompactHero = appearance.heroLayout === 'compact';

  const uniqueBrands = Array.from(new Set(products.map((p) => p.brand).filter(Boolean))).slice(
    0,
    8,
  );

  return (
    <div
      className="storefront-design vb-canvas-root"
      data-vb-font={font}
      data-vb-motion={appearance.motion ?? 'full'}
      dir={locale === 'fa' ? 'rtl' : 'ltr'}
      style={{
        minHeight: '100vh',
        padding: appearance.density === 'compact' ? '0.65rem' : '1.15rem',
        background: canvasBg,
        color: theme === 'dark' ? '#f1f4f0' : '#181c18',
        transition: 'background 180ms ease, color 180ms ease',
      }}
    >
      {/* Global Announcement Bar */}
      {announcement ? (
        <div
          data-vb-id="global"
          role="button"
          tabIndex={0}
          onClick={() => !previewOnly && notifySelect('global')}
          onKeyDown={(e) => {
            if (!previewOnly && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              notifySelect('global');
            }
          }}
          style={{
            padding: '0.55rem 1rem',
            marginBottom: '0.85rem',
            borderRadius: cardRadius,
            textAlign: 'center',
            fontSize: '0.85rem',
            fontWeight: 600,
            cursor: previewOnly ? 'default' : 'pointer',
            background: primaryColor,
            color: theme === 'dark' ? '#0e1410' : '#ffffff',
            outline: !previewOnly && selectedId === 'global' ? '2.5px solid #81c784' : 'none',
            transition: 'background 180ms ease, border-radius 180ms ease',
          }}
        >
          <span
            key={announcement}
            role="textbox"
            tabIndex={0}
            aria-label="ویرایش نوار اعلان"
            contentEditable
            suppressContentEditableWarning
            onFocus={() => notifySelect('global')}
            onBlur={(e) => {
              const next = e.currentTarget.textContent?.trim() ?? '';
              if (next && next !== announcement) {
                setAnnouncement(next);
                notifyInlineEdit('announcement', 'announcement', next);
              }
            }}
          >
            {announcement}
          </span>
        </div>
      ) : null}

      {/* Hero Section */}
      <section
        data-vb-id="hero"
        className="vb-hero-card vb-animated-section"
        role="button"
        tabIndex={0}
        onClick={() => !previewOnly && notifySelect('hero')}
        onKeyDown={(e) => {
          if (!previewOnly && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            notifySelect('hero');
          }
        }}
        style={{
          position: 'relative',
          padding: isCompactHero ? '1.4rem 1.5rem' : sectionPadding,
          borderRadius: cardRadius,
          marginBottom: appearance.density === 'compact' ? '0.85rem' : '1.25rem',
          cursor: previewOnly ? 'default' : 'pointer',
          background: heroBg,
          outline: previewOnly
            ? 'none'
            : selectedId === 'hero'
              ? '2.5px solid #2e7d32'
              : xray
                ? '1.5px dashed #1976d2'
                : '1px solid rgba(128,128,128,0.16)',
          transition: 'all 180ms ease',
        }}
      >
        {!previewOnly ? (
          <div
            style={{
              position: 'absolute',
              top: 10,
              insetInlineStart: 12,
              background: selectedId === 'hero' ? '#2e7d32' : 'rgba(20,24,21,0.75)',
              color: '#fff',
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '2px 10px',
              borderRadius: 999,
            }}
          >
            بنر اصلی (Hero)
          </div>
        ) : null}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              hero.image && !isCompactHero ? 'minmax(0, 1.2fr) minmax(0, 0.8fr)' : '1fr',
            gap: '1.5rem',
            alignItems: 'center',
            marginTop: previewOnly ? 0 : '1rem',
          }}
        >
          <div>
            {hero.eyebrow ? <div className="vb-eyebrow-pill">{hero.eyebrow}</div> : null}
            <h1
              key={hero.title}
              contentEditable
              suppressContentEditableWarning
              onFocus={() => notifySelect('hero')}
              onBlur={(e) => {
                const next = e.currentTarget.textContent?.trim() ?? '';
                if (next && next !== hero.title) {
                  setHero((prev) => ({ ...prev, title: next }));
                  notifyInlineEdit('hero', 'title', next);
                }
              }}
              style={{
                fontSize: 'clamp(1.5rem, 3.2vw, 2.35rem)',
                fontWeight: 850,
                letterSpacing: '-0.02em',
                margin: '0 0 0.85rem',
                lineHeight: 1.38,
              }}
            >
              {hero.title || 'عنوان اصلی فروشگاه'}
            </h1>
            <p
              key={hero.description}
              contentEditable={!previewOnly}
              suppressContentEditableWarning
              onFocus={() => notifySelect('hero')}
              onBlur={(e) => {
                const next = e.currentTarget.textContent?.trim() ?? '';
                if (next && next !== hero.description) {
                  setHero((prev) => ({ ...prev, description: next }));
                  notifyInlineEdit('hero', 'description', next);
                }
              }}
              style={{ margin: '0 0 1.4rem', opacity: 0.84, lineHeight: 1.85, maxWidth: 560 }}
            >
              {hero.description || 'توضیح کوتاه معرفی فروشگاه در اینجا نمایش داده می‌شود.'}
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span
                className="vb-cta-primary"
                style={{
                  borderRadius: appearance.corners === 'soft' ? 8 : 999,
                  color: theme === 'dark' ? '#0e1410' : '#fff',
                }}
              >
                {hero.action || 'مشاهده محصولات'}
              </span>
              {hero.secondary ? (
                <span
                  className="vb-cta-secondary"
                  style={{
                    borderRadius: appearance.corners === 'soft' ? 8 : 999,
                  }}
                >
                  {hero.secondary}
                </span>
              ) : null}
            </div>
          </div>
          {hero.image ? (
            <div style={{ textAlign: 'center' }}>
              <img
                className="vb-hero-media-img"
                src={hero.image}
                alt={hero.title || 'Hero'}
                style={{
                  maxWidth: '100%',
                  maxHeight: 260,
                  objectFit: 'contain',
                  borderRadius: 16,
                }}
              />
            </div>
          ) : null}
        </div>
      </section>

      {/* Dynamic Home Blocks */}
      {blocks.map((block, index) => {
        const isSelected = selectedId === block.id;
        const paddingY = PADDING_MAP[block.style?.paddingY ?? 'md'];
        const bgKey = block.style?.background ?? 'default';
        const isDarkBg = bgKey === 'dark';
        const textAlign = block.style?.textAlign ?? 'start';
        const limit = block.limit ?? 4;
        const hiddenForDevice =
          (viewport === 'mobile' && block.visibility?.mobile === false) ||
          (viewport !== 'mobile' && block.visibility?.desktop === false);
        if (previewOnly && (!block.enabled || hiddenForDevice)) return null;
        const effectiveCardStyle = block.style?.cardStyle ?? appearance.cards ?? 'classic';
        const sliceProducts = applyProductBlockRule(products, block.productRule).slice(
          0,
          Math.min(limit, 8),
        );

        return (
          <section
            key={block.id}
            data-vb-id={block.id}
            className="vb-animated-section"
            role="button"
            tabIndex={0}
            onClick={() => !previewOnly && notifySelect(block.id)}
            onKeyDown={(e) => {
              if (!previewOnly && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                notifySelect(block.id);
              }
            }}
            style={{
              position: 'relative',
              padding: `${paddingY} 1.25rem`,
              marginBottom: appearance.density === 'compact' ? '0.65rem' : '1.1rem',
              borderRadius: cardRadius,
              cursor: previewOnly ? 'default' : 'pointer',
              opacity: !block.enabled || hiddenForDevice ? 0.42 : 1,
              background: blockBgMap[bgKey],
              color: isDarkBg ? '#f5f7f4' : 'inherit',
              textAlign,
              outline: previewOnly
                ? 'none'
                : isSelected
                  ? '2.5px solid #2e7d32'
                  : hiddenForDevice
                    ? '1.5px dashed #ed6c02'
                    : xray
                      ? '1.5px dashed #1976d2'
                      : '1px solid rgba(128,128,128,0.18)',
              transition: 'all 180ms ease',
            }}
          >
            {/* Floating section toolbar */}
            {!previewOnly ? (
              <div
                role="toolbar"
                aria-label="عملیات بخش"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  top: 8,
                  insetInlineEnd: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  background: isSelected ? '#2e7d32' : 'rgba(20,24,21,0.82)',
                  color: '#fff',
                  padding: '3px 8px',
                  borderRadius: 999,
                  fontSize: '0.72rem',
                  zIndex: 4,
                }}
              >
                <span style={{ fontWeight: 700, paddingInline: 4 }}>
                  {BLOCK_LABELS[block.kind] ?? block.kind}
                  {!block.enabled
                    ? ' (غیرفعال)'
                    : hiddenForDevice
                      ? viewport === 'mobile'
                        ? ' (مخفی در موبایل)'
                        : ' (مخفی در دسکتاپ)'
                      : ''}
                </span>
                <button
                  type="button"
                  aria-label="بالا"
                  disabled={index === 0}
                  onClick={() => notifyAction(block.id, 'up')}
                  style={{
                    background: 'transparent',
                    border: 0,
                    color: '#fff',
                    cursor: 'pointer',
                    padding: 2,
                  }}
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  aria-label="پایین"
                  disabled={index === blocks.length - 1}
                  onClick={() => notifyAction(block.id, 'down')}
                  style={{
                    background: 'transparent',
                    border: 0,
                    color: '#fff',
                    cursor: 'pointer',
                    padding: 2,
                  }}
                >
                  <ArrowDown size={13} />
                </button>
                <button
                  type="button"
                  aria-label="کپی"
                  onClick={() => notifyAction(block.id, 'duplicate')}
                  style={{
                    background: 'transparent',
                    border: 0,
                    color: '#fff',
                    cursor: 'pointer',
                    padding: 2,
                  }}
                >
                  <Copy size={13} />
                </button>
                <button
                  type="button"
                  aria-label="نمایش/مخفی"
                  onClick={() => notifyAction(block.id, 'toggle')}
                  style={{
                    background: 'transparent',
                    border: 0,
                    color: '#fff',
                    cursor: 'pointer',
                    padding: 2,
                  }}
                >
                  {block.enabled ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
                <button
                  type="button"
                  aria-label="حذف"
                  onClick={() => notifyAction(block.id, 'delete')}
                  style={{
                    background: 'transparent',
                    border: 0,
                    color: '#ffcdd2',
                    cursor: 'pointer',
                    padding: 2,
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ) : null}

            {/* Section heading */}
            <div
              style={{
                marginTop: previewOnly ? 0 : '1.25rem',
                marginBottom: '1rem',
                display: 'flex',
                flexDirection: textAlign === 'center' ? 'column' : 'row',
                justifyContent: textAlign === 'center' ? 'center' : 'space-between',
                alignItems: textAlign === 'center' ? 'center' : 'flex-end',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <div>
                {block.eyebrow ? (
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, opacity: 0.72 }}>
                    {block.eyebrow}
                  </div>
                ) : null}
                <h2
                  key={block.title ?? block.kind}
                  contentEditable={!previewOnly}
                  suppressContentEditableWarning
                  onFocus={() => notifySelect(block.id)}
                  onBlur={(e) => {
                    const next = e.currentTarget.textContent?.trim() ?? '';
                    if (next && next !== block.title) {
                      setBlocks((prev) =>
                        prev.map((b) => (b.id === block.id ? { ...b, title: next } : b)),
                      );
                      notifyInlineEdit('block', 'title', next, block.id);
                    }
                  }}
                  style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0.25rem 0 0.35rem' }}
                >
                  {block.title || BLOCK_LABELS[block.kind]}
                </h2>
                {block.description ? (
                  <p
                    key={block.description}
                    contentEditable={!previewOnly}
                    suppressContentEditableWarning
                    onFocus={() => notifySelect(block.id)}
                    onBlur={(e) => {
                      const next = e.currentTarget.textContent?.trim() ?? '';
                      if (next && next !== block.description) {
                        setBlocks((prev) =>
                          prev.map((b) => (b.id === block.id ? { ...b, description: next } : b)),
                        );
                        notifyInlineEdit('block', 'description', next, block.id);
                      }
                    }}
                    style={{ margin: 0, fontSize: '0.88rem', opacity: 0.78 }}
                  >
                    {block.description}
                  </p>
                ) : null}
                {!previewOnly && (block.startsAt || block.endsAt) ? (
                  <div style={{ fontSize: '0.72rem', opacity: 0.72, marginTop: 4 }}>
                    زمان‌بندی: {block.startsAt ? formatJalaliTehran(block.startsAt) : 'از اکنون'} تا{' '}
                    {block.endsAt ? formatJalaliTehran(block.endsAt) : 'بدون محدودیت'}
                  </div>
                ) : null}
              </div>
              {block.action ? (
                <span
                  style={{
                    padding: '0.45rem 1rem',
                    borderRadius: appearance.corners === 'soft' ? 6 : 999,
                    background: primaryColor,
                    color: theme === 'dark' ? '#0e1410' : '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    flexShrink: 0,
                  }}
                >
                  {block.action}
                </span>
              ) : null}
            </div>

            {/* Block Body Preview */}
            {block.kind === 'categories' ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(auto-fill, minmax(120px, 1fr))`,
                  gap: '0.75rem',
                }}
              >
                {categories.slice(0, 8).map((cat) => (
                  <div key={cat.key} className="vb-category-tile">
                    {cat.name}
                  </div>
                ))}
              </div>
            ) : block.kind === 'promotions' ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '0.85rem',
                }}
              >
                {(block.items?.length
                  ? block.items
                  : [
                      {
                        eyebrow: 'بنر نمونه',
                        title: 'از بازرس سمت چپ بنر اضافه کنید',
                        action: 'مشاهده',
                        href: '/catalog',
                        image: '',
                      },
                    ]
                ).map((promo, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '1.1rem',
                      borderRadius: 14,
                      border: '1px solid rgba(128,128,128,0.22)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.75rem', opacity: 0.75 }}>{promo.eyebrow}</div>
                      <div style={{ fontWeight: 700, margin: '4px 0 8px' }}>{promo.title}</div>
                      <span style={{ fontSize: '0.8rem', textDecoration: 'underline' }}>
                        {promo.action}
                      </span>
                    </div>
                    {promo.image ? (
                      <img
                        src={promo.image}
                        alt={promo.title}
                        style={{ width: 72, height: 72, objectFit: 'contain', borderRadius: 10 }}
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            ) : block.kind === 'products' ||
              block.kind === 'collection' ||
              block.kind === 'spotlight' ? (
              <div style={{ pointerEvents: 'none' }}>
                <ProductGrid
                  items={sliceProducts}
                  cardStyle={effectiveCardStyle}
                  layout={block.style?.layout ?? 'grid'}
                  columnsDesktop={block.style?.columnsDesktop}
                  columnsMobile={block.style?.columnsMobile}
                />
              </div>
            ) : block.kind === 'hero_slider' ||
              block.kind === 'flash_sale' ||
              block.kind === 'bento_banners' ||
              block.kind === 'trust_badges' ||
              block.kind === 'split_feature' ||
              block.kind === 'faq_block' ||
              block.kind === 'rich_promo' ? (
              <div style={{ pointerEvents: 'none' }}>
                <RichHomeBlock block={block} products={sliceProducts} locale={locale} preview />
              </div>
            ) : block.kind === 'cheque' ? (
              <div className="vb-cheque-card">
                <div>
                  <strong style={{ display: 'block', fontSize: '1.05rem', marginBottom: 6 }}>
                    خرید چکی شفاف و مطمئن سایمان
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.88rem', opacity: 0.84, lineHeight: 1.75 }}>
                    پیش‌پرداخت منعطف، محاسبهٔ دقیق سررسیدها پیش از ثبت سفارش و تأیید آنلاین مدارک.
                  </p>
                </div>
                <span
                  className="vb-cta-primary"
                  style={{
                    borderRadius: appearance.corners === 'soft' ? 8 : 999,
                    color: theme === 'dark' ? '#0e1410' : '#ffffff',
                  }}
                >
                  {block.action || 'مشاهده شرایط چکی'}
                </span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                {(uniqueBrands.length > 0
                  ? uniqueBrands
                  : ['Apple', 'Samsung', 'Xiaomi', 'Sony', 'ASUS', 'Lenovo']
                ).map((brand) => (
                  <span key={brand} className="vb-brand-pill">
                    {brand}
                  </span>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
