'use client';
import { useEffect, useState } from 'react';
import { useI18n } from '@/components/navigation/locale-provider';
import { readFacetValues } from '@/lib/catalog/catalog-client';
import type { CatalogCondition, CatalogFilters, FacetPage } from '@/lib/catalog/catalog-contract';
import { catalogFilterNeedsSearch } from '@/lib/catalog/catalog-filter-state';
import { CatalogFilterSection } from './filter-section';
import { Search } from 'lucide-react';
const colorPalette: Record<string, string> = {
  black: '#000000',
  مشکی: '#000000',
  سیاه: '#000000',
  white: '#ffffff',
  سفید: '#ffffff',
  gray: '#808080',
  خاکستری: '#808080',
  طوسی: '#808080',
  silver: '#c0c0c0',
  نقره‌ای: '#c0c0c0',
  gold: '#ffd700',
  طلایی: '#ffd700',
  blue: '#2563eb',
  آبی: '#2563eb',
  red: '#dc2626',
  قرمز: '#dc2626',
  green: '#16a34a',
  سبز: '#16a34a',
  yellow: '#eab308',
  زرد: '#eab308',
  purple: '#9333ea',
  بنفش: '#9333ea',
  pink: '#ec4899',
  صورتی: '#ec4899',
  orange: '#f97316',
  نارنجی: '#f97316',
  brown: '#78350f',
  قهوه‌ای: '#78350f',
  titanium: '#64748b',
  تیتانیوم: '#64748b',
};

