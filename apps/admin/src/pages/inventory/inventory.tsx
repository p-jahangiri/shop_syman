import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { Bell, ClipboardList, History, RefreshCw, ScanLine, SlidersHorizontal } from 'lucide-react';
import {
  dispatchAdminSkuAlerts,
  fetchAdminSkuAlertCounts,
} from '../../api/contracts/inventory/stock-alerts-contract';
import { GridLayoutBar } from '../../components/tables/grid-layout-bar';
import { formatDynamicFieldDisplay } from '../../components/forms/dynamic-fields-form';
import { useDynamicEntityWorkspace } from '../../hooks/use-dynamic-entity-workspace';
import { downloadCsv } from '../../utils/dynamic-csv';
import { api, ApiError, save } from '../../api/api';
import { Busy, ErrorBox, Modal } from '../../components/ui';
import { InventoryHistory } from './inventory-history';
import {
  emptyInventoryWorkspace,
  inventoryCount,
  inventoryDetailPath,
  inventoryRowSchema,
  inventoryWorkspaceFiltersSchema,
  inventoryWorkspacePath,
  readInventoryWorkspace,
  stockAdjustment,
  stockAdjustmentPreview,
  type InventoryRow,
  type InventoryWorkspaceFilters,
} from '../../api/contracts/inventory/inventory-contract';
import {
  WorkspaceDataTable,
  type WorkspaceColumn,
} from '../../components/tables/workspace-data-table';
import '../../styles/inventory/inventory-workspace.css';

const number = new Intl.NumberFormat('fa-IR');
const signed = new Intl.NumberFormat('fa-IR', { signDisplay: 'exceptZero' });
const pageSizes = [25, 50] as const;
const stockViews = [
  { name: 'همهٔ مانده‌ها', min: null, max: null },
  { name: 'ناموجود', min: 0, max: 0 },
  { name: 'کم‌موجود', min: 1, max: 3 },
  { name: '۴ واحد یا بیشتر', min: 4, max: null },
] as const;
const SerialInventoryPanel = lazy(() =>
  import('./serial-inventory').then((m) => ({ default: m.SerialInventoryPanel })),
);
type StockColumn =
  'name' | 'sku' | 'status' | 'onHand' | 'reserved' | 'sourcingReserved' | 'available' | 'actions';
const stockColumns: readonly WorkspaceColumn<InventoryRow, StockColumn>[] = [
  {
    key: 'name',
    label: 'کالا',
    type: 'text',
    sortable: true,
    sticky: 'start',
    width: 228,
    mobilePriority: 'primary',
    tooltip: (r) => r.nameFa || r.nameEn || r.sku,
    formatter: (r) => <strong>{r.nameFa || r.nameEn || r.sku}</strong>,
  },
  {
    key: 'sku',
    label: 'SKU',
    type: 'text',
    sortable: true,
    width: 170,
    mobilePriority: 'primary',
    tooltip: (r) => r.sku,
    formatter: (r) => <bdi>{r.sku}</bdi>,
  },
  {
    key: 'status',
    label: 'وضعیت تنوع',
    type: 'status',
    filter: 'multiselect',
    width: 154,
    formatter: (r) => (
      <Chip
        size="small"
        label={r.isActive ? 'فعال' : 'غیرفعال'}
        color={r.isActive ? 'success' : 'default'}
        variant="outlined"
      />
    ),
  },
  {
    key: 'available',
    label: 'ماندهٔ آزاد',
    type: 'number',
    sortable: true,
    filter: 'numberRange',
    width: 145,
    mobilePriority: 'primary',
    formatter: (r) => (
      <Chip
        size="small"
        label={number.format(r.available)}
        color={r.available === 0 ? 'error' : r.available <= 3 ? 'warning' : 'success'}
        variant="outlined"
      />
    ),
  },
  {
    key: 'onHand',
    label: 'فیزیکی',
    type: 'number',
    width: 125,
    formatter: (r) => (
      <span className="inventory-row-details">
        {number.format(r.onHand)}
        {r.version === null && <small>بدون سابقه</small>}
      </span>
    ),
  },
  {
    key: 'reserved',
    label: 'رزرو سفارش',
    type: 'number',
    width: 120,
    formatter: (r) => number.format(r.reserved),
  },
  {
    key: 'sourcingReserved',
    label: 'رزرو تأمین',
    type: 'number',
    width: 120,
    formatter: (r) => number.format(r.sourcingReserved),
  },
  {
    key: 'actions',
    label: 'عملیات',
    type: 'custom',
    sticky: 'end',
    width: 165,
    formatter: () => null,
  },
];

