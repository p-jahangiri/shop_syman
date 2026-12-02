'use client';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Headphones,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import type { HomeBlock, Product } from '@sayman/web-shared/lib/shared/types.ts';
import Link from '@/components/navigation/localized-link';
import { ProductGrid } from '@/components/catalog/product-card';
import './home-rich-blocks.css';

const TRUST_ICONS = {
  shield: ShieldCheck,
  truck: Truck,
  credit: CreditCard,
  headset: Headphones,
  sparkles: Sparkles,
  award: Award,
} as const;

function visibilityClass(block: HomeBlock): string {
  const classes: string[] = [];
  if (block.visibility?.desktop === false) classes.push('vb-hide-desktop');
  if (block.visibility?.mobile === false) classes.push('vb-hide-mobile');
  if (block.style?.paddingY) classes.push(`vb-pad-${block.style.paddingY}`);
  if (block.style?.background && block.style.background !== 'default') {
    classes.push(`vb-bg-${block.style.background}`);
  }
  if (block.style?.textAlign === 'center') classes.push('vb-align-center');
  return classes.join(' ');
}

function FlashCountdown({ endsAt, fa }: { endsAt?: string; fa: boolean }) {
  const [remaining, setRemaining] = useState<number>(() =>
    endsAt ? Math.max(0, Date.parse(endsAt) - Date.now()) : 0,
  );

  useEffect(() => {
    if (!endsAt) return;
    const tick = () => setRemaining(Math.max(0, Date.parse(endsAt) - Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [endsAt]);

  if (!endsAt || remaining <= 0) return null;

  const totalSec = Math.floor(remaining / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const fmt = (n: number) =>
    n.toLocaleString(fa ? 'fa-IR' : 'en-US', { minimumIntegerDigits: 2, useGrouping: false });

  return (
    <div className="rich-flash-timer" aria-label={fa ? 'زمان باقی‌مانده' : 'Time remaining'}>
      <Clock size={16} aria-hidden="true" />
      {days > 0 ? (
        <span>
          {fmt(days)} {fa ? 'روز' : 'd'}
        </span>
      ) : null}
      <span>{fmt(hours)}</span>:<span>{fmt(minutes)}</span>:<span>{fmt(seconds)}</span>
    </div>
  );
}

function HeroSliderBlock({ block, fa }: { block: HomeBlock; fa: boolean }) {
  const slides = block.slides?.length
    ? block.slides
    : [
        {
          eyebrow: block.eyebrow || (fa ? 'ویژه سایمان' : 'Featured'),
          title: block.title || (fa ? 'اسلایدر تمام‌عرض فروشگاه' : 'Full-width Store Slider'),
          description: block.description || '',
          action: block.action || (fa ? 'مشاهده محصولات' : 'Explore'),
          href: block.href || '/catalog',
          image: block.image,
        },
      ];
  const [index, setIndex] = useState(0);
  const safeIndex = index % slides.length;
  const current = slides[safeIndex];

  useEffect(() => {
    if (slides.length <= 1) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  return (
    <section className={`rich-block rich-hero-slider ${visibilityClass(block)}`}>
      <div className="rich-hero-slide">
        <div className="rich-hero-copy">
          {current.eyebrow ? <span className="rich-eyebrow">{current.eyebrow}</span> : null}
          <h2>{current.title}</h2>
          {current.description ? <p>{current.description}</p> : null}
          {current.action ? (
            <Link href={current.href || '/catalog'} className="rich-cta-btn">
              <span>{current.action}</span>
              <ArrowLeft size={16} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
        {current.image ? (
          <div className="rich-hero-media">
            {/* eslint-disable-next-line @next/next/no-img-element -- Supports dynamic CMS slide images */}
            <img src={current.image} alt={current.title} />
          </div>
        ) : null}
      </div>
      {slides.length > 1 ? (
        <div className="rich-slider-controls">
          <button
            type="button"
            aria-label={fa ? 'اسلاید قبلی' : 'Previous slide'}
            onClick={() => setIndex((i) => (i - 1 + slides.length) % slides.length)}
          >
            <ChevronRight size={16} />
          </button>
          <div className="rich-slider-dots">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`${i + 1}`}
                aria-current={i === safeIndex}
                className={i === safeIndex ? 'is-active' : ''}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label={fa ? 'اسلاید بعدی' : 'Next slide'}
            onClick={() => setIndex((i) => (i + 1) % slides.length)}
          >
            <ChevronLeft size={16} />
          </button>
        </div>
      ) : null}
    </section>
  );
}

export function RichHomeBlock({
  block,
  products,
  locale,
  preview = false,
}: {
  block: HomeBlock;
  products: Product[];
  locale: 'fa' | 'en';
  preview?: boolean;
}) {
  const fa = locale === 'fa';
  const cls = visibilityClass(block);

  if (block.kind === 'hero_slider') {
    return <HeroSliderBlock block={block} fa={fa} />;
  }

  if (block.kind === 'flash_sale') {
    return (
      <section className={`rich-block rich-flash-sale ${cls}`}>
        <div className="rich-flash-head">
          <div>
            {block.eyebrow ? <span className="rich-eyebrow">{block.eyebrow}</span> : null}
            <h2>{block.title || (fa ? 'فروش ویژه و تخفیف‌های محدود' : 'Flash Sale')}</h2>
            {block.description ? <p>{block.description}</p> : null}
          </div>
          <FlashCountdown endsAt={block.endsAt} fa={fa} />
        </div>
        {products.length > 0 ? (
          <div style={preview ? { pointerEvents: 'none' } : undefined}>
            <ProductGrid
              items={products}
              cardStyle={block.style?.cardStyle ?? 'deal_spotlight'}
              layout={block.style?.layout ?? 'carousel'}
            />
          </div>
        ) : (
          <p className="rich-empty">
            {fa
              ? 'کالاهای فروش ویژه پس از انتخاب در اینجا نمایش داده می‌شوند.'
              : 'Selected flash sale items appear here.'}
          </p>
        )}
      </section>
    );
  }

  if (block.kind === 'bento_banners') {
    const items = block.items?.length
      ? block.items
      : [
          {
            eyebrow: fa ? 'پیشنهاد اول' : 'Highlight 1',
            title: fa ? 'کاشی اصلی بنتو' : 'Primary Bento Tile',
            action: fa ? 'مشاهده' : 'Explore',
            href: '/catalog',
            image: '/products/phone-titanium.svg',
          },
          {
            eyebrow: fa ? 'پیشنهاد دوم' : 'Highlight 2',
            title: fa ? 'کاشی دوم بنتو' : 'Secondary Bento Tile',
            action: fa ? 'مشاهده' : 'Explore',
            href: '/catalog',
            image: '/products/laptop.svg',
          },
        ];
    return (
      <section className={`rich-block rich-bento-section ${cls}`}>
        {block.title ? <h2 className="rich-section-title">{block.title}</h2> : null}
        <div className="rich-bento-grid">
          {items.map((item, idx) => (
            <Link
              key={`${item.href}:${idx}`}
              href={item.href || '/catalog'}
              className={`rich-bento-tile ${idx === 0 ? 'is-lead' : ''}`}
            >
              <div className="rich-bento-copy">
                {item.eyebrow ? <span className="rich-eyebrow">{item.eyebrow}</span> : null}
                <h3>{item.title}</h3>
                {item.action ? <span className="rich-bento-link">{item.action} ←</span> : null}
              </div>
              {item.image ? (
                /* eslint-disable-next-line @next/next/no-img-element -- Dynamic CMS bento image */
                <img src={item.image} alt={item.title} />
              ) : null}
            </Link>
          ))}
        </div>
      </section>
    );
  }

  if (block.kind === 'trust_badges') {
    const badges = block.badges?.length
      ? block.badges
      : [
          {
            icon: 'shield' as const,
            title: fa ? 'ضمانت اصالت کالا' : 'Authenticity Guaranteed',
            description: fa ? 'تمام کالاها با گارانتی معتبر' : 'Verified warranty',
          },
          {
            icon: 'truck' as const,
            title: fa ? 'ارسال سریع و ایمن' : 'Fast Safe Delivery',
            description: fa ? 'بسته‌بندی ایمن به سراسر ایران' : 'Nationwide shipping',
          },
          {
            icon: 'credit' as const,
            title: fa ? 'خرید چکی و نقدی' : 'Flexible Payment',
            description: fa ? 'شرایط شفاف خرید چکی' : 'Transparent terms',
          },
          {
            icon: 'headset' as const,
            title: fa ? 'پشتیبانی تخصصی' : 'Expert Support',
            description: fa ? 'مشاوره قبل و بعد از خرید' : 'Before & after purchase',
          },
        ];
    return (
      <section className={`rich-block rich-trust-section ${cls}`}>
        {block.title ? <h2 className="rich-section-title">{block.title}</h2> : null}
        <div className="rich-trust-grid">
          {badges.map((badge, idx) => {
            const IconCmp = TRUST_ICONS[badge.icon] ?? ShieldCheck;
            return (
              <div key={idx} className="rich-trust-card">
                <span className="rich-trust-icon" aria-hidden="true">
                  <IconCmp size={22} />
                </span>
                <div>
                  <strong>{badge.title}</strong>
                  {badge.description ? <p>{badge.description}</p> : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (block.kind === 'split_feature') {
    return (
      <section
        className={`rich-block rich-split-feature ${block.imageSide === 'start' ? 'is-reversed' : ''} ${cls}`}
      >
        <div className="rich-split-copy">
          {block.eyebrow ? <span className="rich-eyebrow">{block.eyebrow}</span> : null}
          <h2>{block.title || (fa ? 'معرفی ویژه محصول یا سرویس' : 'Featured Highlight')}</h2>
          {block.description ? <p>{block.description}</p> : null}
          {block.action ? (
            <Link href={block.href || '/catalog'} className="rich-cta-btn">
              <span>{block.action}</span>
              <ArrowLeft size={16} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
        {block.image ? (
          <div className="rich-split-media">
            {/* eslint-disable-next-line @next/next/no-img-element -- Dynamic CMS split feature image */}
            <img src={block.image} alt={block.title || ''} />
          </div>
        ) : null}
      </section>
    );
  }

  if (block.kind === 'faq_block') {
    const faqs = block.faqs?.length
      ? block.faqs
      : [
          {
            question: fa ? 'شرایط گارانتی و اصالت کالا چگونه است؟' : 'How does warranty work?',
            answer: fa
              ? 'تمام دستگاه‌ها با ضمانت اصالت و گارانتی شرکتی معتبر عرضه می‌شوند.'
              : 'All devices come with verified authenticity and official warranty.',
          },
        ];
    return (
      <section className={`rich-block rich-faq-section ${cls}`}>
        {block.eyebrow ? <span className="rich-eyebrow">{block.eyebrow}</span> : null}
        <h2>{block.title || (fa ? 'پرسش‌های متداول' : 'Frequently Asked Questions')}</h2>
        <div className="rich-faq-list">
          {faqs.map((item, idx) => (
            <details key={idx} className="rich-faq-item">
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </section>
    );
  }

  if (block.kind === 'rich_promo') {
    return (
      <section className={`rich-block rich-promo-banner ${cls}`}>
        {block.eyebrow ? <span className="rich-eyebrow">{block.eyebrow}</span> : null}
        <h2>{block.title || (fa ? 'پیشنهاد ویژه فروشگاه' : 'Special Campaign')}</h2>
        {block.description ? <p>{block.description}</p> : null}
        {block.action ? (
          <Link href={block.href || '/catalog'} className="rich-cta-btn">
            <span>{block.action}</span>
            <ArrowLeft size={16} aria-hidden="true" />
          </Link>
        ) : null}
      </section>
    );
  }

  return null;
}