type Facet = CatalogFilters['attributes'][number];
export function CatalogFacet({
  categoryId,
  condition,
  facet,
  selected,
  disabled,
  canAdd,
  onToggle,
  onLabels,
}: {
  categoryId: string;
  condition?: CatalogCondition;
  facet: Facet;
  selected: string[];
  disabled: boolean;
  canAdd: boolean;
  onToggle: (key: string, value: string) => void;
  onLabels: (key: string, labels: Record<string, string>) => void;
}) {
  const { locale, t, digits } = useI18n();
  const isColor = facet.key.toLowerCase().includes('color') || /رنگ/i.test(facet.label);
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [result, setResult] = useState<{ query: string; page: FacetPage }>(() => ({
    query: '',
    page: {
      version: 1,
      locale,
      key: facet.key,
      values: facet.values,
      selectedValues: facet.values.filter((v) => selected.includes(v.value)),
      total: facet.total,
      page: 1,
      pageSize: 20,
      totalPages: Math.ceil(facet.total / 20),
    },
  }));
  const selectedKey = JSON.stringify(selected);
  useEffect(() => {
    if (input.trim() === query) return;
    const timer = setTimeout(() => {
      setQuery(input.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [input, query]);
  useEffect(() => {
    const controller = new AbortController();
    const chosen: string[] = JSON.parse(selectedKey);
    setError(false);
    if (
      !query &&
      page === 1 &&
      chosen.every((value) => facet.values.some((v) => v.value === value)) &&
      attempt === 0
    ) {
      setBusy(false);
      setResult({
        query: '',
        page: {
          version: 1,
          locale,
          key: facet.key,
          values: facet.values,
          selectedValues: facet.values.filter((v) => chosen.includes(v.value)),
          total: facet.total,
          page: 1,
          pageSize: 20,
          totalPages: Math.ceil(facet.total / 20),
        },
      });
      return () => controller.abort();
    }
    setBusy(true);
    readFacetValues(
      locale,
      {
        categoryId,
        condition,
        key: facet.key,
        query: query || undefined,
        page,
        pageSize: 20,
        selectedValues: chosen,
      },
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ query, page: data });
          if (page > Math.max(1, data.totalPages)) setPage(Math.max(1, data.totalPages));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [categoryId, condition, facet, locale, query, page, selectedKey, attempt]);
  useEffect(() => {
    const chosen: string[] = JSON.parse(selectedKey);
    onLabels(
      facet.key,
      Object.fromEntries(
        [...facet.values, ...result.page.values, ...result.page.selectedValues]
          .filter((v) => chosen.includes(v.value))
          .map((v) => [v.value, v.label]),
      ),
    );
  }, [facet.key, facet.values, result, selectedKey, onLabels]);
  const waiting = busy || input.trim() !== query;
  const stale = result.query !== query || result.page.page !== page;
  const values = stale ? [] : result.page.values;
  const labels = new Map(
    [...facet.values, ...result.page.values, ...result.page.selectedValues].map((v) => [
      v.value,
      v.label,
    ]),
  );
  const pinned = selected.filter((value) => !values.some((v) => v.value === value));
  function checkbox(value: string, label: string, pinned = false) {
    const colorHex = isColor
      ? /^#[0-9a-f]{3,6}$/i.test(value)
        ? value
        : colorPalette[label.trim().toLowerCase()] || colorPalette[value.trim().toLowerCase()]
      : null;
    return (
      <label className={`check-label${pinned ? ' facet-pinned' : ''}`} key={value}>
        <input
          type="checkbox"
          disabled={disabled || (!selected.includes(value) && (selected.length >= 20 || !canAdd))}
          checked={selected.includes(value)}
          onChange={() => onToggle(facet.key, value)}
        />
        {colorHex && (
          <span
            className="facet-color-swatch"
            style={{
              backgroundColor: colorHex,
              border: '1px solid var(--border)',
              boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.1)',
              width: 14,
              height: 14,
              borderRadius: '50%',
              display: 'inline-block',
              marginInlineEnd: 6,
              verticalAlign: 'middle',
              flexShrink: 0,
            }}
          />
        )}
        <span>{label}</span>
      </label>
    );
  }
  return (
    <CatalogFilterSection
      title={facet.label}
      defaultOpen={selected.length > 0}
      summary={
        selected.length
          ? `${digits(selected.length)} ${locale === 'fa' ? 'انتخاب' : 'selected'}`
          : facet.unit
      }
    >
      {catalogFilterNeedsSearch(facet.values.length, facet) && !isColor && (
        <label className="filter-search">
          <Search size={15} aria-hidden="true" />
          <input
            className="facet-search"
            type="search"
            maxLength={100}
            aria-label={t('جست‌وجو در {0}', [facet.label])}
            placeholder={t(facet.dataType === 'number' ? 'ابتدای مقدار عددی' : 'جست‌وجوی مقدار…')}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
      )}
      <div className="facet-values" aria-busy={waiting}>
        {pinned.map((value) => checkbox(value, labels.get(value) ?? value, true))}
        {error ? (
          <div role="alert" className="facet-error">
            <p>{t('دریافت گزینه‌های فیلتر انجام نشد.')}</p>
            <button onClick={() => setAttempt((n) => n + 1)}>{t('تلاش دوباره')}</button>
          </div>
        ) : (
          <>
            {values.map((v) => checkbox(v.value, v.label))}
            {waiting && (
              <p role="status" className="small-note">
                {t('در حال دریافت گزینه‌ها…')}
              </p>
            )}
            {!waiting && !values.length && (
              <p className="small-note">{t('گزینه‌ای برای این جست‌وجو پیدا نشد.')}</p>
            )}
          </>
        )}
      </div>
      {!error && result.page.totalPages > 1 && (
        <div className="facet-pagination">
          <button disabled={disabled || waiting || page <= 1} onClick={() => setPage((p) => p - 1)}>
            {t('قبلی')}
          </button>
          <span>{t('صفحهٔ {0} از {1}', [digits(page), digits(result.page.totalPages)])}</span>
          <button
            disabled={disabled || waiting || page >= result.page.totalPages || page >= 10000}
            onClick={() => setPage((p) => p + 1)}
          >
            {t('بعدی')}
          </button>
        </div>
      )}
    </CatalogFilterSection>
  );
}
