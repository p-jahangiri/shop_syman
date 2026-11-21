import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';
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

export function WarrantiesPage({
  catalog,
  writable,
}: {
  catalog?: Catalog;
  writable: boolean;
}) {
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

  const items = query.data?.items ?? [];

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
          [row.nameFa, row.nameEn, row.detailsFa, row.detailsEn, row.categoriesText, row.defaultsText],
          search,
        ),
      )
      .sort((a, b) => {
        const key = sort.key;
        let diff = 0;
        if (key === 'nameFa') diff = compareAdminListValues(a.nameFa, b.nameFa);
        else if (key === 'nameEn') diff = compareAdminListValues(a.nameEn, b.nameEn);
        else if (key === 'details') diff = compareAdminListValues(a.detailsFa, b.detailsFa);
        else if (key === 'categories') diff = compareAdminListValues(a.categoriesText, b.categoriesText);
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
      width: 110,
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
                onClick={() => setEditingItem(row)}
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
    let nextItems: WarrantyTemplate[];
    if (editingItem && editingItem.id) {
      nextItems = items.map((i) => (i.id === template.id ? template : i));
    } else {
      nextItems = [...items, template];
    }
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
            disabled={items.length >= warrantyTemplateLimit}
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
          onClose={() => setEditingItem(undefined)}
          onSave={handleSave}
        />
      )}

      {deletingId && (
        <Dialog open onClose={() => !saveMutation.isPending && setDeletingId(null)}>
          <DialogTitle>حذف الگوی گارانتی</DialogTitle>
          <DialogContent dividers>
            <p>آیا از حذف این الگوی گارانتی اطمینان دارید؟ کالاهایی که قبلاً این متن را ذخیره کرده‌اند تحت تأثیر قرار نمی‌گیرند.</p>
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
  onClose,
  onSave,
}: {
  item: WarrantyTemplate;
  categories: Catalog['categories'];
  existingDefaults: string[];
  busy: boolean;
  onClose: () => void;
  onSave: (template: WarrantyTemplate) => void;
}) {
  const [value, setValue] = useState<WarrantyTemplate>(item);
  const [error, setError] = useState<string | null>(null);

  function toggleCategory(catId: string, checked: boolean) {
    const nextCategoryIds = checked
      ? [...value.categoryIds, catId]
      : value.categoryIds.filter((id) => id !== catId);
    const nextDefaults = value.defaultCategoryIds.filter((id) => nextCategoryIds.includes(id));
    setValue({ ...value, categoryIds: nextCategoryIds, defaultCategoryIds: nextDefaults });
  }

  function toggleDefault(catId: string, checked: boolean) {
    const nextDefaults = checked
      ? [...value.defaultCategoryIds, catId]
      : value.defaultCategoryIds.filter((id) => id !== catId);
    setValue({ ...value, defaultCategoryIds: nextDefaults });
  }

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
    onSave({
      ...value,
      nameFa: value.nameFa.trim(),
      nameEn: value.nameEn.trim(),
      detailsFa: value.detailsFa.trim(),
      detailsEn: value.detailsEn.trim(),
    });
  }

  return (
    <Dialog open fullWidth maxWidth="md" onClose={onClose}>
      <DialogTitle>{item.nameFa ? `ویرایش گارانتی: ${item.nameFa}` : 'افزودن الگوی گارانتی جدید'}</DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent dividers>
          {error && <p className="error" role="alert">{error}</p>}
          <Stack spacing={2.5}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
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

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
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

            <div>
              <h4 style={{ margin: '8px 0' }}>دسته‌های مرتبط و گارانتی پیش‌فرض</h4>
              <p className="muted" style={{ fontSize: '0.85rem', marginBottom: '12px' }}>
                دسته‌هایی که این گارانتی برای آن‌ها فعال است را تیک بزنید. می‌توانید برای هر دسته تعیین کنید این گارانتی پیش‌فرض آن دسته باشد.
              </p>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                  gap: '8px',
                  maxHeight: '260px',
                  overflowY: 'auto',
                  border: '1px solid var(--border)',
                  padding: '12px',
                  borderRadius: '8px',
                }}
              >
                {categories.map((cat) => {
                  const title = cat.translations.find((t) => t.locale === 'fa')?.name || cat.slug;
                  const isSelected = value.categoryIds.includes(cat.id);
                  const isDefault = value.defaultCategoryIds.includes(cat.id);
                  const isDefaultElsewhere = existingDefaults.includes(cat.id);

                  return (
                    <div
                      key={cat.id}
                      style={{
                        padding: '6px 8px',
                        border: '1px solid var(--border-light, #eee)',
                        borderRadius: '6px',
                        backgroundColor: isSelected ? 'var(--highlight, #f0f7ff)' : 'transparent',
                      }}
                    >
                      <FormControlLabel
                        control={
                          <Checkbox
                            size="small"
                            checked={isSelected}
                            onChange={(e) => toggleCategory(cat.id, e.target.checked)}
                          />
                        }
                        label={<span style={{ fontSize: '0.9rem' }}>{title}</span>}
                      />
                      {isSelected && (
                        <div style={{ marginRight: '24px' }}>
                          <FormControlLabel
                            control={
                              <Checkbox
                                size="small"
                                color="primary"
                                checked={isDefault}
                                disabled={isDefaultElsewhere && !isDefault}
                                onChange={(e) => toggleDefault(cat.id, e.target.checked)}
                              />
                            }
                            label={
                              <span style={{ fontSize: '0.78rem', color: isDefault ? 'var(--primary)' : 'inherit' }}>
                                پیش‌فرض دسته {isDefaultElsewhere && !isDefault ? '(دارد)' : ''}
                              </span>
                            }
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </Stack>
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