function StockFilter({
  column,
  filters,
  onApply,
}: {
  column: StockColumn;
  filters: InventoryWorkspaceFilters;
  onApply: (patch: Partial<InventoryWorkspaceFilters>) => void;
}) {
  const [min, setMin] = useState(String(filters.minAvailable ?? ''));
  const [max, setMax] = useState(String(filters.maxAvailable ?? ''));
  const [error, setError] = useState('');
  if (column === 'status')
    return (
      <Stack spacing={1}>
        {(
          [
            ['all', 'همهٔ تنوع‌ها'],
            ['true', 'فقط فعال'],
            ['false', 'فقط غیرفعال'],
          ] as const
        ).map(([active, label]) => (
          <Button
            key={active}
            aria-pressed={filters.active === active}
            variant={filters.active === active ? 'contained' : 'outlined'}
            onClick={() => onApply({ active })}
          >
            {label}
          </Button>
        ))}
      </Stack>
    );
  return (
    <Stack
      spacing={1.5}
      component="form"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          const minAvailable = min.trim() ? inventoryCount(min) : null;
          const maxAvailable = max.trim() ? inventoryCount(max) : null;
          if (minAvailable !== null && maxAvailable !== null && minAvailable > maxAvailable)
            throw new Error('حداکثر باید برابر یا بزرگ‌تر از حداقل باشد.');
          onApply({ minAvailable, maxAvailable });
        } catch (failure) {
          setError(failure instanceof Error ? failure.message : 'بازه معتبر نیست.');
        }
      }}
    >
      <TextField
        label="حداقل مانده"
        value={min}
        onChange={(event) => {
          setMin(event.target.value);
          setError('');
        }}
        error={Boolean(error)}
        slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 10 } }}
      />
      <TextField
        label="حداکثر مانده"
        value={max}
        onChange={(event) => {
          setMax(event.target.value);
          setError('');
        }}
        error={Boolean(error)}
        helperText={error}
        slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 10 } }}
      />
      <Button type="submit" variant="contained">
        اعمال بازه
      </Button>
    </Stack>
  );
}

