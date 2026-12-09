import { upsertCategoryTemplate } from '../../features/catalog/template-library';
import { TemplateCategories } from '../../features/catalog/template-categories';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '../../api/api';
import { Busy, ErrorBox } from '../../components/ui';
import {
  WorkspaceDataTable,
  type WorkspaceColumn,
  type WorkspaceSort,
} from '../../components/tables/workspace-data-table';
import { adminListMatches, compareAdminListValues } from '../../utils/admin-list-text';
import {
  warrantyLibrarySchema,
  warrantyTemplateLimit,
  warrantyTemplatesPath,
  warrantyTemplatesQuery,
  type WarrantyTemplate,
} from '../../features/catalog/warranty-templates';
import type { Catalog } from '../../types/types';

type WarrantyColumn = 'nameFa' | 'nameEn' | 'details' | 'categories' | 'defaults' | 'actions';
const pages = [10, 25, 50] as const;

interface WarrantyRow extends WarrantyTemplate {
  categoriesText: string;
  defaultsText: string;
}

export function WarrantiesPage({ catalog, writable }: { catalog?: Catalog; writable: boolean }) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: warrantyTemplatesQuery,
    queryFn: async ({ signal }) =>
      warrantyLibrarySchema.parse(await api(warrantyTemplatesPath, { signal })),
  });

  const [editingItem, setEditingItem] = useState<WarrantyTemplate | null | undefined>();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<WorkspaceSort<WarrantyColumn>>({
    key: 'nameFa',
    direction: 'asc',
  });
  const [hidden, setHidden] = useState<Set<WarrantyColumn>>(() => new Set());
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const categoriesMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of catalog?.categories ?? []) {
      const name = c.translations.find((t) => t.locale === 'fa')?.name || c.slug;
      map.set(c.id, name);
    }
    return map;
  }, [catalog]);

  const items = useMemo(() => query.data?.items ?? [], [query.data]);

  const saveMutation = useMutation({
    mutationFn: (newItems: WarrantyTemplate[]) =>
      api(warrantyTemplatesPath, {
        method: 'PUT',
        body: JSON.stringify({ version: query.data?.version ?? null, items: newItems }),
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: warrantyTemplatesQuery });
      setEditingItem(undefined);
      setDeletingId(null);
    },
  });

  const rows: WarrantyRow[] = useMemo(() => {
    return items.map((item) => ({
      ...item,
      categoriesText: item.categoryIds.map((id) => categoriesMap.get(id) || id).join('، '),
      defaultsText: item.defaultCategoryIds.map((id) => categoriesMap.get(id) || id).join('، '),
    }));
  }, [items, categoriesMap]);

  const filtered = useMemo(() => {
    return rows
      .filter((row) =>
        adminListMatches(
          [
            row.nameFa,
            row.nameEn,
            row.detailsFa,
            row.detailsEn,
            row.categoriesText,
            row.defaultsText,
          ],
          search,
        ),
      )
      .sort((a, b) => {
        const key = sort.key;
        let diff = 0;
        if (key === 'nameFa') diff = compareAdminListValues(a.nameFa, b.nameFa);
        else if (key === 'nameEn') diff = compareAdminListValues(a.nameEn, b.nameEn);
        else if (key === 'details') diff = compareAdminListValues(a.detailsFa, b.detailsFa);
        else if (key === 'categories')
          diff = compareAdminListValues(a.categoriesText, b.categoriesText);
        else if (key === 'defaults') diff = compareAdminListValues(a.defaultsText, b.defaultsText);
        return (sort.direction === 'asc' ? 1 : -1) * diff || compareAdminListValues(a.id, b.id);
      });
  }, [rows, search, sort]);

  const currentPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));

  const columns: WorkspaceColumn<WarrantyRow, WarrantyColumn>[] = [
    {
      key: 'nameFa',
      label: 'عنوان فارسی',
      type: 'text',
      sortable: true,
      sticky: 'start',
      width: 200,
      mobilePriority: 'primary',
      formatter: (row) => <strong>{row.nameFa}</strong>,
    },
    {
      key: 'nameEn',
      label: 'عنوان انگلیسی',
      type: 'text',
      sortable: true,
      width: 170,
      formatter: (row) => row.nameEn || <span className="muted">—</span>,
    },
    {
      key: 'details',
      label: 'شرایط و جزئیات',
      type: 'text',
      width: 250,
      formatter: (row) => (
        <span style={{ whiteSpace: 'pre-line', fontSize: '0.85rem' }}>
          {row.detailsFa || row.detailsEn || <span className="muted">—</span>}
        </span>
      ),
    },
    {
      key: 'categories',
      label: 'دسته‌های مرتبط',
      type: 'text',
      width: 220,
      formatter: (row) => (
        <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
          {row.categoryIds.map((id) => (
            <Chip key={id} size="small" variant="outlined" label={categoriesMap.get(id) || id} />
          ))}
        </Stack>
      ),
    },
    {
      key: 'defaults',
      label: 'پیش‌فرض دسته‌ها',
      type: 'text',
      width: 180,
      formatter: (row) =>
        row.defaultCategoryIds.length ? (
          <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
            {row.defaultCategoryIds.map((id) => (
              <Chip
                key={id}
                size="small"
                color="primary"
                variant="filled"
                label={categoriesMap.get(id) || id}
              />
            ))}
          </Stack>
        ) : (
          <span className="muted">—</span>
        ),
    },
    {
      key: 'actions',
      label: 'عملیات',
      type: 'custom',
      width: 176,
      sticky: 'end',
      formatter: (row) => (
        <Stack direction="row" spacing={1}>
          {writable && (
            <>
              <Button
                size="small"
                variant="outlined"
                color="primary"
                startIcon={<Pencil size={14} />}
                onClick={() => setEditingItem(items.find((item) => item.id === row.id))}
              >
                ویرایش
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="error"
                onClick={() => setDeletingId(row.id)}
              >
                <Trash2 size={14} />
              </Button>
            </>
          )}
        </Stack>
      ),
    },
  ];

  function handleSave(template: WarrantyTemplate) {
    const nextItems = upsertCategoryTemplate(items, template);
    saveMutation.mutate(nextItems);
  }

  function handleDelete(id: string) {
    const nextItems = items.filter((i) => i.id !== id);
    saveMutation.mutate(nextItems);
  }

  return (
    <section className="panel catalog-meta">
      <div className="section-heading catalog-meta-heading">
        <div className="catalog-meta-heading-label">
          <span className="catalog-meta-icon" data-kind="warranty">
            <ShieldCheck size={24} aria-hidden="true" />
          </span>
          <div>
            <h2>الگوهای گارانتی</h2>
            <p>تعریف و مدیریت الگوهای گارانتی کالاها، انتساب به دسته‌بندی‌ها و گارانتی پیش‌فرض.</p>
          </div>
        </div>
        {writable && (
          <Button
            variant="contained"
            startIcon={<Plus size={18} />}
            disabled={!query.data || !catalog || items.length >= warrantyTemplateLimit}
            onClick={() =>
              setEditingItem({
                id: crypto.randomUUID().replace(/-/g, ''),
                nameFa: '',
                nameEn: '',
                detailsFa: '',
                detailsEn: '',
                categoryIds: [],
                defaultCategoryIds: [],
              })
            }
          >
            افزودن الگوی گارانتی
          </Button>
        )}
      </div>

      {query.isPending && <Busy />}
      <ErrorBox error={query.error || saveMutation.error} />

      <WorkspaceDataTable
        label="جدول الگوهای گارانتی"
        itemLabel="الگوی گارانتی"
        columns={columns}
        items={filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize)}
        getRowId={(row) => row.id}
        total={filtered.length}
        page={currentPage}
        pageSize={pageSize}
        pageSizes={pages}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(0);
        }}
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(0);
        }}
        searchLabel="جست‌وجوی الگوهای گارانتی"
        searchPlaceholder="نام یا شرایط گارانتی"
        sort={sort}
        onSortChange={(value) => {
          setSort(value);
          setPage(0);
        }}
        hiddenColumns={hidden}
        onHiddenColumnsChange={setHidden}
      />

      {editingItem && (
        <WarrantyDialog
          item={editingItem}
          categories={catalog?.categories ?? []}
          existingDefaults={items
            .filter((i) => i.id !== editingItem.id)
            .flatMap((i) => i.defaultCategoryIds)}
          busy={saveMutation.isPending}
          serverError={saveMutation.error}
          onClose={() => setEditingItem(undefined)}
          onSave={handleSave}
        />
      )}

      {deletingId && (
        <Dialog open onClose={() => !saveMutation.isPending && setDeletingId(null)}>
          <DialogTitle>حذف الگوی گارانتی</DialogTitle>
          <DialogContent dividers>
            <p>
              آیا از حذف این الگوی گارانتی اطمینان دارید؟ کالاهایی که قبلاً این متن را ذخیره
              کرده‌اند تحت تأثیر قرار نمی‌گیرند.
            </p>
            <ErrorBox error={saveMutation.error} />
          </DialogContent>
          <DialogActions>
            <Button disabled={saveMutation.isPending} onClick={() => setDeletingId(null)}>
              انصراف
            </Button>
            <Button
              color="error"
              variant="contained"
              disabled={saveMutation.isPending}
              onClick={() => handleDelete(deletingId)}
            >
              {saveMutation.isPending ? 'در حال حذف…' : 'حذف قطعی'}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </section>
  );
}

