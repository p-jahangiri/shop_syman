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
import { ProductGrid } from '@/components/catalog/product-card';
import { RichHomeBlock } from '@/components/content/home-rich-blocks';
import { applyProductBlockRule } from '@sayman/web-shared/lib/content/home-blocks-contract.ts';

type SyncPayload = {
  type: 'sayman:vb:sync';
  hero?: SiteContent['hero'];
  blocks?: HomeBlock[];
  announcement?: string;
  appearance?: SiteAppearance;
  selectedId?: string | null;
  theme?: 'light' | 'dark';
  xray?: boolean;
};

const ALLOWED_ADMIN_ORIGINS = new Set(['http://127.0.0.1:3173', 'http://localhost:3173']);

const PADDING_MAP = {
  none: '0.25rem',
  sm: '1rem',
  md: '2rem',
  lg: '3.25rem',
} as const;

const BG_MAP = {
  default: 'transparent',
  surface: 'var(--surface, #f6f7f5)',
  accent: 'rgba(64, 88, 51, 0.08)',
  dark: '#141815',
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
  const [selectedId, setSelectedId] = useState<string | null>('hero');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [xray, setXray] = useState(false);
  const [parentOrigin, setParentOrigin] = useState<string>('http://127.0.0.1:3173');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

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
      if (data.selectedId !== undefined) setSelectedId(data.selectedId);
      if (data.theme === 'light' || data.theme === 'dark') setTheme(data.theme);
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

  function notifyInlineEdit(target: 'hero' | 'announcement', field: string, value: string) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        { type: 'sayman:vb:inline-edit', target, field, value },
        parentOrigin,
      );
    }
  }

  const cardRadius = appearance.corners === 'soft' ? '10px' : '18px';
  const sectionPadding = appearance.density === 'compact' ? '1.35rem 1.25rem' : '2.25rem 1.75rem';

  return (
    <div
      dir={locale === 'fa' ? 'rtl' : 'ltr'}
      style={{
        minHeight: '100vh',
        padding: '1rem',
        background: theme === 'dark' ? '#101412' : 'var(--bg, #fafaf8)',
        color: theme === 'dark' ? '#f1f4f0' : 'inherit',
      }}
    >
      {/* Global Announcement Bar */}
      {announcement ? (
        <div
          data-vb-id="global"
          role="button"
          tabIndex={0}
          onClick={() => notifySelect('global')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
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
            cursor: 'pointer',
            background: theme === 'dark' ? '#243225' : '#405833',
            color: '#ffffff',
            outline: selectedId === 'global' ? '2.5px solid #81c784' : 'none',
          }}
        >
          <span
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
        role="button"
        tabIndex={0}
        onClick={() => notifySelect('hero')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            notifySelect('hero');
          }
        }}
        style={{
          position: 'relative',
          padding: sectionPadding,
          borderRadius: cardRadius,
          marginBottom: '1.25rem',
          cursor: 'pointer',
          background:
            theme === 'dark'
              ? 'linear-gradient(135deg, #1b241d 0%, #141916 100%)'
              : 'linear-gradient(135deg, #eef3ea 0%, #f8f9f5 100%)',
          outline:
            selectedId === 'hero'
              ? '2.5px solid #2e7d32'
              : xray
                ? '1.5px dashed #1976d2'
                : '1px solid rgba(0,0,0,0.08)',
          transition: 'outline 140ms ease',
        }}
      >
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
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: hero.image ? 'minmax(0, 1.2fr) minmax(0, 0.8fr)' : '1fr',
            gap: '1.5rem',
            alignItems: 'center',
            marginTop: '1rem',
          }}
        >
          <div>
            {hero.eyebrow ? (
              <div style={{ fontSize: '0.82rem', fontWeight: 700, opacity: 0.78, marginBottom: 6 }}>
                {hero.eyebrow}
              </div>
            ) : null}
            <h1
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
                fontSize: 'clamp(1.35rem, 3vw, 2.1rem)',
                margin: '0 0 0.75rem',
                lineHeight: 1.35,
              }}
            >
              {hero.title || 'عنوان اصلی فروشگاه'}
            </h1>
            <p style={{ margin: '0 0 1.25rem', opacity: 0.84, lineHeight: 1.7 }}>
              {hero.description || 'توضیح کوتاه معرفی فروشگاه در اینجا نمایش داده می‌شود.'}
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span
                style={{
                  padding: '0.55rem 1.2rem',
                  borderRadius: 10,
                  background: '#405833',
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                }}
              >
                {hero.action || 'مشاهده محصولات'}
              </span>
              {hero.secondary ? (
                <span
                  style={{
                    padding: '0.55rem 1.2rem',
                    borderRadius: 10,
                    border: '1px solid currentColor',
                    opacity: 0.85,
                    fontSize: '0.9rem',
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
                src={hero.image}
                alt={hero.title || 'Hero'}
                style={{
                  maxWidth: '100%',
                  maxHeight: 240,
                  objectFit: 'contain',
                  borderRadius: 14,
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
        const sliceProducts = applyProductBlockRule(products, block.productRule).slice(
          0,
          Math.min(limit, 8),
        );

        return (
          <section
            key={block.id}
            data-vb-id={block.id}
            role="button"
            tabIndex={0}
            onClick={() => notifySelect(block.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                notifySelect(block.id);
              }
            }}
            style={{
              position: 'relative',
              padding: `${paddingY} 1.25rem`,
              marginBottom: '1rem',
              borderRadius: '16px',
              cursor: 'pointer',
              opacity: block.enabled ? 1 : 0.45,
              background: isDarkBg ? BG_MAP.dark : BG_MAP[bgKey],
              color: isDarkBg ? '#f5f7f4' : 'inherit',
              textAlign,
              outline: isSelected
                ? '2.5px solid #2e7d32'
                : xray
                  ? '1.5px dashed #1976d2'
                  : '1px solid rgba(128,128,128,0.18)',
              transition: 'outline 140ms ease, opacity 140ms ease',
            }}
          >
            {/* Floating section toolbar */}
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
                {!block.enabled ? ' (مخفی)' : ''}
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

            {/* Section heading */}
            <div style={{ marginTop: '1.25rem', marginBottom: '1rem' }}>
              {block.eyebrow ? (
                <div style={{ fontSize: '0.78rem', fontWeight: 700, opacity: 0.72 }}>
                  {block.eyebrow}
                </div>
              ) : null}
              <h2 style={{ fontSize: '1.2rem', margin: '0.25rem 0 0.35rem' }}>
                {block.title || BLOCK_LABELS[block.kind]}
              </h2>
              {block.description ? (
                <p style={{ margin: 0, fontSize: '0.88rem', opacity: 0.78 }}>{block.description}</p>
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
                  <div
                    key={cat.key}
                    style={{
                      padding: '0.85rem 0.65rem',
                      borderRadius: 12,
                      border: '1px solid rgba(128,128,128,0.2)',
                      textAlign: 'center',
                      fontWeight: 600,
                      fontSize: '0.86rem',
                    }}
                  >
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
                  cardStyle={block.style?.cardStyle ?? 'classic'}
                  layout={block.style?.layout ?? 'grid'}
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
              <div
                style={{
                  padding: '1rem 1.25rem',
                  borderRadius: 12,
                  border: '1px dashed rgba(64,88,51,0.45)',
                  fontSize: '0.9rem',
                }}
              >
                معرفی شرایط و مزایای خرید چکی سایمان ({block.action || 'مشاهده شرایط'})
              </div>
            ) : (
              <div style={{ fontSize: '0.88rem', opacity: 0.78 }}>
                نوار برندهای موجود در کاتالوگ فروشگاه
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
