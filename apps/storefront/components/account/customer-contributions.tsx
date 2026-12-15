'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  ChevronLeft,
  MessageSquareText,
  Package,
  PencilLine,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useCustomerSession } from '../auth/auth-provider';
import { useI18n } from '../navigation/locale-provider';
import Link from '../navigation/localized-link';
import { Button, groupNavigation, Modal } from '../shared/ui';
import { ReviewStarInput, ReviewStars } from '../reviews/review-stars';
import { ReviewVoteCounts } from '../reviews/review-votes';
import { listContributions, withdrawReview } from '@/lib/reviews/reviews-client';
import { CartError } from '@/lib/checkout/cart-client';
import { publicImageVariant } from '@sayman/web-shared/lib/media/media-paths.ts';
import type {
  AccountProduct,
  ContributionSection,
  ContributionPage,
  PrivateReview,
} from '@sayman/web-shared/lib/reviews/reviews-contract.ts';
import '../catalog/product-reviews.css';
import './customer-contributions.css';

const tabs = [
  { key: 'pending', fa: 'در انتظار دیدگاه', en: 'To review' },
  { key: 'reviews', fa: 'دیدگاه‌های من', en: 'My reviews' },
  { key: 'questions', fa: 'پرسش‌های من', en: 'My questions' },
] as const;
const states = {
  Pending: ['در انتظار بررسی', 'Awaiting review'],
  Approved: ['منتشرشده', 'Published'],
  Rejected: ['ردشده', 'Rejected'],
  Hidden: ['پنهان‌شده', 'Hidden'],
} as const;
const dates = {
  fa: new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeZone: 'Asia/Tehran' }),
  en: new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Asia/Tehran' }),
};
function productPath(
  product: AccountProduct,
  tab: 'reviews' | 'questions',
  compose = false,
  rating = 0,
) {
  return (
    '/product/' +
    product.slug +
    '?tab=' +
    tab +
    (compose ? '&compose=1' : '') +
    (rating ? '&rating=' + rating : '') +
    '#product-tabs'
  );
}

export function CustomerContributions() {
  const auth = useCustomerSession();
  const { locale } = useI18n();
  const fa = locale === 'fa';
  return (
    <section className="container contribution-page">
      <header className="contribution-heading">
        <nav className="breadcrumbs" aria-label={fa ? 'مسیر صفحه' : 'Breadcrumb'}>
          <Link href="/account">{fa ? 'حساب کاربری' : 'My account'}</Link>
          <ChevronLeft size={14} aria-hidden="true" />
          <span>{fa ? 'دیدگاه‌ها و پرسش‌های من' : 'My reviews and questions'}</span>
        </nav>
        <div className="contribution-header-card">
          <span className="contribution-header-icon" aria-hidden="true">
            <MessageSquareText size={23} />
          </span>
          <div>
            <h1>{fa ? 'دیدگاه‌ها و پرسش‌های من' : 'My reviews and questions'}</h1>
            <p>
              {fa
                ? 'کالاهای در انتظار دیدگاه، نقدهای ثبت‌شده و پرسش‌های شما دربارهٔ محصولات.'
                : 'Delivered products awaiting your review, your submitted reviews and product questions.'}
            </p>
          </div>
          <Link href="/orders" className="button button-outline">
            <Package size={16} aria-hidden="true" />
            {fa ? 'سفارش‌های من' : 'My orders'}
          </Link>
        </div>
      </header>
      {auth.status === 'member' && auth.session ? (
        <Workspace key={auth.session.user.id + ':' + locale} />
      ) : auth.status === 'restoring' ? (
        <p role="status">{fa ? 'در حال بررسی حساب…' : 'Checking your account…'}</p>
      ) : (
        <div className="card-panel contribution-guest">
          <p>
            {fa
              ? 'برای مدیریت دیدگاه‌ها و پرسش‌هایتان وارد حساب کاربری شوید.'
              : 'Sign in to manage your reviews and product questions.'}
          </p>
          <Link className="button button-primary" href="/account?returnTo=%2Faccount%2Fcontributions">
            {fa ? 'ورود به حساب' : 'Sign in'}
          </Link>
        </div>
      )}
    </section>
  );
}