function WarrantyDialog({
  item,
  categories,
  existingDefaults,
  busy,
  serverError,
  onClose,
  onSave,
}: {
  item: WarrantyTemplate;
  categories: Catalog['categories'];
  existingDefaults: string[];
  busy: boolean;
  serverError?: unknown;
  onClose: () => void;
  onSave: (template: WarrantyTemplate) => void;
}) {
  const [value, setValue] = useState<WarrantyTemplate>(item);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.nameFa.trim()) {
      setError('نام فارسی گارانتی الزامی است.');
      return;
    }
    if (value.categoryIds.length === 0) {
      setError('حداقل یک دسته‌بندی باید برای این گارانتی انتخاب شود.');
      return;
    }
    setError(null);
    const normalized = {
      ...value,
      nameFa: value.nameFa.trim(),
      nameEn: value.nameEn.trim(),
      detailsFa: value.detailsFa.trim(),
      detailsEn: value.detailsEn.trim(),
    };
    if (!warrantyLibrarySchema.safeParse({ version: null, items: [normalized] }).success) {
      setError('عنوان، طول شرایط و دسته‌های انتخاب‌شده را بررسی کنید.');
      return;
    }
    onSave(normalized);
  }

  return (
    <Dialog open fullWidth maxWidth="md" onClose={() => !busy && onClose()}>
      <DialogTitle>
        {item.nameFa ? `ویرایش گارانتی: ${item.nameFa}` : 'افزودن الگوی گارانتی جدید'}
      </DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent dividers>
          <ErrorBox error={serverError} />
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <fieldset disabled={busy} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
            <Stack spacing={2.5}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
                  gap: '16px',
                }}
              >
                <TextField
                  required
                  label="نام فارسی گارانتی"
                  value={value.nameFa}
                  onChange={(e) => setValue({ ...value, nameFa: e.target.value })}
                  placeholder="مثلاً: ۱۸ ماه گارانتی شرکتی سایمان"
                />
                <TextField
                  label="نام انگلیسی گارانتی"
                  value={value.nameEn}
                  onChange={(e) => setValue({ ...value, nameEn: e.target.value })}
                  placeholder="e.g. 18-Month Sayman Official Warranty"
                  dir="ltr"
                />
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
                  gap: '16px',
                }}
              >
                <TextField
                  multiline
                  minRows={3}
                  label="جزئیات و شرایط فارسی"
                  value={value.detailsFa}
                  onChange={(e) => setValue({ ...value, detailsFa: e.target.value })}
                  placeholder="توضیحات پوشش، شرایط تعویض، کسری‌ها و..."
                />
                <TextField
                  multiline
                  minRows={3}
                  label="جزئیات و شرایط انگلیسی"
                  value={value.detailsEn}
                  onChange={(e) => setValue({ ...value, detailsEn: e.target.value })}
                  dir="ltr"
                />
              </div>

              <TemplateCategories
                categories={categories}
                categoryIds={value.categoryIds}
                defaultCategoryIds={value.defaultCategoryIds}
                existingDefaults={existingDefaults}
                disabled={busy}
                onChange={(patch) => setValue({ ...value, ...patch })}
              />
            </Stack>
          </fieldset>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>
            انصراف
          </Button>
          <Button type="submit" variant="contained" disabled={busy}>
            {busy ? 'در حال ذخیره…' : 'ذخیره الگو'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
