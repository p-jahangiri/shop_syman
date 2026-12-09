import { dateFieldValue } from '../../utils/persian-date-contract';
import { PersianDateField } from '../../components/forms/persian-date-field';
import { AdminFilterForm } from '../../components/filters/admin-filters';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, save, ApiError } from '../../api/api';
import { Busy, ErrorBox, Field } from '../../components/ui';
import { AdminTable } from '../../components/tables/admin-table';
import { DynamicFieldCell } from '../../components/forms/dynamic-fields-form';
import {
  GridLayoutBar,
  type GridLayoutColumnOption,
} from '../../components/tables/grid-layout-bar';
import { useDynamicEntityWorkspace } from '../../hooks/use-dynamic-entity-workspace';
import { ImageEditor } from '../../features/media/media';
import { useCmsImageUploads } from '../../features/content/cms-image-uploads';
import {
  usedChoices,
  usedDetail,
  usedInput,
  readUsedInspectionResult,
  type UsedDetail,
} from '../../api/contracts/catalog/used-items-contract';
import type { UsedCondition } from '@sayman/web-shared/lib/catalog/used-condition-contract.ts';
import {
  usedInspectionPhotoUrlSchema,
  usedInspectionPhotoSchema,
} from '@sayman/web-shared/lib/catalog/used-condition-contract.ts';
import { UsedConditionReport } from '@sayman/web-shared/components/catalog/used-condition';
import { adminViewRevision } from '../../auth/admin-view-authority';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import { SlidersHorizontal, X } from 'lucide-react';
type Command = { id: string; input: ReturnType<typeof usedInput.parse> };
const names = {
  unknown: 'نامشخص',
  passed: 'سالم در بررسی فنی',
  needsRepair: 'نیازمند تعمیر',
  notApplicable: 'فاقد این ویژگی',
  measured: 'درصد اندازه‌گیری‌شده',
  intact: 'بدون آسیب مشاهده‌شده',
  worn: 'آثار استفاده',
  damaged: 'آسیب‌دیده',
  noKnownRepair: 'تعمیر شناخته‌شده ندارد',
  repaired: 'تعمیر شده',
};
const checks = {
  phone: [
    'گوشی و تبلت',
    'تماس و شبکه، شارژ، دوربین، لمس، لکهٔ نمایشگر و سلامت باتری را بررسی کنید.',
  ],
  laptop: ['لپ‌تاپ', 'کیبورد، تاچ‌پد، درگاه‌ها، نمایشگر، شارژر و سلامت باتری را بررسی کنید.'],
  console: [
    'کنسول بازی',
    'خروجی تصویر، درگاه‌ها، اتصال دسته، دیسک‌خوان و لوازم همراه را بررسی کنید.',
  ],
  accessory: ['لوازم جانبی', 'درگاه و کابل، اتصال، عملکرد زیر بار و قطعات همراه را بررسی کنید.'],
} as const;
export function UsedItemsPage({
  writable,
  viewerId,
  onProducts,
  onInventory,
  appearanceWritable = false,
}: {
  writable: boolean;
  appearanceWritable?: boolean;
  viewerId: string;
  onProducts: () => void;
  onInventory?: () => void;
}) {
  const [text, setText] = useState(''),
    [query, setQuery] = useState(''),
    [reported, setReported] = useState(true),
    [selected, setSelected] = useState(''),
    [revision, setRevision] = useState(0),
    [saved, setSaved] = useState(false);
  const client = useQueryClient();
  const siteQuery = useQuery({
    queryKey: ['admin', 'used-visibility'],
    enabled: appearanceWritable,
    queryFn: ({ signal }) =>
      api<{ version: string; enabled: boolean }>('/admin/content/used-visibility', { signal }),
  });
  const showUsedInStore = siteQuery.data?.enabled;
  const [togglePending, setTogglePending] = useState(false);
  const [visibilityError, setVisibilityError] = useState<unknown>();
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(() => new Set());
  async function toggleStoreVisibility() {
    if (!siteQuery.data || togglePending || !appearanceWritable) return;
    setTogglePending(true);
    setVisibilityError(undefined);
    try {
      await api('/admin/content/used-visibility', {
        method: 'PUT',
        body: JSON.stringify({ enabled: !siteQuery.data.enabled, version: siteQuery.data.version }),
      });
      await client.invalidateQueries({ queryKey: ['admin'] });
    } catch (error) {
      setVisibilityError(error);
    } finally {
      setTogglePending(false);
    }
  }
  const list = useQuery({
    queryKey: ['admin', 'used-choices', viewerId, query, reported],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ query, reported: String(reported) });
      const choices = usedChoices.parse(
        await api('/admin/used-items/variants?' + params, { signal }),
      );
      if (choices.items.some((item) => item.used !== reported))
        throw new Error('نتیجه با وضعیت گزارش انتخاب‌شده هم‌خوان نیست.');
      return choices;
    },
  });
  const detail = useQuery({
    queryKey: ['admin', 'used-detail', viewerId, selected],
    enabled: !!selected,
    queryFn: async () => {
      const value = usedDetail.parse(
        await api('/admin/used-items/' + encodeURIComponent(selected)),
      );
      if (value.variantId.toUpperCase() !== selected.toUpperCase())
        throw new Error('پاسخ مربوط به دستگاه انتخابی نیست.');
      return value;
    },
  });
  const usedItems = list.data?.items ?? [];
  const getUsedId = useCallback((item: (typeof usedItems)[number]) => item.variantId, []);
  const dynamic = useDynamicEntityWorkspace('used_item', usedItems, getUsedId, { writable });
  const usedColumns = useMemo<GridLayoutColumnOption[]>(
    () => [
      { key: 'variant', label: 'تنوع' },
      { key: 'sku', label: 'SKU' },
      ...dynamic.tableFields.map((f) => ({ key: `dyn_${f.fieldKey}`, label: f.labelFa })),
    ],
    [dynamic.tableFields],
  );
  const showCol = (key: string) => !hiddenColumns.has(key);
  const toggleCol = (key: string) =>
    setHiddenColumns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const visibleUsedColumnCount = usedColumns.filter((c) => showCol(c.key)).length;
  return (
    <section className="panel used-workspace">
      <div className="section-heading">
        <div>
          <h2>کالای کارکرده و گزارش سلامت</h2>
          <p>بازرسی، عکس‌ها و سابقهٔ هر دستگاه با SKU مستقل آن ثبت می‌شود.</p>
        </div>
        <div className="row-buttons">
          <button type="button" onClick={onProducts}>
            کالاها و تنوع‌ها
          </button>
          {onInventory && (
            <button type="button" onClick={onInventory}>
              موجودی و گردش انبار
            </button>
          )}
        </div>
      </div>
      {appearanceWritable && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            background: 'var(--surface-soft)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            margin: '12px 0',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div>
            <strong>نمایش کالاهای کارکرده در فروشگاه: </strong>
            <span>
              {showUsedInStore === undefined
                ? 'در حال دریافت وضعیت منتشرشده…'
                : showUsedInStore
                  ? 'فعال (کالاهای کارکرده در فروشگاه و فیلترهای سایت نمایش داده می‌شوند)'
                  : 'مخفی (کالاهای کارکرده از فروشگاه برداشته شده و در دسترس مشتریان نیست)'}
            </span>
          </div>
          <button
            type="button"
            className={showUsedInStore ? undefined : 'primary'}
            disabled={
              togglePending || !appearanceWritable || !siteQuery.data || siteQuery.isFetching
            }
            onClick={toggleStoreVisibility}
          >
            {togglePending
              ? 'در حال تغییر…'
              : showUsedInStore
                ? 'مخفی کردن از فروشگاه'
                : 'فعال‌سازی نمایش در فروشگاه'}
          </button>
        </div>
      )}
      <ErrorBox error={visibilityError || siteQuery.error} />
      <details className="notice">
        <summary>راهنمای ثبت تا فروش</summary>
        <ol>
          <li>
            در «کالاها و تنوع‌ها» محصول پیش‌نویس، SKU مستقل، قیمت و شرایط گارانتی همان دستگاه را ثبت
            کنید.
          </li>
          <li>
            در «بدون گزارش» دستگاه را پیدا کنید. فقط نتیجهٔ بررسی واقعی و عکس عمومی همان دستگاه را
            ثبت کنید.
          </li>
          <li>
            با ماندهٔ صفر یا یک و بدون رزرو فعال می‌توانید گزارش ثبت کنید. سپس از انبار، ماندهٔ
            دستگاه را بررسی و از کالاها آن را منتشر کنید.
          </li>
          <li>برای کارت ویژه، محصول تک‌تنوع را در بلوک «لحظهٔ سایمان» اضافه و منتشر کنید.</li>
        </ol>
      </details>
      <div className="row-buttons" role="group" aria-label="وضعیت گزارش">
        {[true, false].map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={reported === value}
            className={reported === value ? 'primary' : undefined}
            onClick={() => {
              setReported(value);
              setSelected('');
              setSaved(false);
            }}
          >
            {value ? 'گزارش‌های ثبت‌شده' : 'بدون گزارش'}
          </button>
        ))}
      </div>
      <AdminFilterForm
        onSubmit={(e) => {
          e.preventDefault();
          setSelected('');
          setSaved(false);
          setQuery(text.trim());
        }}
        label="جست‌وجوی دستگاه کارکرده"
        search={
          <Field label="نام کالا، عنوان تنوع یا SKU">
            <input maxLength={100} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
        }
        actions={
          <>
            <button>جست‌وجوی دستگاه</button>
            <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching}>
              تازه‌سازی
            </button>
            <GridLayoutBar
              gridKey="used-items"
              canShare={writable}
              columns={usedColumns}
              hiddenColumns={hiddenColumns}
              onToggleColumn={toggleCol}
              onResetColumns={() => setHiddenColumns(new Set())}
              currentLayout={{
                visibleColumns: usedColumns.map((c) => c.key).filter((k) => !hiddenColumns.has(k)),
              }}
              onApplyLayout={(layout) => {
                if (layout.visibleColumns) {
                  const visible = new Set(layout.visibleColumns);
                  setHiddenColumns(
                    new Set(usedColumns.map((c) => c.key).filter((k) => !visible.has(k))),
                  );
                }
              }}
            />
          </>
        }
        applied={query ? ['جست‌وجو: ' + query] : []}
      ></AdminFilterForm>
      <ErrorBox error={list.error} />
      {list.isPending ? (
        <Busy />
      ) : (
        <>
          {list.data && (
            <div
              className="table-wrap"
              role="region"
              tabIndex={0}
              aria-label="دستگاه‌های قابل بازرسی"
            >
              <AdminTable>
                <thead>
                  <tr>
                    {showCol('variant') && <th scope="col">تنوع</th>}
                    {showCol('sku') && <th scope="col">SKU</th>}
                    {dynamic.tableFields
                      .filter((f) => showCol(`dyn_${f.fieldKey}`))
                      .map((field) => (
                        <th key={field.id} scope="col" data-sortable={false}>
                          {field.labelFa}
                        </th>
                      ))}
                    <th scope="col">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((item) => (
                    <tr key={item.variantId}>
                      {showCol('variant') && (
                        <td>
                          <strong>{item.productNameFa ?? item.labelFa}</strong>
                          {item.productNameFa && <small>{item.labelFa}</small>}
                        </td>
                      )}
                      {showCol('sku') && (
                        <td>
                          <bdi>{item.sku}</bdi>
                        </td>
                      )}
                      {dynamic.tableFields
                        .filter((f) => showCol(`dyn_${f.fieldKey}`))
                        .map((field) => (
                          <td key={field.id}>
                            <DynamicFieldCell
                              field={field}
                              value={dynamic.valuesByRecord[item.variantId]?.[field.fieldKey]}
                            />
                          </td>
                        ))}
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            aria-pressed={selected === item.variantId}
                            onClick={() => {
                              setSelected(item.variantId);
                              setSaved(false);
                            }}
                          >
                            {reported ? 'باز کردن گزارش' : 'شروع بازرسی'}
                          </button>
                          {(writable || dynamic.hasDynamicFields) && (
                            <button
                              type="button"
                              onClick={() =>
                                dynamic.openDynamicDrawer(
                                  item,
                                  item.productNameFa ?? item.labelFa ?? item.sku,
                                )
                              }
                            >
                              <SlidersHorizontal size={14} aria-hidden="true" /> فیلدهای پویا
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!list.data.items.length && (
                    <tr>
                      <td colSpan={visibleUsedColumnCount + 1}>دستگاهی با این وضعیت پیدا نشد.</td>
                    </tr>
                  )}
                </tbody>
              </AdminTable>
              {dynamic.drawerElement}
            </div>
          )}
          {list.data?.hasMore && (
            <p className="notice">
              ۵۰ نتیجهٔ نخست نمایش داده شده؛ برای یافتن دستگاه، جست‌وجو را دقیق‌تر کنید.
            </p>
          )}
        </>
      )}
      <ErrorBox error={detail.error} />
      {saved && (
        <p role="status" className="notice">
          نسخهٔ تازهٔ گزارش ثبت شد.
        </p>
      )}
      {selected && detail.isPending && <Busy />}
      {selected && detail.data && (
        <Dialog
          open
          fullWidth
          maxWidth="lg"
          className="used-inspection-dialog"
          aria-labelledby="used-inspection-title"
          onClose={() => setSelected('')}
        >
          <DialogTitle
            id="used-inspection-title"
            sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
          >
            گزارش سلامت دستگاه
            <span style={{ flex: 1 }} />
            <IconButton aria-label="بستن گزارش" onClick={() => setSelected('')}>
              <X aria-hidden="true" />
            </IconButton>
          </DialogTitle>
          <DialogContent dividers>
            <InspectionEditor
              key={`${viewerId}:${detail.data.variantId}:${detail.data.variantVersion}:${revision}`}
              detail={detail.data}
              writable={writable}
              onReload={(wasSaved) => {
                setSaved(wasSaved);
                void detail.refetch().then(() => setRevision((v) => v + 1));
                void client.invalidateQueries({ queryKey: ['admin', 'used-choices'] });
              }}
            />
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
function InspectionEditor({
  detail,
  writable,
  onReload,
}: {
  detail: UsedDetail;
  writable: boolean;
  onReload: (saved: boolean) => void;
}) {
  const [facts, setFacts] = useState<UsedCondition>(
    detail.inspection ?? {
      inspectionId: crypto.randomUUID().replaceAll('-', ''),
      technicalState: 'unknown',
      batteryState: 'unknown',
      batteryHealthPercent: null,
      screenState: 'unknown',
      bodyState: 'unknown',
      repairState: 'unknown',
      notesFa: '',
      notesEn: '',
      inspectedAt: new Date().toISOString(),
    },
  );
  const [percent, setPercent] = useState(
    facts.batteryHealthPercent === null ? '' : String(facts.batteryHealthPercent),
  );
  const [inspected, setInspected] = useState(facts.inspectedAt.slice(0, 16));
  const [kind, setKind] = useState<keyof typeof checks>('phone');
  const [submitted, setSubmitted] = useState(false);
  const [customKey, setCustomKey] = useState('');
  const [customVal, setCustomVal] = useState('');
  const [videoUrl, setVideoUrl] = useState(facts.videoUrl ?? '');

  const normalizeDigits = (val: string) =>
    val
      .normalize('NFKC')
      .replace(/[۰-۹٠-٩]/g, (c) =>
        String('۰۱۲۳۴۵۶۷۸۹'.includes(c) ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(c) : '٠١٢٣٤٥٦٧٨٩'.indexOf(c)),
      );
  const normalizedPercent = normalizeDigits(percent).trim();

  const updatePercent = (val: string) => {
    const clean = normalizeDigits(val);
    setPercent(clean);
    const trimmed = clean.trim();
    const num = Number(trimmed);
    if (trimmed !== '' && Number.isInteger(num) && num >= 0 && num <= 100) {
      editFacts((v) => ({ ...v, batteryState: 'measured' }));
    }
  };

  const addFactToNotes = (title: string, val: string) => {
    if (!title.trim() || !val.trim()) return;
    const entry = `• ${title.trim()}: ${val.trim()}`;
    if ((facts.notesFa + '\n' + entry).length > 2000) {
      setError(new Error('یادداشت گزارش حداکثر ۲۰۰۰ نویسه است.'));
      return;
    }
    editFacts((old) => ({
      ...old,
      notesFa: old.notesFa ? `${old.notesFa}\n${entry}` : entry,
    }));
  };

  const batteryInvalid =
    submitted &&
    facts.batteryState === 'measured' &&
    (normalizedPercent === '' ||
      !Number.isInteger(Number(normalizedPercent)) ||
      Number(normalizedPercent) < 0 ||
      Number(normalizedPercent) > 100);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [uncertain, setUncertain] = useState(false),
    [blocked, setBlocked] = useState(false);
  const pending = useRef<Command | null>(null);
  const saving = useRef(false);
  const uploads = useCmsImageUploads();
  const disabled = !writable || busy || uncertain || blocked;
  async function run(command: Command) {
    if (saving.current || busy || !writable || uploads.isBusy()) return;
    saving.current = true;
    const authority = adminViewRevision();
    command = structuredClone(command);
    pending.current = command;
    setBusy(true);
    setError(null);
    try {
      readUsedInspectionResult(
        await save(
          '/admin/used-items/' + encodeURIComponent(detail.variantId) + '/commands/' + command.id,
          command.input,
          'PUT',
        ),
        detail.variantId,
        command.input,
      );
      if (adminViewRevision() !== authority) return;
      pending.current = null;
      setUncertain(false);
      setBlocked(true);
      onReload(true);
    } catch (e) {
      if (adminViewRevision() !== authority) return;
      setError(e);
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        pending.current = null;
        setUncertain(false);
        setBlocked(e.code === 'version_conflict' || e.status === 401 || e.status === 403);
      } else setUncertain(true);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  function submit() {
    if (disabled || saving.current || pending.current || uploads.isBusy()) return;
    setSubmitted(true);
    if (
      facts.batteryState === 'measured' &&
      (normalizedPercent === '' ||
        !Number.isInteger(Number(normalizedPercent)) ||
        Number(normalizedPercent) < 0 ||
        Number(normalizedPercent) > 100)
    ) {
      document.getElementById('used-battery-percent')?.focus();
      return;
    }
    try {
      const inspectedTime = dateFieldValue(inspected, 'utc');
      if (!inspectedTime) throw new Error('زمان بررسی معتبر را از تقویم شمسی انتخاب کنید.');
      const photos = facts.photos?.map((photo) => ({
        ...photo,
        altFa: photo.altFa.trim(),
        altEn: photo.altEn.trim(),
      }));
      if (photos?.some((photo) => !usedInspectionPhotoSchema.safeParse(photo).success))
        throw Error(
          'برای هر تصویر آمادهٔ همین دستگاه، توضیح عمومی فارسی و انگلیسیِ کوتاه و بدون اطلاعات خصوصی وارد کنید.',
        );
      const input = usedInput.parse({
        variantVersion: detail.variantVersion,
        inspection: {
          ...facts,
          ...(videoUrl.trim() ? { videoUrl: videoUrl.trim() } : { videoUrl: undefined }),
          ...(photos ? { photos } : {}),
          inspectionId: crypto.randomUUID().replaceAll('-', ''),
          inspectedAt: inspectedTime.toISOString(),
          batteryHealthPercent:
            facts.batteryState === 'measured' && normalizedPercent !== ''
              ? Number(normalizedPercent)
              : null,
        },
      });
      if (Date.parse(input.inspection.inspectedAt) > Date.now())
        throw new Error('زمان بررسی نمی‌تواند در آینده باشد.');
      void run({ id: crypto.randomUUID().replaceAll('-', ''), input });
    } catch (e) {
      setError(e);
    }
  }
  function editFacts(update: (value: UsedCondition) => UsedCondition) {
    if (!disabled && !uploads.isBusy()) setFacts(update);
  }
  function select<
    K extends 'technicalState' | 'batteryState' | 'screenState' | 'bodyState' | 'repairState',
  >(key: K, label: string, values: UsedCondition[K][]) {
    return (
      <Field label={label}>
        <select
          value={facts[key]}
          onChange={(e) => {
            const nextVal = e.target.value;
            editFacts((v) => ({ ...v, [key]: nextVal }));
            if (key === 'batteryState' && nextVal !== 'measured') setPercent('');
          }}
        >
          {values.map((v) => (
            <option key={v} value={v}>
              {names[v]}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  return (
    <div className="used-inspection-editor">
      <h3>
        <bdi>{detail.sku}</bdi>
      </h3>
      <p className="notice">
        هر ثبت، یک نسخهٔ مستقل و غیرقابل‌ویرایش از گزارش همین SKU می‌سازد. برای افزودن مشخصات سلامت
        اختصاصی (برای نمونه سلامت گرافیک، وضعیت Face ID یا شمار چرخهٔ باتری)، ویژگیِ نوع‌دار را برای
        دستهٔ کالا تعریف کنید؛ مقدار آن روی همان SKU ثبت و کنار مشخصات کالا نمایش داده می‌شود.
      </p>
      <UsedConditionReport condition={detail.inspection ?? undefined} mediaPrefix="/api" />
      <ErrorBox error={error} />
      {uncertain && (
        <div className="notice" role="status">
          <p>
            نتیجه دریافت نشد. پیگیری، همان شناسه و بدنه را ارسال می‌کند؛ پیش از ویرایش، نتیجه را
            بررسی کنید.
          </p>
          <button
            disabled={busy || uploads.busy || !writable}
            onClick={() => {
              if (pending.current) void run(pending.current);
            }}
          >
            پیگیری همان ثبت
          </button>
        </div>
      )}
      <button
        disabled={busy || uploads.busy}
        onClick={() => {
          pending.current = null;
          setUncertain(false);
          setBlocked(true);
          onReload(false);
        }}
      >
        دریافت گزارش و نسخهٔ تازه
      </button>
      {uploads.busy && (
        <p className="notice" role="status">
          آپلود و بررسی تصویر در حال انجام است؛ ذخیره، پیگیری و ویرایش تا پایان آن بسته‌اند.
        </p>
      )}
      <fieldset className="used-inspection-form" disabled={disabled || uploads.busy}>
        <legend>نسخهٔ تازهٔ گزارش</legend>
        <Field label="چک‌لیست بازرسی" hint={checks[kind][1]}>
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as keyof typeof checks)}
          >
            {Object.entries(checks).map(([key, [label]]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <div className="form-grid">
          {select('technicalState', 'وضعیت فنی', ['unknown', 'passed', 'needsRepair'])}
          {select('batteryState', 'وضعیت باتری', ['unknown', 'notApplicable', 'measured'])}
          <Field
            label="درصد سلامت باتری (آیفون / لپ‌تاپ)"
            hint="با وارد کردن عدد، وضعیت باتری خودکار فعال می‌شود"
            error={batteryInvalid ? 'یک عدد صحیح از ۰ تا ۱۰۰ وارد کنید.' : undefined}
          >
            <input
              id="used-battery-percent"
              type="number"
              min={0}
              max={100}
              step={1}
              placeholder="مثال: ۸۸"
              value={percent}
              onChange={(e) => {
                if (!disabled && !uploads.isBusy()) updatePercent(e.target.value);
              }}
            />
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '6px' }}>
              {[100, 95, 90, 85, 80].map((p) => (
                <button
                  key={p}
                  type="button"
                  className={percent === String(p) ? 'primary' : undefined}
                  style={{ padding: '2px 8px', fontSize: '0.78rem' }}
                  onClick={() => updatePercent(String(p))}
                >
                  {p}٪
                </button>
              ))}
              <button
                type="button"
                style={{ padding: '2px 8px', fontSize: '0.78rem' }}
                onClick={() => {
                  setPercent('');
                  editFacts((v) => ({ ...v, batteryState: 'unknown', batteryHealthPercent: null }));
                }}
              >
                پاک کردن
              </button>
            </div>
          </Field>
          {select('screenState', 'وضعیت صفحه', ['unknown', 'intact', 'worn', 'damaged'])}
          {select('bodyState', 'وضعیت بدنه', ['unknown', 'intact', 'worn', 'damaged'])}
          {select('repairState', 'سابقهٔ تعمیر', ['unknown', 'noKnownRepair', 'repaired'])}
        </div>

        <div
          style={{
            margin: '16px 0',
            padding: '14px',
            background: 'var(--surface-soft)',
            borderRadius: '8px',
            border: '1px solid var(--border)',
            color: 'var(--foreground)',
          }}
        >
          <h4 style={{ margin: '0 0 8px 0', fontSize: '0.95rem' }}>
            بررسی‌های تکمیلی و فیلدهای سفارشی دستگاه
          </h4>
          <p style={{ margin: '0 0 10px 0', fontSize: '0.85rem', color: 'var(--muted)' }}>
            روی هر مورد کلیک کنید یا فیلد دلخواه خود (سلامت گرافیک، Face ID و...) را با مقدار ثبت
            نمایید:
          </p>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
            {[
              ['Face ID / اثر انگشت', 'سالم و فعال'],
              ['سلامت گرافیک و پردازنده', 'تست استرس موفق بدون افت توان'],
              ['وضعیت رجیستری', 'سامانه همتا و انتقال مالکیت فوری'],
              ['لوازم و کارتن', 'دارای جعبه، شارژر و کابل فابریک'],
              ['صفحه‌نمایش', 'فابریک و بدون خط، لکه یا تعویض'],
              ['دوربین', 'لنزها و سنسور کاملاً سالم'],
            ].map(([fTitle, fVal]) => (
              <button
                key={fTitle}
                type="button"
                style={{ fontSize: '0.8rem', padding: '4px 8px' }}
                onClick={() => addFactToNotes(fTitle, fVal)}
              >
                + {fTitle}: {fVal}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              style={{ flex: 1, minWidth: '150px' }}
              placeholder="عنوان فیلد (مثلاً سلامت نمایشگر یا پارت‌نامبر)"
              value={customKey}
              onChange={(e) => setCustomKey(e.target.value)}
            />
            <input
              style={{ flex: 1, minWidth: '150px' }}
              placeholder="مقدار بررسی (مثلاً بدون هاله و خط و خش)"
              value={customVal}
              onChange={(e) => setCustomVal(e.target.value)}
            />
            <button
              type="button"
              disabled={!customKey.trim() || !customVal.trim()}
              onClick={() => {
                addFactToNotes(customKey, customVal);
                setCustomKey('');
                setCustomVal('');
              }}
            >
              افزودن به گزارش
            </button>
          </div>
        </div>

        <div
          style={{
            margin: '16px 0',
            padding: '14px',
            background: 'var(--surface-soft)',
            borderRadius: '8px',
            border: '1px solid var(--border)',
            color: 'var(--foreground)',
          }}
        >
          <h4 style={{ margin: '0 0 8px 0', fontSize: '0.95rem' }}>
            ویدیوی بررسی و سلامت دستگاه (MP4 یا WebM)
          </h4>
          <p style={{ margin: '0 0 10px 0', fontSize: '0.85rem', color: 'var(--muted)' }}>
            نشانی مستقیم فایل ویدیوی تست این دستگاه (یا ویدیو از بخش رسانه‌ها):
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              style={{ flex: 2, minWidth: '220px' }}
              dir="ltr"
              placeholder="مثال: https://.../video.mp4 یا /media/videos/..."
              aria-label="نشانی ویدیوی بررسی دستگاه"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
            />
            <button type="button" disabled={!videoUrl.trim()} onClick={() => setVideoUrl('')}>
              پاک کردن ویدیو
            </button>
          </div>
          {/^(\/media\/|https?:\/\/)/i.test(videoUrl.trim()) && (
            <div style={{ marginTop: '10px' }}>
              {/* eslint-disable-next-line jsx-a11y/media-has-caption -- Staff-only verification preview of inspection video */}
              <video
                src={videoUrl.trim()}
                controls
                preload="metadata"
                style={{
                  maxWidth: '100%',
                  maxHeight: '220px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  background: '#000',
                }}
              />
            </div>
          )}
        </div>

        <div className="field">
          <PersianDateField
            label="زمان بررسی به UTC"
            encoding="utc"
            disabled={disabled || uploads.busy}
            value={inspected}
            onChange={(next) => {
              if (!disabled && !uploads.isBusy()) setInspected(next);
            }}
          />
        </div>
        <Field label="یادداشت عمومی فارسی">
          <textarea
            maxLength={2000}
            rows={5}
            value={facts.notesFa}
            onChange={(e) => editFacts((v) => ({ ...v, notesFa: e.target.value }))}
          />
        </Field>
        <Field label="Public notes in English">
          <textarea
            dir="ltr"
            maxLength={2000}
            rows={3}
            value={facts.notesEn}
            onChange={(e) => editFacts((v) => ({ ...v, notesEn: e.target.value }))}
          />
        </Field>
        <p className="notice">
          این عکس‌ها عمومی و مخصوص همین دستگاه و همین نسخهٔ گزارش‌اند. IMEI، سریال، برچسب مشتری،
          اطلاعات حساب، چهره، آدرس و مدارک شخصی را قبل از بارگذاری از تصویر حذف کنید. حذف عکس از
          نسخهٔ تازه، عکس‌های ثبت‌شده در سفارش یا گزارش قبلی را تغییر نمی‌دهد.
        </p>
        <ImageEditor
          label="عکس‌های عمومی همین دستگاه"
          max={12}
          allowExternal={false}
          disabled={disabled}
          value={facts.photos?.map((photo) => photo.url) ?? []}
          onBusy={(value) => uploads.setBusy('inspection-photos', value)}
          onChange={(urls) => {
            if (disabled) return;
            if (
              urls.length > 12 ||
              urls.some((url) => !usedInspectionPhotoUrlSchema.safeParse(url).success)
            ) {
              setError(
                Error(
                  'فقط تصویر آماده‌شدهٔ فروشگاه با نشانی card.webp مجاز است؛ عکس عمومی مدل را به‌عنوان عکس این دستگاه ثبت نکنید.',
                ),
              );
              return;
            }
            setFacts((old) => ({
              ...old,
              photos: urls.map(
                (url) =>
                  old.photos?.find((photo) => photo.url === url) ?? { url, altFa: '', altEn: '' },
              ),
            }));
          }}
        />
        {(facts.photos ?? []).map((photo, index) => (
          <section key={photo.url}>
            <h4>توضیح تصویر {(index + 1).toLocaleString('fa-IR')} — عمومی و بدون اطلاعات خصوصی</h4>
            <Field label="متن جایگزین فارسی">
              <input
                maxLength={160}
                value={photo.altFa}
                onChange={(e) => {
                  const text = e.target.value;
                  editFacts((old) => ({
                    ...old,
                    photos: old.photos?.map((p) =>
                      p.url === photo.url ? { ...p, altFa: text } : p,
                    ),
                  }));
                }}
              />
            </Field>
            <Field label="English image alternative">
              <input
                dir="ltr"
                maxLength={160}
                value={photo.altEn}
                onChange={(e) => {
                  const text = e.target.value;
                  editFacts((old) => ({
                    ...old,
                    photos: old.photos?.map((p) =>
                      p.url === photo.url ? { ...p, altEn: text } : p,
                    ),
                  }));
                }}
              />
            </Field>
          </section>
        ))}
        <button className="primary" onClick={submit}>
          ثبت نسخهٔ تازهٔ گزارش
        </button>
      </fieldset>
      {!writable && <p className="notice">ثبت گزارش به مجوز ویرایش کاتالوگ و موجودی نیاز دارد.</p>}
    </div>
  );
}