function Workspace() {
  const { locale } = useI18n();
  const [tab, setTab] = useState<ContributionSection>(() => {
    if (typeof window !== 'undefined') {
      try {
        const param = new URLSearchParams(window.location.search).get('tab');
        if (param === 'pending' || param === 'reviews' || param === 'questions') return param;
      } catch {
        // Ignore invalid query strings.
      }
    }
    return 'pending';
  });
  const id = useId();
  const selectTab = (next: ContributionSection) => {
    setTab(next);
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('tab', next);
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      } catch {
        // Ignore history restrictions.
      }
    }
  };
  return (
    <div className="contribution-workspace">
      <div
        className="product-tabs contribution-tabs"
        role="tablist"
        tabIndex={-1}
        aria-label={locale === 'fa' ? 'دیدگاه‌ها و پرسش‌ها' : 'Reviews and questions'}
        onKeyDown={groupNavigation}
      >
        {tabs.map(({ key, fa, en }) => (
          <button
            key={key}
            id={id + '-' + key}
            type="button"
            role="tab"
            aria-controls={id + '-panel'}
            aria-selected={key === tab}
            className={key === tab ? 'active' : ''}
            tabIndex={key === tab ? 0 : -1}
            onClick={() => selectTab(key)}
          >
            {locale === 'fa' ? fa : en}
          </button>
        ))}
      </div>
      <div
        className="contribution-panel"
        id={id + '-panel'}
        role="tabpanel"
        aria-labelledby={id + '-' + tab}
      >
        {tab === 'pending' ? (
          <PendingContributions />
        ) : tab === 'reviews' ? (
          <ReviewContributions />
        ) : (
          <QuestionContributions />
        )}
      </div>
    </div>
  );
}

function useContributionPage<T extends ContributionSection>(section: T) {
  const { store } = useCustomerSession();
  const { locale } = useI18n();
  const [cursors, setCursors] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<ContributionPage<T>>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const cursor = cursors.at(-1) ?? null;
  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError(false);
    void listContributions(store.fetch, section, locale, cursor, controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) setResult(page);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [store, section, locale, cursor, attempt]);
  return {
    result,
    busy,
    error,
    refresh: () => setAttempt((n) => n + 1),
    previous: cursors.length
      ? () => {
          setBusy(true);
          setCursors((old) => old.slice(0, -1));
        }
      : undefined,
    next: (next: string) => {
      setBusy(true);
      setCursors((old) => [...old, next]);
    },
  };
}

function PageState({
  busy,
  error,
  refresh,
}: {
  busy: boolean;
  error: boolean;
  refresh: () => void;
}) {
  const { locale } = useI18n();
  return busy ? (
    <div
      className="contribution-skeleton-grid"
      role="status"
      aria-label={locale === 'fa' ? 'در حال دریافت…' : 'Loading…'}
    >
      <div className="skeleton skeleton-card" />
      <div className="skeleton skeleton-card" />
    </div>
  ) : error ? (
    <div role="alert" className="contribution-error">
      <p>{locale === 'fa' ? 'اطلاعات دریافت نشد.' : 'Could not load this section.'}</p>
      <Button variant="outline" onClick={refresh}>
        <RefreshCw size={15} aria-hidden="true" />
        {locale === 'fa' ? 'تلاش دوباره' : 'Try again'}
      </Button>
    </div>
  ) : null;
}