export function InventoryPage({
  writable,
  initialSearch = '',
}: {
  writable: boolean;
  initialSearch?: string;
}) {
  const [search, setSearch] = useState(initialSearch);
  const [groupByProduct, setGroupByProduct] = useState(false);
  const [filters, setFilters] = useState(() => ({
    ...emptyInventoryWorkspace,
    query: initialSearch.trim(),
  }));
  useEffect(() => {
    const trimmed = initialSearch.trim();
    if (!trimmed) return;
    setSearch(trimmed);
    setFilters((current) =>
      current.query === trimmed ? current : { ...current, query: trimmed, page: 0 },
    );
  }, [initialSearch]);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<InventoryRow | null>(null);
  const [history, setHistory] = useState<{ row: InventoryRow | null; key: number }>({
    row: null,
    key: 0,
  });
  const [serial, setSerial] = useState<InventoryRow | null>(null);
  const [serialPending, setSerialPending] = useState(false);
  const [receipt, setReceipt] = useState('');
  const searchValid = inventoryWorkspaceFiltersSchema.safeParse({
    ...filters,
    query: search,
  }).success;
  useEffect(() => {
    if (!searchValid) return;
    const timer = window.setTimeout(() => {
      setFilters((current) =>
        current.query === search.trim() ? current : { ...current, query: search.trim(), page: 0 },
      );
    }, 280);
    return () => window.clearTimeout(timer);
  }, [search, searchValid]);

  const query = useQuery({
    queryKey: ['admin', 'stock-workspace', filters],
    queryFn: async ({ signal }) =>
      readInventoryWorkspace(
        await api<unknown>(inventoryWorkspacePath(filters), { signal }),
        filters,
      ),
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const total = query.data?.total;
  useEffect(() => {
    if (total === undefined) return;
    const lastPage = Math.max(0, Math.ceil(total / filters.pageSize) - 1);
    if (filters.page > lastPage) setFilters((current) => ({ ...current, page: lastPage }));
  }, [total, filters.page, filters.pageSize]);

  function update(patch: Partial<InventoryWorkspaceFilters>) {
    setFilters((current) => ({ ...current, ...patch, page: 0 }));
  }
  function openHistory(row: InventoryRow) {
    setHistory((old) => ({ row, key: old.key + 1 }));
    requestAnimationFrame(() => {
      const target = document.getElementById('inventory-movements');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start' });
    });
  }
  const chips: { key: StockColumn; label: string }[] = [];
  if (filters.active !== 'all')
    chips.push({ key: 'status', label: filters.active === 'true' ? 'تنوع فعال' : 'تنوع غیرفعال' });
  if (filters.minAvailable !== null || filters.maxAvailable !== null) {
    const named = stockViews.find(
      (view) => view.min === filters.minAvailable && view.max === filters.maxAvailable,
    );
    const min = filters.minAvailable === null ? '' : 'از ' + number.format(filters.minAvailable);
    const max = filters.maxAvailable === null ? '' : 'تا ' + number.format(filters.maxAvailable);
    chips.push({ key: 'available', label: named?.name ?? `ماندهٔ آزاد ${min} ${max}`.trim() });
  }
  const rawItems = query.data?.items ?? [];
  const variantMap = new Map<string, InventoryRow[]>();
  for (const item of rawItems) {
    const key = item.productId;
    const list = variantMap.get(key) ?? [];
    list.push(item);
    variantMap.set(key, list);
  }
  const displayItems = groupByProduct
    ? [...rawItems].sort(
        (a, b) => a.productId.localeCompare(b.productId) || a.sku.localeCompare(b.sku),
      )
    : rawItems;
  const getStockRowId = useCallback((row: InventoryRow) => row.variantId, []);
  const dynamic = useDynamicEntityWorkspace('inventory', displayItems, getStockRowId);
  const visibleVariantIdsKey = useMemo(
    () =>
      groupByProduct
        ? ''
        : displayItems
            .map((row) => row.variantId)
            .filter(Boolean)
            .join(','),
    [displayItems, groupByProduct],
  );
  const alertCountsQuery = useQuery({
    queryKey: ['admin-sku-alert-counts', visibleVariantIdsKey],
    enabled: Boolean(visibleVariantIdsKey),
    queryFn: () => fetchAdminSkuAlertCounts(visibleVariantIdsKey.split(',')),
    staleTime: 30_000,
  });
  const [dispatchingVariantId, setDispatchingVariantId] = useState<string | null>(null);
  const [alertNotice, setAlertNotice] = useState<string>('');
  const handleDispatchAlert = useCallback(
    async (variantId: string, sku: string) => {
      setDispatchingVariantId(variantId);
      setAlertNotice('');
      try {
        const res = await dispatchAdminSkuAlerts(variantId);
        setAlertNotice(
          res.dispatchedCount > 0
            ? `${res.dispatchedCount.toLocaleString('fa-IR')} اعلان موجودی برای ${sku} ارسال شد.`
            : `اعلان فعالی برای ارسال در ${sku} وجود نداشت.`,
        );
        void alertCountsQuery.refetch();
      } catch {
        setAlertNotice('ارسال اعلان موجودی ناموفق بود.');
      } finally {
        setDispatchingVariantId(null);
      }
    },
    [alertCountsQuery],
  );
  const alertDemandColumn = useMemo<WorkspaceColumn<InventoryRow, string>>(
    () => ({
      key: 'alertDemand',
      label: 'تقاضای اعلان',
      type: 'custom',
      sortable: false,
      filter: 'none',
      formatter: (row) => {
        if (groupByProduct) return '—';
        const count = alertCountsQuery.data?.[row.variantId] ?? 0;
        if (count <= 0) return '—';
        return (
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <Chip
              size="small"
              color="info"
              variant="outlined"
              icon={<Bell size={13} />}
              label={`${count.toLocaleString('fa-IR')} منتظر`}
            />
            {writable && row.available > 0 ? (
              <Button
                size="small"
                variant="contained"
                disabled={dispatchingVariantId === row.variantId}
                onClick={(event) => {
                  event.stopPropagation();
                  void handleDispatchAlert(row.variantId, row.sku);
                }}
              >
                {dispatchingVariantId === row.variantId ? '...' : 'ارسال'}
              </Button>
            ) : null}
          </Stack>
        );
      },
    }),
    [alertCountsQuery.data, dispatchingVariantId, groupByProduct, handleDispatchAlert, writable],
  );
  const allStockColumns = useMemo<readonly WorkspaceColumn<InventoryRow, string>[]>(
    () => [...stockColumns, alertDemandColumn, ...dynamic.dynamicColumns],
    [alertDemandColumn, dynamic.dynamicColumns],
  );

  return (
    <>
      <section className="panel inventory-workspace">
        <div className="section-heading">
          <div>
            <h2>موجودی تنوع‌ها</h2>
            <p>ماندهٔ آزاد از کسر رزرو سفارش و تأمین از موجودی فیزیکی به دست می‌آید.</p>
          </div>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant={!groupByProduct ? 'contained' : 'outlined'}
              onClick={() => setGroupByProduct(false)}
            >
              نمایش به تفکیک تنوع‌ها
            </Button>
            <Button
              size="small"
              variant={groupByProduct ? 'contained' : 'outlined'}
              onClick={() => setGroupByProduct(true)}
            >
              تجمیع بر اساس کالا
            </Button>
          </Stack>
        </div>
        <Stack
          direction="row"
          useFlexGap
          spacing={1}
          sx={{ flexWrap: 'wrap', mb: 2 }}
          role="group"
          aria-label="نماهای سریع موجودی"
        >
          {stockViews.map((view) => {
            const active = view.min === filters.minAvailable && view.max === filters.maxAvailable;
            return (
              <Button
                key={view.name}
                aria-pressed={active}
                variant={active ? 'contained' : 'outlined'}
                onClick={() => update({ minAvailable: view.min, maxAvailable: view.max })}
              >
                {view.name}
              </Button>
            );
          })}
        </Stack>
        {groupByProduct && (
          <Stack spacing={1} sx={{ mb: 2 }}>
            <Alert severity="info">
              تنوع‌های همین صفحه بر اساس شناسهٔ کالا کنار هم قرار می‌گیرند. اصلاح و تاریخچه برای هر
              SKU جداست.
            </Alert>
            {[...variantMap].map(([id, variants]) => (
              <Alert key={id} icon={false} severity="info">
                {variants[0].nameFa || variants[0].nameEn} · {number.format(variants.length)} تنوع
                در این صفحه · موجودی آزاد{' '}
                {number.format(variants.reduce((sum, row) => sum + row.available, 0))}
              </Alert>
            ))}
          </Stack>
        )}
        {alertNotice ? (
          <Alert severity="info" sx={{ mb: 1.5 }} onClose={() => setAlertNotice('')}>
            {alertNotice}
          </Alert>
        ) : null}
        {dynamic.filterBarElement}
        <WorkspaceDataTable<InventoryRow, string>
          label="جدول موجودی انبار"
          itemLabel="تنوع"
          columns={allStockColumns}
          items={dynamic.filteredRows}
          getRowId={getStockRowId}
          total={total ?? 0}
          page={filters.page}
          pageSize={filters.pageSize}
          pageSizes={pageSizes}
          onPageChange={(page) => setFilters((old) => ({ ...old, page }))}
          onPageSizeChange={(size) => update({ pageSize: size === 50 ? 50 : 25 })}
          search={search}
          onSearchChange={setSearch}
          searchLabel="جست‌وجوی موجودی"
          searchPlaceholder="نام کالا یا SKU"
          searchError={searchValid ? undefined : 'حداکثر ۱۲۰ نویسه و ۸ واژه وارد کنید.'}
          sort={{ key: filters.sort, direction: filters.direction }}
          onSortChange={({ key, direction }) => {
            if (key === 'name' || key === 'sku' || key === 'available')
              update({ sort: key, direction });
          }}
          loading={query.isFetching && !query.data}
          error={query.isError ? 'موجودی دریافت نشد.' : undefined}
          onRetry={() => void query.refetch()}
          filterChips={chips}
          onRemoveFilter={(key) =>
            update(
              key === 'status' ? { active: 'all' } : { minAvailable: null, maxAvailable: null },
            )
          }
          onClearFilters={() => update({ active: 'all', minAvailable: null, maxAvailable: null })}
          renderFilter={(column, close) =>
            stockColumns.some((c) => c.key === column.key) ? (
              <StockFilter
                key={column.key}
                column={column.key as StockColumn}
                filters={filters}
                onApply={(patch) => {
                  update(patch);
                  close();
                }}
              />
            ) : null
          }
          hiddenColumns={hidden}
          onHiddenColumnsChange={setHidden}
          toolbarActions={
            <>
              <GridLayoutBar
                gridKey="inventory"
                canShare={writable}
                onExportCsv={
                  displayItems.length
                    ? () => {
                        const visibleCols = allStockColumns.filter((c) => !hidden.has(c.key));
                        downloadCsv(
                          'sayman-inventory',
                          visibleCols.map((c) => c.label),
                          displayItems.map((row) =>
                            visibleCols.map((col) => {
                              if (col.key === 'name') return row.nameFa || row.nameEn;
                              if (col.key === 'sku') return row.sku;
                              if (col.key === 'onHand') return row.onHand;
                              if (col.key === 'reserved') return row.reserved;
                              if (col.key === 'sourcingReserved') return row.sourcingReserved;
                              if (col.key === 'available') return row.available;
                              if (col.key === 'status') return row.isActive ? 'فعال' : 'غیرفعال';
                              const field = dynamic.tableFields.find(
                                (f) => `dyn_${f.fieldKey}` === col.key,
                              );
                              return field
                                ? formatDynamicFieldDisplay(
                                    field,
                                    dynamic.valuesByRecord[row.variantId]?.[field.fieldKey],
                                  )
                                : '';
                            }),
                          ),
                        );
                      }
                    : undefined
                }
                currentLayout={{
                  visibleColumns: allStockColumns
                    .map((c) => c.key)
                    .filter((key) => !hidden.has(key)),
                  sort: { key: filters.sort, direction: filters.direction },
                  pageSize: filters.pageSize,
                }}
                onApplyLayout={(layout) => {
                  if (layout.visibleColumns) {
                    const visible = new Set(layout.visibleColumns);
                    setHidden(
                      new Set(allStockColumns.map((c) => c.key).filter((key) => !visible.has(key))),
                    );
                  }
                  if (layout.pageSize === 25 || layout.pageSize === 50) {
                    update({ pageSize: layout.pageSize });
                  }
                }}
              />
              <Button
                startIcon={<RefreshCw size={17} />}
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
              >
                تازه‌سازی
              </Button>
            </>
          }
          renderRowActions={
            writable
              ? (row) => (
                  <Button
                    onClick={() => setSelected(row)}
                    size="small"
                    aria-label={'شمارش یا اصلاح ' + row.sku}
                  >
                    شمارش / اصلاح
                  </Button>
                )
              : undefined
          }
          getRowActions={(row) => [
            {
              key: 'history',
              label: 'گردش این تنوع',
              icon: <History size={17} />,
              onClick: () => openHistory(row),
            },
            {
              key: 'serial',
              label: 'سریال / IMEI',
              icon: <ScanLine size={17} />,
              onClick: () => {
                setSerial(row);
                setSerialPending(false);
              },
            },
            ...(writable || dynamic.hasDynamicFields
              ? [
                  {
                    key: 'dynamic',
                    label: 'فیلدهای پویا',
                    icon: <SlidersHorizontal size={17} />,
                    onClick: () => dynamic.openDynamicDrawer(row, row.nameFa || row.sku),
                  },
                ]
              : []),
          ]}
        />
        {dynamic.drawerElement}
      </section>
      <InventoryHistory
        key={history.key}
        initialVariantId={history.row?.variantId}
        initialSku={history.row?.sku}
      />
      {selected && writable && (
        <StockForm
          row={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setReceipt('گردش موجودی ' + selected.sku + ' ثبت شد.');
            setSelected(null);
          }}
        />
      )}
      <Snackbar open={Boolean(receipt)} autoHideDuration={5500} onClose={() => setReceipt('')}>
        <Alert severity="success" onClose={() => setReceipt('')}>
          {receipt}
        </Alert>
      </Snackbar>
      {serial && (
        <Modal
          title={`سریال / IMEI · ${serial.sku}`}
          preventClose={serialPending}
          onClose={() => {
            setSerial(null);
            setSerialPending(false);
          }}
        >
          <Suspense fallback={<Busy />}>
            <SerialInventoryPanel
              variantId={serial.variantId}
              sku={serial.sku}
              writable={writable}
              onPendingChange={setSerialPending}
            />
          </Suspense>
        </Modal>
      )}
    </>
  );
}

function StockForm({
  row,
  onClose,
  onSaved,
}: {
  row: InventoryRow;
  onClose: () => void;
  onSaved: () => void;
}) {
  const client = useQueryClient();
  const variantId = row.variantId;
  const [mode, setMode] = useState<'count' | 'delta'>('count');
  const [deltaSign, setDeltaSign] = useState<'plus' | 'minus'>('plus');
  const [input, setInput] = useState('');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [attempt, setAttempt] = useState<ReturnType<typeof stockAdjustment> | null>(null);
  const stock = useQuery({
    queryKey: ['admin', 'stock-one', 2, variantId],
    queryFn: async ({ signal }) => {
      const current = inventoryRowSchema.parse(
        await api<unknown>(inventoryDetailPath(variantId), { signal }),
      );
      if (current.variantId.toLowerCase() !== variantId.toLowerCase())
        throw new Error('تنوع دریافت‌شده معتبر نیست.');
      return current;
    },
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: (value: ReturnType<typeof stockAdjustment>) =>
      save(`/admin/inventory/${encodeURIComponent(variantId)}/adjust`, value),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['admin'] });
      onSaved();
    },
    onError: (failure) => {
      if (
        failure instanceof ApiError &&
        [
          'version_conflict',
          'invalid_adjustment',
          'insufficient_stock',
          'serial_tracking_required',
          'not_found',
        ].includes(failure.code)
      )
        setAttempt(null);
    },
  });
  let preview: ReturnType<typeof stockAdjustmentPreview> | undefined;
  let inputError = '';
  const rawInput = input.trim();
  const effectiveInput =
    rawInput && mode === 'delta'
      ? deltaSign === 'minus'
        ? rawInput.startsWith('-')
          ? rawInput
          : '-' + rawInput.replace(/^\+/, '')
        : rawInput.replace(/^[-+]/, '')
      : rawInput;

  if (stock.data && effectiveInput) {
    try {
      preview = stockAdjustmentPreview(mode, effectiveInput, stock.data);
    } catch (failure) {
      inputError = failure instanceof Error ? failure.message : 'تعداد معتبر نیست.';
    }
  }
  const conflict = mutation.error instanceof ApiError && mutation.error.code === 'version_conflict';
  const needsReason = submitted && !reason.trim();
  const unchanged = preview?.delta === 0;
  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      aria-labelledby="stock-count-title"
      onClose={() => {
        if (!mutation.isPending) onClose();
      }}
    >
      <DialogTitle id="stock-count-title">
        شمارش و اصلاح موجودی · <bdi>{row.sku}</bdi>
      </DialogTitle>
      <DialogContent dividers>
        {stock.isPending ? (
          <Busy />
        ) : !stock.data || stock.isError ? (
          <Stack spacing={1.5}>
            <ErrorBox error={stock.error} />
            <Button disabled={stock.isFetching} onClick={() => void stock.refetch()}>
              دریافت دوبارهٔ موجودی
            </Button>
          </Stack>
        ) : (
          <Stack
            component="form"
            spacing={2}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (mutation.isPending || stock.isFetching || conflict) return;
              setSubmitted(true);
              if (attempt) {
                mutation.mutate(attempt);
                return;
              }
              if (!preview?.delta || !reason.trim()) return;
              const payload = stockAdjustment(
                String(preview.delta),
                reason,
                stock.data.version,
                crypto.randomUUID(),
              );
              setAttempt(payload);
              mutation.mutate(payload);
            }}
          >
            <div
              style={{
                background: 'var(--surface-soft)',
                padding: '12px 14px',
                borderRadius: '10px',
                border: '1px solid var(--border)',
                color: 'var(--foreground)',
              }}
            >
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <strong style={{ fontSize: '1.05rem' }}>
                  {row.nameFa || row.nameEn || row.sku}
                </strong>
                <Chip
                  size="small"
                  label={row.isActive ? 'تنوع فعال' : 'تنوع غیرفعال'}
                  color={row.isActive ? 'success' : 'default'}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: '1rem',
                  marginTop: '6px',
                  fontSize: '0.85rem',
                  color: 'var(--muted)',
                }}
              >
                <span>
                  کد تنوع (SKU): <bdi style={{ fontWeight: 600 }}>{row.sku}</bdi>
                </span>
                <span>
                  شناسه: <bdi>{row.variantId}</bdi>
                </span>
              </div>
            </div>
            <div className="inventory-balance-grid">
              {(
                [
                  ['فیزیکی', stock.data.onHand],
                  ['رزرو سفارش', stock.data.reserved],
                  ['رزرو تأمین', stock.data.sourcingReserved],
                  ['آزاد', stock.data.available],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{number.format(value)}</strong>
                </div>
              ))}
            </div>
            <TextField
              select
              label="روش ثبت"
              value={mode}
              disabled={Boolean(attempt)}
              onChange={(event) => {
                setMode(event.target.value === 'count' ? 'count' : 'delta');
                setInput('');
                setSubmitted(false);
              }}
            >
              <MenuItem value="count">ثبت تعداد شمارش‌شده</MenuItem>
              <MenuItem value="delta">ثبت افزایش یا کاهش</MenuItem>
            </TextField>

            {mode === 'delta' && (
              <Stack direction="row" spacing={1} role="group" aria-label="جهت تغییر موجودی">
                <Button
                  variant={deltaSign === 'plus' ? 'contained' : 'outlined'}
                  color="success"
                  size="small"
                  onClick={() => setDeltaSign('plus')}
                >
                  افزایش موجودی (+)
                </Button>
                <Button
                  variant={deltaSign === 'minus' ? 'contained' : 'outlined'}
                  color="error"
                  size="small"
                  onClick={() => setDeltaSign('minus')}
                >
                  کاهش موجودی (-)
                </Button>
              </Stack>
            )}

            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Button
                variant="outlined"
                size="small"
                sx={{ minWidth: 44, height: 48, fontWeight: 700 }}
                onClick={() => {
                  const raw = input
                    .trim()
                    .replace(/[۰-۹٠-٩]/g, (c) =>
                      String(
                        '۰۱۲۳۴۵۶۷۸۹'.includes(c)
                          ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)
                          : '٠١٢٣٤٥٦٧٨٩'.indexOf(c),
                      ),
                    );
                  const cur =
                    parseInt(raw || (mode === 'count' ? String(stock.data.onHand) : '0'), 10) || 0;
                  if (mode === 'count') {
                    if (cur > 0) setInput(String(cur - 1));
                  } else {
                    setInput(String(Math.max(0, cur - 1)));
                  }
                }}
                title="کاهش یک واحد"
              >
                - ۱
              </Button>
              <TextField
                sx={{ flex: 1 }}
                label={
                  mode === 'count'
                    ? 'تعداد فیزیکی شمارش‌شده'
                    : deltaSign === 'minus'
                      ? 'تعداد کاهش از انبار'
                      : 'تعداد افزایش به انبار'
                }
                value={input}
                required
                disabled={Boolean(attempt)}
                onChange={(event) => setInput(event.target.value)}
                error={Boolean(inputError || (submitted && !input.trim()))}
                helperText={
                  inputError ||
                  (submitted && !input.trim()
                    ? 'تعداد را وارد کنید.'
                    : mode === 'count'
                      ? 'تعداد کل واحدهای فیزیکی موجود در انبار.'
                      : deltaSign === 'minus'
                        ? 'تعداد واحدهایی که از موجودی فیزیکی کسر می‌شود.'
                        : 'تعداد واحدهایی که به موجودی فیزیکی اضافه می‌شود.')
                }
                slotProps={{
                  htmlInput: { inputMode: 'numeric', maxLength: 12 },
                }}
              />
              <Button
                variant="outlined"
                size="small"
                sx={{ minWidth: 44, height: 48, fontWeight: 700 }}
                onClick={() => {
                  const raw = input
                    .trim()
                    .replace(/[۰-۹٠-٩]/g, (c) =>
                      String(
                        '۰۱۲۳۴۵۶۷۸۹'.includes(c)
                          ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)
                          : '٠١٢٣٤٥٦٧٨٩'.indexOf(c),
                      ),
                    );
                  const cur =
                    parseInt(raw || (mode === 'count' ? String(stock.data.onHand) : '0'), 10) || 0;
                  setInput(String(cur + 1));
                }}
                title="افزایش یک واحد"
              >
                + ۱
              </Button>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'center' }}>
              {[5, 10, 50].map((step) => (
                <Button
                  key={step}
                  size="small"
                  variant="text"
                  sx={{ fontSize: 12, px: 1 }}
                  onClick={() => {
                    const raw = input
                      .trim()
                      .replace(/[۰-۹٠-٩]/g, (c) =>
                        String(
                          '۰۱۲۳۴۵۶۷۸۹'.includes(c)
                            ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)
                            : '٠١٢٣٤٥٦٧٨٩'.indexOf(c),
                        ),
                      );
                    const cur =
                      parseInt(raw || (mode === 'count' ? String(stock.data.onHand) : '0'), 10) ||
                      0;
                    setInput(String(cur + step));
                  }}
                >
                  +{step}
                </Button>
              ))}
            </Stack>

            {mode === 'delta' && (
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ flexWrap: 'wrap', alignItems: 'center' }}
              >
                <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>انتخاب سریع:</span>
                {[1, 5, 10, 20].map((step) => (
                  <Chip
                    key={step}
                    size="small"
                    label={`${deltaSign === 'minus' ? '-' : '+'}${number.format(step)} واحد`}
                    onClick={() => setInput(String(step))}
                    variant="outlined"
                  />
                ))}
              </Stack>
            )}
            <TextField
              label="دلیل ثبت در گردش انبار"
              value={reason}
              required
              multiline
              minRows={2}
              disabled={Boolean(attempt)}
              onChange={(event) => setReason(event.target.value)}
              error={needsReason}
              helperText={needsReason ? 'دلیل ثبت را وارد کنید.' : undefined}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            {preview && (
              <Alert
                severity={unchanged ? 'info' : preview.delta < 0 ? 'warning' : 'success'}
                icon={<ClipboardList size={20} />}
              >
                {unchanged
                  ? 'شمارش با موجودی فیزیکی برابر است.'
                  : `اختلاف ${signed.format(preview.delta)} · فیزیکی پس از ثبت ${number.format(preview.onHand)} · آزاد پس از ثبت ${number.format(preview.available)}`}
              </Alert>
            )}
            <ErrorBox error={mutation.error} />
            {attempt && mutation.error && (
              <Alert severity="warning">
                نتیجه هنوز قطعی نیست. «تلاش دوباره» همین ثبت را پیگیری می‌کند؛ اگر پنجره را بستید،
                پیش از ثبت تازه گردش این تنوع را بررسی کنید.
              </Alert>
            )}
            {conflict && (
              <Alert severity="warning">
                موجودی در این فاصله تغییر کرده است. مانده را تازه کنید و اختلاف جدید را دوباره بررسی
                کنید.
              </Alert>
            )}
            <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                type="submit"
                disabled={mutation.isPending || stock.isFetching || conflict || unchanged}
              >
                {mutation.isPending ? 'در حال ثبت…' : attempt ? 'تلاش دوباره' : 'ثبت گردش موجودی'}
              </Button>
              <Button
                disabled={Boolean(attempt) || stock.isFetching}
                onClick={async () => {
                  const next = await stock.refetch();
                  if (!next.isError) mutation.reset();
                }}
              >
                دریافت ماندهٔ تازه
              </Button>
              <Button disabled={mutation.isPending} onClick={onClose}>
                بستن
              </Button>
            </Stack>
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
}
