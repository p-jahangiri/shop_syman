'use client';
import { useEffect, useMemo, useState } from 'react';
import { useI18n, useStorefront } from '../navigation/locale-provider';
import Link from '../navigation/localized-link';
import { ArrowLeft, Check, ChevronLeft, Heart, Search, X } from 'lucide-react';
import { useShop } from '../providers/shop-provider';
import { ProductGrid } from './product-card';
import { Button, Modal } from '../shared/ui';
import type { Product } from '@sayman/web-shared/lib/shared/types.ts';
import './collections.css';

type WishlistSort = 'saved' | 'price-asc' | 'price-desc';

function productInStock(product: Product) {
  return product.variants.some((variant) => variant.stock > 0);
}

function productMinPriceRial(product: Product): bigint {
  const available = product.variants.filter((variant) => variant.stock > 0);
  const pool = available.length > 0 ? available : product.variants;
  if (pool.length === 0) return BigInt(0);
  return pool.reduce(
    (min, variant) => {
      const price = BigInt(variant.priceRial);
      return price < min ? price : min;
    },
    BigInt(pool[0].priceRial),
  );
}

export function Wishlist() {
  const { t, digits, locale } = useI18n(),
    { products } = useStorefront(),
    { wishlist, preferencesReady: ready, wishlistStatus: status, toggleWish } = useShop();
  const text = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  const items = useMemo(() => products.filter((p) => wishlist.includes(p.id)), [products, wishlist]),
    missing = useMemo(
      () => wishlist.filter((id) => !products.some((p) => p.id === id)),
      [products, wishlist],
    );
  const inStockCount = useMemo(() => items.filter(productInStock).length, [items]);
  const [selected, setSelected] = useState<string[]>([]),
    [open, setOpen] = useState(false),
    [query, setQuery] = useState(''),
    [inStockOnly, setInStockOnly] = useState(false),
    [sort, setSort] = useState<WishlistSort>('saved');
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (inStockOnly && !productInStock(item)) return false;
      if (!q) return true;
      return `${item.name} ${item.englishName} ${item.brand}`.toLowerCase().includes(q);
    });
    if (sort === 'saved') return list;
    return [...list].sort((a, b) => {
      const diff = productMinPriceRial(a) - productMinPriceRial(b);
      if (diff === BigInt(0)) return 0;
      const cmp = diff < BigInt(0) ? -1 : 1;
      return sort === 'price-asc' ? cmp : -cmp;
    });
  }, [items, query, inStockOnly, sort]);
  const availableGuestIds = useMemo(
    () => (status?.guestWishlist ?? []).filter((id) => products.some((p) => p.id === id)),
    [status?.guestWishlist, products],
  );
  useEffect(() => {
    if (!status?.account) {
      setOpen(false);
      setSelected([]);
    }
  }, [status?.account]);
  function review() {
    setSelected(availableGuestIds);
    setOpen(true);
  }
  async function apply() {
    if (await status?.importGuest(selected)) {
      setOpen(false);
      setSelected([]);
    }
  }
  return (
    <div className="container collection-page">
      <div className="page-top">
        <nav className="breadcrumbs" aria-label={text('مسیر صفحه', 'Breadcrumb')}>
          {status?.account ? (
            <Link href="/account">{text('حساب کاربری', 'My account')}</Link>
          ) : (
            <Link href="/">{t('سایمان')}</Link>
          )}
          <ChevronLeft />
          <span>{t('علاقه‌مندی‌ها')}</span>
        </nav>
        <div className="page-title-row">
          <div>
            <span className="eyebrow">{t('برای وقتی که دوباره برمی‌گردی')}</span>
            <h1>{t('انتخاب‌های دوست‌داشتنی تو')}</h1>
            <p>
              {status?.account
                ? text('این فهرست در حساب شما ذخیره می‌شود.', 'This list is saved to your account.')
                : text(
                    'انتخاب‌های مهمان در همین مرورگر نگه داشته می‌شوند.',
                    'Guest selections are kept in this browser.',
                  )}
            </p>
          </div>
          <div className="wishlist-summary-badges">
            <span className="wishlist-pill">
              {digits(wishlist.length)}{' '}
              {text('محصول', wishlist.length === 1 ? 'product' : 'products')}
            </span>
            {ready && items.length > 0 && (
              <span className="wishlist-pill" data-tone="success">
                <Check size={13} aria-hidden="true" />
                {digits(inStockCount)} {text('موجود', 'in stock')}
              </span>
            )}
          </div>
        </div>
      </div>
      {status?.failed && (
        <div className="shop-load-error" role="alert">
          <span>
            {text(
              'علاقه‌مندی‌ها کامل دریافت نشد؛ اطلاعات ذخیره‌شده محفوظ‌اند.',
              'Favourites could not be fully loaded. Saved selections are preserved.',
            )}
          </span>
          <button type="button" onClick={status.retry} disabled={status.busy}>
            {t('تلاش دوباره')}
          </button>
        </div>
      )}
      {status?.issue && (
        <p role="status" className="notice">
          {text(
            'ذخیرهٔ قبلی قطعی نشد؛ فهرست جاری را بررسی و در صورت نیاز دوباره انتخاب کنید.',
            'The earlier save was not confirmed. Review the current list and select again if needed.',
          )}
        </p>
      )}
      {!!status?.guestWishlist.length && (
        <div className="card-panel wishlist-guest-banner">
          <p>
            {text(
              'انتخاب‌های قبل از ورود خودکار به حساب اضافه نشده‌اند.',
              'Your guest selections have not been added to the account automatically.',
            )}
          </p>
          <Button type="button" onClick={review} disabled={!ready || status.busy}>
            {text('بررسی و انتقال انتخاب‌های مهمان', 'Review and import guest selections')} (
            {digits(status.guestWishlist.length)})
          </Button>
        </div>
      )}
      {!ready ? (
        <div
          className="wishlist-skeleton-grid"
          role="status"
          aria-label={text('در حال دریافت علاقه‌مندی‌ها', 'Loading favourites')}
        >
          <div className="skeleton skeleton-card" />
          <div className="skeleton skeleton-card" />
          <div className="skeleton skeleton-card" />
        </div>
      ) : items.length || missing.length ? (
        <>
          {items.length > 0 && (
            <div className="wishlist-toolbar" role="region" aria-label={text('فیلتر علاقه‌مندی‌ها', 'Filter favourites')}>
              <div className="wishlist-search">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={text('جستجو در علاقه‌مندی‌ها…', 'Search favourites…')}
                  aria-label={text('جستجو در علاقه‌مندی‌ها', 'Search favourites')}
                />
                {query && (
                  <button
                    type="button"
                    className="wishlist-search-clear"
                    aria-label={text('پاک کردن جستجو', 'Clear search')}
                    onClick={() => setQuery('')}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <div className="wishlist-controls">
                <button
                  type="button"
                  className="wishlist-chip"
                  aria-pressed={inStockOnly}
                  onClick={() => setInStockOnly((v) => !v)}
                >
                  {text('فقط موجودها', 'In stock only')}
                </button>
                {(
                  [
                    ['saved', text('پیش‌فرض', 'Default')],
                    ['price-asc', text('ارزان‌ترین', 'Lowest price')],
                    ['price-desc', text('گران‌ترین', 'Highest price')],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className="wishlist-chip"
                    aria-pressed={sort === key}
                    onClick={() => setSort(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {filteredItems.length > 0 ? (
            <ProductGrid items={filteredItems} />
          ) : items.length > 0 ? (
            <div className="empty-state card-panel">
              <Search size={40} />
              <h2>{text('محصولی با این فیلتر پیدا نشد', 'No matching favourites')}</h2>
              <p>
                {text(
                  'فیلتر موجودی یا عبارت جستجو را تغییر دهید.',
                  'Try adjusting your search or stock filter.',
                )}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setQuery('');
                  setInStockOnly(false);
                  setSort('saved');
                }}
              >
                {text('نمایش همهٔ علاقه‌مندی‌ها', 'Show all favourites')}
              </Button>
            </div>
          ) : null}
          {!!missing.length && (
            <section className="card-panel wishlist-missing-card">
              <h2>{text('محصولاتی که فعلاً در دسترس نیستند', 'Currently unavailable products')}</h2>
              <p>
                {text(
                  'این کالاها از فهرست شما حذف نشده‌اند؛ در صورت تمایل می‌توانید آن‌ها را پاک کنید.',
                  'These products remain in your list; you can remove them if you prefer.',
                )}
              </p>
              <ul className="wishlist-missing-list">
                {missing.map((id) => (
                  <li key={id}>
                    <span>
                      {text('کالای ناموجود یا حذف‌شده', 'Unavailable product')}:{' '}
                      <bdi dir="ltr">{id}</bdi>
                    </span>
                    <button
                      type="button"
                      className="wishlist-missing-remove"
                      disabled={status?.busy}
                      onClick={() => toggleWish(id)}
                      aria-label={
                        text('حذف کالای ناموجود ', 'Remove unavailable product ') + id
                      }
                    >
                      <X size={15} />
                      {t('حذف')}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <div className="empty-state card-panel">
          <Heart size={48} />
          <h2>{t('هنوز انتخابی اینجا ذخیره نشده')}</h2>
          <p>
            {text(
              'روی قلب کنار هر محصول بزن تا بعداً راحت‌تر پیدایش کنی.',
              'Tap the heart beside a product to find it here later.',
            )}
          </p>
          <Button asChild>
            <Link href="/catalog">
              {t('کشف محصولات')}
              <ArrowLeft size={17} />
            </Link>
          </Button>
        </div>
      )}
      <Modal
        open={open && !!status?.account}
        onOpenChange={(value) => {
          if (status?.busy) return;
          setOpen(value);
          if (!value) setSelected([]);
        }}
        title={text('انتخاب برای انتقال به حساب', 'Select products to import')}
      >
        <p>
          {text(
            'فقط کالاهای انتخاب‌شده اضافه می‌شوند؛ بقیه در فهرست مهمان می‌مانند.',
            'Only selected products will be added; the others stay in the guest list.',
          )}
        </p>
        {availableGuestIds.length > 1 && (
          <Button
            type="button"
            variant="ghost"
            disabled={status?.busy}
            onClick={() =>
              setSelected((cur) =>
                cur.length === availableGuestIds.length ? [] : availableGuestIds,
              )
            }
          >
            {selected.length === availableGuestIds.length
              ? text('لغو انتخاب همه', 'Deselect all')
              : text('انتخاب همهٔ کالاهای موجود', 'Select all available')}
          </Button>
        )}
        <ul className="wishlist-import-list">
          {status?.guestWishlist.map((id) => {
            const product = products.find((p) => p.id === id);
            return (
              <li key={id}>
                <label>
                  <input
                    type="checkbox"
                    disabled={!product || status.busy}
                    checked={selected.includes(id)}
                    onChange={(e) =>
                      setSelected((old) =>
                        e.target.checked ? [...old, id] : old.filter((x) => x !== id),
                      )
                    }
                  />
                  <span>
                    {product?.name ??
                      text('کالای ناموجود یا حذف‌شده: ', 'Unavailable product: ') + id}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <div className="wishlist-import-actions">
          <Button
            type="button"
            disabled={
              !selected.length || status?.busy || new Set([...wishlist, ...selected]).size > 200
            }
            onClick={() => void apply()}
          >
            {text('افزودن انتخاب‌ها به حساب', 'Add selections to account')} (
            {digits(selected.length)})
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={status?.busy}
            onClick={() => {
              setOpen(false);
              setSelected([]);
            }}
          >
            {t('انصراف')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
export { Compare } from './comparison';