function ProductHeader({
  product,
  fallback,
  tab,
  timestamp,
}: {
  product?: AccountProduct | null;
  fallback: string;
  tab: 'reviews' | 'questions';
  timestamp?: string;
}) {
  const { locale } = useI18n();
  const image = product?.image ?? '';
  const local =
    /^\/(?:products|media\/catalog)\/[A-Za-z0-9_./-]+$/.test(image) && !image.includes('..');
  return (
    <div className="contribution-product">
      {local ? (
        // eslint-disable-next-line @next/next/no-img-element -- Same-origin catalogue thumbnail.
        <img
          src={publicImageVariant(image, 'thumb')}
          alt=""
          width={46}
          height={46}
          loading="lazy"
        />
      ) : (
        <span className="contribution-product-placeholder">
          <Package size={19} aria-hidden="true" />
        </span>
      )}
      <div className="contribution-product-label">
        {product ? (
          <Link href={productPath(product, tab)}>
            <strong dir="auto">{product.name}</strong>
          </Link>
        ) : (
          <strong dir="auto">{fallback}</strong>
        )}
        {timestamp && <time dateTime={timestamp}>{dates[locale].format(new Date(timestamp))}</time>}
      </div>
    </div>
  );
}

function PendingContributions() {
  const page = useContributionPage('pending');
  const { locale } = useI18n();
  const fa = locale === 'fa';
  if (page.busy || page.error) return <PageState {...page} />;
  return (
    <>
      <p className="small-note">
        {fa
          ? 'کالاهای خریدهای اخیر که تحویل گرفته‌اید و هنوز درباره‌شان دیدگاه نداده‌اید.'
          : 'Recently delivered items you haven’t reviewed yet.'}
      </p>
      {!page.result?.items.length && (
        <div className="contribution-empty">
          <Package size={30} aria-hidden="true" />
          <p>{fa ? 'فعلاً کالایی در انتظار دیدگاه نیست.' : 'No items to review yet.'}</p>
          <Link href="/catalog" className="text-link">
            {fa ? 'مشاهدهٔ محصولات فروشگاه' : 'Browse store products'}
          </Link>
        </div>
      )}
      <div className="contribution-pending-grid">
        {page.result?.items.map((product) => (
          <PendingCard key={product.id} product={product} />
        ))}
      </div>
    </>
  );
}

function PendingCard({ product }: { product: AccountProduct }) {
  const { locale } = useI18n();
  const [rating, setRating] = useState(0);
  return (
    <article className="contribution-card">
      <ProductHeader product={product} fallback={product.name} tab="reviews" />
      <ReviewStarInput
        initial={0}
        locale={locale}
        name={'rating-' + product.id}
        onChange={setRating}
      />
      <Link className="button button-outline" href={productPath(product, 'reviews', true, rating)}>
        {locale === 'fa' ? 'ثبت دیدگاه' : 'Write a review'}
      </Link>
    </article>
  );
}

function ContributionText({ body }: { body: string }) {
  const { locale } = useI18n();
  const letters = Array.from(body);
  const end = letters.slice(0, 220).join('');
  const boundary = end.lastIndexOf(' ');
  if (letters.length <= 220 && body.split('\n').length <= 3)
    return (
      <p className="contribution-copy" dir="auto">
        {body}
      </p>
    );
  return (
    <details className="contribution-detail">
      <summary>
        <span className="contribution-excerpt" dir="auto">
          {boundary > 180 ? end.slice(0, boundary) : end}…
        </span>
        <span className="contribution-expand">{locale === 'fa' ? 'متن کامل' : 'Full text'}</span>
      </summary>
      <p className="contribution-copy" dir="auto">
        {body}
      </p>
    </details>
  );
}

function Pagination({ previous, next }: { previous?: () => void; next?: () => void }) {
  const { locale } = useI18n();
  if (!previous && !next) return null;
  return (
    <nav className="contribution-actions" aria-label={locale === 'fa' ? 'صفحه‌ها' : 'Pages'}>
      {previous && (
        <Button variant="outline" onClick={previous}>
          {locale === 'fa' ? 'قبلی' : 'Previous'}
        </Button>
      )}
      {next && (
        <Button variant="outline" onClick={next}>
          {locale === 'fa' ? 'بعدی' : 'Next'}
        </Button>
      )}
    </nav>
  );
}

function ReviewContributions() {
  const page = useContributionPage('reviews');
  const { locale } = useI18n();
  const fa = locale === 'fa';
  const [removed, setRemoved] = useState<string[]>([]);
  const [stateFilter, setStateFilter] = useState<'all' | 'Approved' | 'Pending' | 'Rejected'>('all');
  if (page.busy || page.error) return <PageState {...page} />;
  const allItems =
    page.result?.items.filter((item) => !removed.includes(item.review.content.revisionId)) ?? [];
  const items =
    stateFilter === 'all'
      ? allItems
      : allItems.filter((item) => item.review.state === stateFilter);
  const next = page.result?.nextCursor;
  return (
    <>
      {removed.length > 0 && <p role="status">{fa ? 'دیدگاه حذف شد.' : 'Review removed.'}</p>}
      {allItems.length > 0 && (
        <div className="contribution-filter-bar">
          <div className="contribution-filter-chips" role="group" aria-label={fa ? 'فیلتر وضعیت دیدگاه‌ها' : 'Filter reviews'}>
            {(
              [
                ['all', fa ? 'همه' : 'All'],
                ['Approved', fa ? 'منتشرشده' : 'Published'],
                ['Pending', fa ? 'در انتظار بررسی' : 'Pending'],
                ['Rejected', fa ? 'ردشده' : 'Rejected'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="contribution-chip"
                aria-pressed={stateFilter === key}
                onClick={() => setStateFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="contribution-refresh-btn" onClick={page.refresh}>
            <RefreshCw size={14} aria-hidden="true" />
            {fa ? 'تازه‌سازی' : 'Refresh'}
          </button>
        </div>
      )}
      {!allItems.length ? (
        <div className="contribution-empty">
          <MessageSquareText size={30} aria-hidden="true" />
          <p>{fa ? 'هنوز دیدگاهی ثبت نکرده‌اید.' : 'You have not posted any reviews yet.'}</p>
          <Link href="/catalog" className="text-link">
            {fa ? 'مشاهدهٔ محصولات' : 'Browse products'}
          </Link>
        </div>
      ) : !items.length ? (
        <div className="contribution-empty">
          <p>{fa ? 'دیدگاهی با این وضعیت در این صفحه نیست.' : 'No reviews match this filter.'}</p>
          <button type="button" className="text-link" onClick={() => setStateFilter('all')}>
            {fa ? 'نمایش همه' : 'Show all'}
          </button>
        </div>
      ) : null}
      <div className="contribution-list">
        {items.map(({ review, likes, dislikes, product }) => (
          <article className="contribution-card" key={review.id}>
            <header className="contribution-card-header">
              <ProductHeader
                product={product}
                fallback={fa ? 'کالا در دسترس نیست' : 'Product unavailable'}
                tab="reviews"
                timestamp={review.content.at}
              />
              <span className="contribution-status" data-state={review.state}>
                {states[review.state][fa ? 0 : 1]}
              </span>
            </header>
            <div className="contribution-card-body">
              <ReviewStars rating={review.content.rating} locale={locale} />
              {!['دیدگاه دربارهٔ کالا', 'Product review'].includes(review.content.title) && (
                <h3 dir="auto">{review.content.title}</h3>
              )}
              <ContributionText body={review.content.body} />
            </div>
            {review.reply && (
              <blockquote>
                <strong>{fa ? 'پاسخ سایمان' : 'Sayman reply'}</strong>
                <ContributionText body={review.reply} />
              </blockquote>
            )}
            <footer className="contribution-actions">
              <ReviewVoteCounts likes={likes} dislikes={dislikes} />
              <div className="contribution-actions">
                {product && (
                  <Link
                    className="button button-ghost"
                    href={productPath(product, 'reviews', true)}
                  >
                    <PencilLine size={16} />
                    {fa ? 'ویرایش دیدگاه' : 'Edit review'}
                  </Link>
                )}
                <WithdrawButton
                  review={review}
                  onDone={() => setRemoved((rows) => [...rows, review.content.revisionId])}
                />
              </div>
            </footer>
          </article>
        ))}
      </div>
      <Pagination previous={page.previous} next={next ? () => page.next(next) : undefined} />
    </>
  );
}

function WithdrawButton({ review, onDone }: { review: PrivateReview; onDone: () => void }) {
  const { locale } = useI18n();
  const { store } = useCustomerSession();
  const fa = locale === 'fa';
  const trigger = useRef<HTMLButtonElement>(null);
  const controller = useRef<AbortController | null>(null);
  const command = useRef<string | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => controller.current?.abort(), []);
  async function confirm() {
    if (busy) return;
    command.current ??= crypto.randomUUID().replaceAll('-', '');
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setError('');
    try {
      await withdrawReview(store.fetch, review.id, command.current, review.version, abort.signal);
      if (!abort.signal.aborted) {
        setOpen(false);
        onDone();
      }
    } catch (failure) {
      if (abort.signal.aborted) return;
      const known = failure instanceof CartError && failure.status < 500 && failure.status !== 429;
      if (known) command.current = undefined;
      setError(
        known
          ? fa
            ? 'دیدگاه تغییر کرده است. صفحه را تازه کنید.'
            : 'The review changed. Reload this page.'
          : fa
            ? 'نتیجه مشخص نیست. دوباره همان درخواست را پیگیری کنید.'
            : 'The result is unknown. Retry the same request.',
      );
    } finally {
      if (!abort.signal.aborted) setBusy(false);
    }
  }
  return (
    <>
      <Button ref={trigger} variant="ghost" onClick={() => setOpen(true)}>
        <Trash2 size={16} />
        {fa ? 'حذف دیدگاه' : 'Remove review'}
      </Button>
      <Modal
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
        title={fa ? 'حذف دیدگاه' : 'Remove review'}
        restoreFocusRef={trigger}
      >
        <p>
          {fa
            ? 'این دیدگاه از صفحهٔ کالا و فهرست دیدگاه‌های شما برداشته می‌شود.'
            : 'This removes the review from the product page and your review list.'}
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="contribution-actions">
          <Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>
            {fa ? 'انصراف' : 'Cancel'}
          </Button>
          <Button disabled={busy} onClick={() => void confirm()}>
            {fa ? 'تأیید حذف' : 'Remove review'}
          </Button>
        </div>
      </Modal>
    </>
  );
}

function QuestionReply({
  reply,
}: {
  reply: { byStore: boolean; displayName?: string | null; body: string };
}) {
  const { locale } = useI18n();
  const fa = locale === 'fa';
  return (
    <blockquote>
      <strong dir="auto">
        {reply.byStore
          ? fa
            ? 'پاسخ سایمان'
            : 'Sayman reply'
          : reply.displayName || (fa ? 'کاربر سایمان' : 'Sayman customer')}
      </strong>
      <ContributionText body={reply.body} />
    </blockquote>
  );
}

function QuestionContributions() {
  const page = useContributionPage('questions');
  const { locale, digits } = useI18n();
  const fa = locale === 'fa';
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'pending'>('all');
  if (page.busy || page.error) return <PageState {...page} />;
  const allItems = page.result?.items ?? [];
  const items = allItems.filter((item) =>
    statusFilter === 'all' ? true : statusFilter === 'published' ? item.published : !item.published,
  );
  const next = page.result?.nextCursor;
  return (
    <>
      {allItems.length > 0 && (
        <div className="contribution-filter-bar">
          <div className="contribution-filter-chips" role="group" aria-label={fa ? 'فیلتر پرسش‌ها' : 'Filter questions'}>
            {(
              [
                ['all', fa ? 'همه' : 'All'],
                ['published', fa ? 'منتشرشده' : 'Published'],
                ['pending', fa ? 'در حال بررسی' : 'Pending'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="contribution-chip"
                aria-pressed={statusFilter === key}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="contribution-refresh-btn" onClick={page.refresh}>
            <RefreshCw size={14} aria-hidden="true" />
            {fa ? 'تازه‌سازی' : 'Refresh'}
          </button>
        </div>
      )}
      {!allItems.length ? (
        <div className="contribution-empty">
          <MessageSquareText size={30} aria-hidden="true" />
          <p>
            {fa ? 'در این صفحه پرسشی دربارهٔ کالا ندارید.' : 'No product questions on this page.'}
          </p>
          <Link href="/catalog" className="text-link">
            {fa ? 'مشاهدهٔ محصولات' : 'Browse products'}
          </Link>
        </div>
      ) : !items.length ? (
        <div className="contribution-empty">
          <p>{fa ? 'پرسشی با این وضعیت در این صفحه نیست.' : 'No questions match this filter.'}</p>
          <button type="button" className="text-link" onClick={() => setStatusFilter('all')}>
            {fa ? 'نمایش همه' : 'Show all'}
          </button>
        </div>
      ) : null}
      <div className="contribution-list">
        {items.map((item) => (
          <article className="contribution-card" key={item.id}>
            <header className="contribution-card-header">
              <ProductHeader
                product={item.product}
                fallback={item.name}
                tab="questions"
                timestamp={item.createdAt}
              />
              <span
                className="contribution-status"
                data-state={item.published ? 'Approved' : 'Pending'}
              >
                {item.published
                  ? fa
                    ? 'منتشرشده'
                    : 'Published'
                  : item.state === 'Closed'
                    ? fa
                      ? 'بسته‌شده'
                      : 'Closed'
                    : fa
                      ? 'در حال بررسی'
                      : 'Awaiting review'}
              </span>
            </header>
            <div className="contribution-card-body">
              <ContributionText body={item.question} />
              {item.replies[0] && <QuestionReply reply={item.replies[0]} />}
              {item.replies.length > 1 && (
                <details className="contribution-other-replies">
                  <summary>
                    {fa
                      ? `${digits(item.replies.length - 1)} پاسخ دیگر`
                      : `${item.replies.length - 1} more replies`}
                  </summary>
                  {item.replies.slice(1).map((reply) => (
                    <QuestionReply key={reply.id} reply={reply} />
                  ))}
                </details>
              )}
            </div>
            {item.privateReply && (
              <blockquote>
                <strong>{fa ? 'پاسخ خصوصی فروشگاه' : 'Private store reply'}</strong>
                <ContributionText body={item.privateReply} />
              </blockquote>
            )}
            {!item.replies.length && !item.privateReply && (
              <p className="small-note">{fa ? 'هنوز پاسخی ثبت نشده است.' : 'No replies yet.'}</p>
            )}
            <footer className="contribution-actions">
              {item.product && (
                <Link
                  className="button button-outline"
                  href={productPath(item.product, 'questions')}
                >
                  {item.replyCount > item.replies.length
                    ? fa
                      ? `همهٔ ${digits(item.replyCount)} پاسخ در صفحهٔ کالا`
                      : `All ${item.replyCount} replies on the product page`
                    : fa
                      ? 'دیدن صفحهٔ کالا'
                      : 'View product'}
                </Link>
              )}
              <Link className="text-link" href={'/support/tickets/' + item.id}>
                {fa ? 'پیگیری پرسش' : 'Track question'}
              </Link>
            </footer>
          </article>
        ))}
      </div>
      <Pagination previous={page.previous} next={next ? () => page.next(next) : undefined} />
    </>
  );
}
