import { useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import { Icon } from '@iconify/react';
import { Plus, Trash2 } from 'lucide-react';
import { adminListMatches } from '../../utils/admin-list-text';
import { api, ApiError } from '../../api/api';
import { useSave } from '../../components/forms/forms';
import { ImageEditor } from '../media/media';
import { normalizedDigits } from '../catalog/product-editor-model';
import { ErrorBox } from '../../components/ui';
import type {
  AttributeDefinition,
  Brand,
  Catalog,
  Category,
  CategoryAttribute,
  Translation,
} from '../../types/types';
import {
  attributeTypeLabels,
  categoryParentOptions,
  hasOptions,
  metadataIdentifierError,
  metadataName,
  metadataOptions,
  metadataTranslations,
  type MetadataKind,
} from './catalog-metadata-model';

type SaveState = ReturnType<typeof useSave>;
const number = new Intl.NumberFormat('fa-IR');
const blankRule = (attributeId: string, sortOrder: number): CategoryAttribute => ({
  attributeId,
  sortOrder,
  groupName: 'مشخصات کلی',
  isRequired: false,
  isFilterable: true,
  isComparable: true,
  showInSpecs: true,
  isVariantAxis: false,
});
const standardAttributeGroups = [
  'مشخصات کلی',
  'صفحه‌نمایش',
  'پردازنده و سخت‌افزار',
  'حافظه و رم',
  'دوربین',
  'باتری و شارژدهی',
  'صدا و بلندگو',
  'ارتباطات و اتصالات',
  'طراحی و بدنه',
  'سایر مشخصات',
] as const;
const ruleOptions = [
  ['isRequired', 'اجباری'],
  ['isFilterable', 'فیلتر فروشگاه'],
  ['isComparable', 'مقایسه'],
  ['showInSpecs', 'نمایش در مشخصات'],
  ['isVariantAxis', 'محور تنوع'],
] as const;
const iconCategories = [
  {
    category: 'گوشی، تبلت و سیم‌کارت',
    icons: [
      ['solar:smartphone-2-outline', 'گوشی'],
      ['solar:smartphone-update-outline', 'موبایل'],
      ['solar:tablet-outline', 'تبلت'],
      ['solar:sim-card-minimalistic-outline', 'سیم‌کارت'],
      ['solar:accumulator-outline', 'باتری و شارژ'],
      ['solar:case-outline', 'قاب گوشی'],
    ],
  },
  {
    category: 'لپ‌تاپ و کامپیوتر',
    icons: [
      ['solar:laptop-minimalistic-outline', 'لپ‌تاپ'],
      ['solar:monitor-outline', 'مانیتور'],
      ['solar:cpu-outline', 'پردازنده'],
      ['solar:keyboard-outline', 'کیبورد'],
      ['solar:mouse-outline', 'ماوس'],
      ['solar:printer-minimalistic-outline', 'چاپگر'],
      ['solar:server-minimalistic-outline', 'سرور'],
      ['solar:hard-drive-outline', 'حافظه و SSD'],
    ],
  },
  {
    category: 'صوتی و تصویری',
    icons: [
      ['solar:headphones-round-sound-outline', 'هدفون'],
      ['solar:speaker-minimalistic-outline', 'اسپیکر'],
      ['solar:videocamera-record-outline', 'ویدیو'],
      ['solar:camera-outline', 'دوربین'],
      ['solar:tv-outline', 'تلویزیون'],
      ['solar:microphone-3-outline', 'میکروفون'],
    ],
  },
  {
    category: 'گیمینگ و بازی',
    icons: [
      ['solar:gamepad-outline', 'دسته بازی'],
      ['solar:gamepad-minimalistic-outline', 'کنسول'],
      ['solar:joystick-minimalistic-outline', 'جوستیک'],
    ],
  },
  {
    category: 'گجت و ساعت هوشمند',
    icons: [
      ['solar:watch-square-outline', 'ساعت مربع'],
      ['solar:watch-round-outline', 'ساعت گرد'],
      ['solar:health-outline', 'سلامت'],
    ],
  },
  {
    category: 'لوازم جانبی و ابزار',
    icons: [
      ['solar:usb-circle-outline', 'کابل'],
      ['solar:plug-circle-outline', 'آداپتور'],
      ['solar:bag-4-outline', 'کیف'],
      ['solar:box-minimalistic-outline', 'بسته‌بندی'],
      ['solar:wi-fi-router-minimalistic-outline', 'مودم'],
      ['solar:shield-check-outline', 'گارانتی'],
      ['solar:smart-home-outline', 'خانه هوشمند'],
      ['solar:wrench-outline', 'ابزار'],
    ],
  },
] as const;
const unitChoices = [
  ['', 'بدون واحد'],
  ['GB', 'گیگابایت (GB)'],
  ['TB', 'ترابایت (TB)'],
  ['MB', 'مگابایت (MB)'],
  ['mAh', 'میلی‌آمپرساعت (mAh)'],
  ['Hz', 'هرتز (Hz)'],
  ['W', 'وات (W)'],
  ['V', 'ولت (V)'],
  ['mm', 'میلی‌متر (mm)'],
  ['cm', 'سانتی‌متر (cm)'],
  ['inch', 'اینچ'],
  ['g', 'گرم (g)'],
  ['kg', 'کیلوگرم (kg)'],
  ['%', 'درصد (%)'],
] as const;

function MetadataForm({
  title,
  onClose,
  onSave,
  mutation,
  busy = false,
  danger,
  maxWidth = 'lg',
  children,
}: {
  title: string;
  onClose: () => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  mutation: SaveState;
  busy?: boolean;
  danger?: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | false;
  children: ReactNode;
}) {
  const titleId = useId(),
    formId = useId();
  const blocked = mutation.isPending || busy;
  return (
    <Dialog
      open
      fullWidth
      maxWidth={maxWidth}
      aria-labelledby={titleId}
      onClose={(_, reason) => {
        if (!blocked && reason === 'escapeKeyDown') onClose();
      }}
    >
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent dividers>
        <form id={formId} className="catalog-meta-form" noValidate onSubmit={onSave}>
          <ErrorBox error={mutation.error} />
          <fieldset disabled={blocked} className="catalog-meta-fields">
            {children}
          </fieldset>
        </form>
      </DialogContent>
      <DialogActions>
        {danger}
        <span style={{ flex: 1 }} />
        <Button onClick={onClose} disabled={blocked}>
          انصراف
        </Button>
        <Button type="submit" form={formId} variant="contained" disabled={blocked}>
          {mutation.isPending ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
function DeleteMetadataButton({
  kind,
  item,
  onClose,
}: {
  kind: 'categories' | 'attributes';
  item: Category | AttributeDefinition;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const mutation = useMutation({
    mutationFn: () =>
      api<void>(
        '/admin/' +
          kind +
          '/' +
          encodeURIComponent(item.id) +
          '?version=' +
          encodeURIComponent(item.version),
        { method: 'DELETE' },
      ),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['admin'] });
      onClose();
    },
  });
  const title = kind === 'categories' ? 'دسته' : 'ویژگی';
  return (
    <>
      <Button color="error" disabled={mutation.isPending} onClick={() => setConfirming(true)}>
        حذف {title}
      </Button>
      <Dialog open={confirming} onClose={() => !mutation.isPending && setConfirming(false)}>
        <DialogTitle>حذف {title}</DialogTitle>
        <DialogContent dividers>
          <p>
            حذف فقط وقتی انجام می‌شود که این {title} در جای دیگری استفاده نشده باشد. اگر استفاده‌ای
            وجود داشته باشد، تعداد کالا، تنوع یا دستهٔ وابسته نشان داده می‌شود و چیزی حذف نمی‌شود.
          </p>
          <ErrorBox error={mutation.error} />
        </DialogContent>
        <DialogActions>
          <Button disabled={mutation.isPending} onClick={() => setConfirming(false)}>
            انصراف
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'در حال بررسی…' : 'حذف قطعی'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
function invalid(form: HTMLFormElement) {
  requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
}
const requiredText = (value: string, limit: number) =>
  !value.trim()
    ? 'این فیلد الزامی است.'
    : value.length > limit
      ? 'حداکثر ' + number.format(limit) + ' نویسه وارد کنید.'
      : undefined;
function codeError(error: unknown, ...codes: string[]) {
  return error instanceof ApiError && codes.includes(error.code) ? error.message : undefined;
}

function Titles({
  values,
  onChange,
  submitted,
  description = false,
}: {
  values: Translation[];
  onChange: (values: Translation[]) => void;
  submitted: boolean;
  description?: boolean;
}) {
  return (
    <div className="catalog-meta-form-grid">
      {values.map((tr) => {
        const patch = (fields: Partial<Translation>) =>
          onChange(values.map((v) => (v.locale === tr.locale ? { ...v, ...fields } : v)));
        const nameError = submitted ? requiredText(tr.name, 250) : undefined;
        const descError =
          submitted && tr.description.length > 8000 ? 'حداکثر ۸٬۰۰۰ نویسه وارد کنید.' : undefined;
        return (
          <Stack key={tr.locale} spacing={1.5}>
            <TextField
              required
              label={tr.locale === 'fa' ? 'عنوان فارسی' : 'عنوان انگلیسی'}
              value={tr.name}
              onChange={(event) => patch({ name: event.target.value })}
              error={Boolean(nameError)}
              helperText={nameError}
              slotProps={{ htmlInput: { dir: tr.locale === 'en' ? 'ltr' : 'rtl', maxLength: 250 } }}
            />
            {description && (
              <TextField
                label={tr.locale === 'fa' ? 'توضیحات فارسی' : 'توضیحات انگلیسی'}
                multiline
                minRows={2}
                value={tr.description}
                onChange={(event) => patch({ description: event.target.value })}
                error={Boolean(descError)}
                helperText={descError}
                slotProps={{
                  htmlInput: { dir: tr.locale === 'en' ? 'ltr' : 'rtl', maxLength: 8000 },
                }}
              />
            )}
          </Stack>
        );
      })}
    </div>
  );
}
const validTitles = (values: Translation[]) =>
  values.every((tr) => !requiredText(tr.name, 250) && tr.description.length <= 8000);

function Identifier({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <TextField
      required
      label={label}
      value={value}
      error={Boolean(error)}
      helperText={error ?? 'حروف کوچک انگلیسی، عدد و خط تیره؛ حداکثر ۱۵۰ نویسه.'}
      placeholder="مثال: battery-capacity"
      onChange={(event) =>
        onChange(
          event.target.value
            .toLowerCase()
            .replace(/[\s_]+/g, '-')
            .replace(/[^a-z0-9-]/g, ''),
        )
      }
      slotProps={{ htmlInput: { dir: 'ltr', maxLength: 150 } }}
    />
  );
}
function Active({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <FormControlLabel
      control={<Switch checked={checked} onChange={(_, next) => onChange(next)} />}
      label={label}
    />
  );
}

function BrandForm({
  item,
  data,
  title,
  onClose,
}: {
  item?: Brand;
  data: Catalog;
  title: string;
  onClose: () => void;
}) {
  const [upload, setUpload] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [value, set] = useState(() => ({
    name: item?.name ?? '',
    returnPolicyFa: item?.returnPolicyFa ?? '',
    returnPolicyEn: item?.returnPolicyEn ?? '',
    slug: item?.slug ?? '',
    logoUrl: item?.logoUrl ?? '',
    isActive: item?.isActive ?? true,
    version: item?.version,
  }));
  const mutation = useSave(
    '/admin/brands' + (item ? '/' + encodeURIComponent(item.id) : ''),
    onClose,
  );
  const nameError = requiredText(value.name, 120);
  const slugError = metadataIdentifierError(
    value.slug.trim(),
    !data.brands.some((b) => b.id !== item?.id && b.slug === value.slug.trim()),
  );
  return (
    <MetadataForm
      title={title}
      onClose={onClose}
      busy={upload}
      mutation={mutation}
      onSave={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (nameError || slugError) {
          invalid(event.currentTarget);
          return;
        }
        if (!mutation.isPending && !upload)
          mutation.mutate({
            ...value,
            name: value.name.trim(),
            slug: value.slug.trim(),
            returnPolicyFa: value.returnPolicyFa.trim(),
            returnPolicyEn: value.returnPolicyEn.trim(),
          });
      }}
    >
      <div className="catalog-meta-form-grid">
        <TextField
          required
          label="نام برند"
          value={value.name}
          error={Boolean(submitted && nameError)}
          helperText={submitted ? nameError : undefined}
          onChange={(event) => set({ ...value, name: event.target.value })}
          slotProps={{ htmlInput: { maxLength: 120 } }}
        />
        <Identifier
          label="نشانی برند"
          value={value.slug}
          onChange={(slug) => set({ ...value, slug })}
          error={(submitted ? slugError : undefined) ?? codeError(mutation.error, 'invalid_slug')}
        />
      </div>
      <div className="catalog-meta-form-grid">
        <TextField
          label="شرایط مرجوعی برند (فارسی)"
          multiline
          minRows={3}
          value={value.returnPolicyFa}
          onChange={(e) => set({ ...value, returnPolicyFa: e.target.value })}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
        />
        <TextField
          label="شرایط مرجوعی برند (انگلیسی)"
          multiline
          minRows={3}
          value={value.returnPolicyEn}
          onChange={(e) => set({ ...value, returnPolicyEn: e.target.value })}
          slotProps={{ htmlInput: { maxLength: 2000, dir: 'ltr' } }}
        />
      </div>
      <Active
        label="برند فعال است"
        checked={value.isActive}
        onChange={(isActive) => set({ ...value, isActive })}
      />
      <ImageEditor
        label="لوگوی برند (اختیاری)"
        max={1}
        value={value.logoUrl ? [value.logoUrl] : []}
        onChange={(urls) => set((old) => ({ ...old, logoUrl: urls[0] ?? '' }))}
        onBusy={setUpload}
      />
    </MetadataForm>
  );
}

function QuickAttributeDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (attributeId: string, groupName: string) => void;
}) {
  const [nameFa, setNameFa] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [key, setKey] = useState('');
  const [dataType, setDataType] = useState<AttributeDefinition['dataType']>('Text');
  const [groupName, setGroupName] = useState<string>('مشخصات کلی');
  const [unit, setUnit] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>();
  const client = useQueryClient();

  const autoKey = (text: string) =>
    text
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  async function handleSave() {
    if (!nameFa.trim()) {
      setError(new Error('نام فارسی ویژگی را وارد کنید.'));
      return;
    }
    const finalKey = key.trim() || autoKey(nameEn) || 'attr-' + Date.now().toString(36);
    setSaving(true);
    setError(undefined);
    try {
      const created = await api<{ id: string }>('/admin/attributes', {
        method: 'POST',
        body: JSON.stringify({
          key: finalKey,
          dataType,
          unit: unit.trim() || null,
          translations: [
            { locale: 'fa', name: nameFa.trim() },
            { locale: 'en', name: nameEn.trim() || nameFa.trim() },
          ],
          options: [],
        }),
      });
      await client.invalidateQueries({ queryKey: ['admin', 'catalog'] });
      onCreated(created.id, groupName);
      onClose();
    } catch (e) {
      setError(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>تعریف ویژگی جدید برای دسته</DialogTitle>
      <DialogContent dividers>
        <ErrorBox error={error} />
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="نام فارسی فیلد / ویژگی *"
            value={nameFa}
            onChange={(e) => setNameFa(e.target.value)}
            placeholder="مثال: وضعیت سلامت باتری، وضعیت گرافیک، فیس‌آیدی…"
            required
          />
          <TextField
            label="نام انگلیسی (اختیاری)"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="مثال: Battery Health, GPU Status"
            slotProps={{ htmlInput: { dir: 'ltr' } }}
          />
          <TextField
            label="کلید یکتا (حروف انگلیسی، عدد و خط تیره)"
            value={key}
            placeholder="در صورت خالی بودن خودکار ساخته می‌شود"
            onChange={(e) => setKey(e.target.value)}
            slotProps={{ htmlInput: { dir: 'ltr' } }}
          />
          <TextField
            select
            label="سرشاخه مشخصات فنی"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
          >
            {standardAttributeGroups.map((grp) => (
              <MenuItem key={grp} value={grp}>
                {grp}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="نوع داده"
            value={dataType}
            onChange={(e) => setDataType(e.target.value as AttributeDefinition['dataType'])}
          >
            {Object.entries(attributeTypeLabels).map(([dt, lbl]) => (
              <MenuItem key={dt} value={dt}>
                {lbl}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="واحد اندازه‌گیری"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          >
            {unitChoices.map(([u, lbl]) => (
              <MenuItem key={u} value={u}>
                {lbl}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          انصراف
        </Button>
        <Button variant="contained" onClick={handleSave} disabled={saving}>
          {saving ? 'در حال ثبت…' : 'ایجاد و اتصال به دسته'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function CategoryIconPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (icon: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');

  const allIcons = useMemo(() => {
    const list: [string, string][] = [];
    for (const group of iconCategories) {
      for (const [icon, label] of group.icons) {
        list.push([icon, label]);
      }
    }
    return list;
  }, []);

  const filteredIcons = useMemo(() => {
    return allIcons.filter(([icon, label]) => {
      if (selectedCategory) {
        const group = iconCategories.find((g) => g.category === selectedCategory);
        if (!group?.icons.some(([i]) => i === icon)) return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return label.toLowerCase().includes(q) || icon.toLowerCase().includes(q);
      }
      return true;
    });
  }, [allIcons, selectedCategory, search]);

  const isValidIconify = !value || /^[a-z0-9-]+:[a-z0-9-]+$/.test(value.trim());

  return (
    <section className="catalog-rule-section" aria-label="آیکون دسته">
      <div className="catalog-option-heading">
        <div>
          <h3>آیکون دسته (Iconify)</h3>
          <p>آیکون در منوها، هدر و دسته‌بندی‌های سایت نمایش داده می‌شود.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {value ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 8px',
                border: '1px solid var(--border)',
                borderRadius: '6px',
              }}
            >
              <Icon icon={value} width={24} height={24} aria-hidden="true" />
              <bdi style={{ fontSize: '0.85rem' }}>{value}</bdi>
            </div>
          ) : (
            <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
              بدون آیکون
            </span>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '8px 0' }}>
        <Button
          size="small"
          type="button"
          variant={!value ? 'contained' : 'outlined'}
          onClick={() => onChange('')}
        >
          بدون آیکون
        </Button>
        <Button
          size="small"
          type="button"
          variant={selectedCategory === '' ? 'contained' : 'outlined'}
          onClick={() => setSelectedCategory('')}
        >
          همه آیکون‌ها
        </Button>
        {iconCategories.map((grp) => (
          <Button
            key={grp.category}
            size="small"
            type="button"
            variant={selectedCategory === grp.category ? 'contained' : 'outlined'}
            onClick={() => setSelectedCategory(grp.category)}
          >
            {grp.category}
          </Button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', margin: '8px 0' }}>
        <TextField
          size="small"
          label="جست‌وجوی آیکون"
          value={search}
          placeholder="مثال: گوشی، لپ‌تاپ، باتری…"
          onChange={(e) => setSearch(e.target.value)}
        />
        <TextField
          size="small"
          label="شناسهٔ Iconify دلخواه (یا انتخاب از لیست)"
          value={value}
          error={!isValidIconify}
          helperText={
            !isValidIconify
              ? 'فرمت نامعتبر است. فرمت صحیح: set:name (مانند solar:tag-bold)'
              : 'نام پکیج و آیکون'
          }
          onChange={(event) => onChange(event.target.value)}
          slotProps={{ htmlInput: { dir: 'ltr', maxLength: 120 } }}
        />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
          gap: '6px',
          maxHeight: '200px',
          overflowY: 'auto',
          padding: '8px',
          border: '1px solid var(--border)',
          borderRadius: '8px',
        }}
      >
        {filteredIcons.map(([icon, label]) => (
          <Button
            key={icon}
            size="small"
            type="button"
            variant={value === icon ? 'contained' : 'outlined'}
            startIcon={<Icon icon={icon} width={18} height={18} aria-hidden="true" />}
            onClick={() => onChange(icon)}
            sx={{ justifyContent: 'flex-start', fontSize: '0.8rem', textTransform: 'none' }}
          >
            {label}
          </Button>
        ))}
        {filteredIcons.length === 0 && (
          <div
            style={{
              gridColumn: '1 / -1',
              padding: '12px',
              textAlign: 'center',
              color: 'var(--muted)',
            }}
          >
            آیکونی با این عنوان پیدا نشد. می‌توانید شناسه دلخواه Iconify را در کادر بالا وارد کنید.
          </div>
        )}
      </div>
    </section>
  );
}

function CategoryRules({
  attributes,
  rules,
  onChange,
}: {
  attributes: AttributeDefinition[];
  rules: CategoryAttribute[];
  onChange: (rules: CategoryAttribute[]) => void;
}) {
  const [search, setSearch] = useState('');
  const [linkedOnly, setLinkedOnly] = useState(false);
  const [groupFilter, setGroupFilter] = useState('');
  const [createAttrOpen, setCreateAttrOpen] = useState(false);
  const indexed = new Map(rules.map((rule) => [rule.attributeId, rule]));
  const nextOrder = Math.max(-1, ...rules.map((rule) => rule.sortOrder)) + 1;

  function moveRule(attributeId: string, delta: number) {
    const sorted = [...rules].sort((a, b) => a.sortOrder - b.sortOrder);
    const index = sorted.findIndex((r) => r.attributeId === attributeId);
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= sorted.length) return;
    const tempOrder = sorted[index].sortOrder;
    sorted[index] = { ...sorted[index], sortOrder: sorted[targetIndex].sortOrder };
    sorted[targetIndex] = { ...sorted[targetIndex], sortOrder: tempOrder };
    if (sorted[index].sortOrder === sorted[targetIndex].sortOrder) {
      sorted[index] = { ...sorted[index], sortOrder: index + delta };
      sorted[targetIndex] = { ...sorted[targetIndex], sortOrder: index };
    }
    onChange([...sorted]);
  }

  const sortedRules = [...rules].sort((a, b) => a.sortOrder - b.sortOrder);
  const matching = attributes
    .filter((a) => {
      const rule = indexed.get(a.id);
      if (linkedOnly && !rule) return false;
      if (groupFilter && rule?.groupName !== groupFilter) return false;
      return adminListMatches(
        [a.key, attributeTypeLabels[a.dataType], ...a.translations.map((tr) => tr.name)],
        search,
      );
    })
    .sort((a, b) => {
      const ruleA = indexed.get(a.id);
      const ruleB = indexed.get(b.id);
      if (ruleA && ruleB) return ruleA.sortOrder - ruleB.sortOrder;
      if (ruleA) return -1;
      if (ruleB) return 1;
      return 0;
    });
  return (
    <section className="catalog-rule-section" aria-label="ویژگی‌های دسته">
      <div className="catalog-option-heading">
        <div>
          <h3>ویژگی‌ها و مشخصات فنی دسته</h3>
          <p>ویژگی‌ها را متصل کرده، سرشاخه (گروه) و ترتیب نمایش هر یک را تنظیم کنید.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Chip
            label={number.format(rules.length) + ' متصل'}
            size="small"
            color="info"
            variant="outlined"
          />
          <Button
            size="small"
            variant="contained"
            startIcon={<Plus size={16} />}
            onClick={() => setCreateAttrOpen(true)}
          >
            تعریف فیلد / ویژگی جدید
          </Button>
        </div>
      </div>
      <QuickAttributeDialog
        open={createAttrOpen}
        onClose={() => setCreateAttrOpen(false)}
        onCreated={(attributeId, groupName) => {
          onChange([
            ...rules,
            {
              attributeId,
              sortOrder: nextOrder,
              groupName,
              isRequired: false,
              isFilterable: true,
              isComparable: true,
              showInSpecs: true,
              isVariantAxis: false,
            },
          ]);
        }}
      />
      <div className="catalog-meta-form-grid">
        <TextField
          label="جست‌وجوی ویژگی"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <TextField
          select
          label="فیلتر بر اساس سرشاخه"
          value={groupFilter}
          onChange={(event) => setGroupFilter(event.target.value)}
        >
          <MenuItem value="">همه گروه‌ها</MenuItem>
          {standardAttributeGroups.map((g) => (
            <MenuItem key={g} value={g}>
              {g}
            </MenuItem>
          ))}
        </TextField>
        <Active label="فقط ویژگی‌های متصل" checked={linkedOnly} onChange={setLinkedOnly} />
      </div>
      <div className="catalog-rule-list">
        {matching.map((a) => {
          const rule = indexed.get(a.id);
          const title = metadataName(a, a.key);
          const ruleIndex = sortedRules.findIndex((r) => r.attributeId === a.id);
          return (
            <div className="catalog-rule" key={a.id}>
              <div className="catalog-option-heading">
                <Active
                  checked={Boolean(rule)}
                  label={title}
                  onChange={(checked) =>
                    onChange(
                      checked
                        ? [...rules, blankRule(a.id, nextOrder)]
                        : rules.filter((item) => item.attributeId !== a.id),
                    )
                  }
                />
                <Chip label={attributeTypeLabels[a.dataType]} size="small" variant="outlined" />
              </div>
              {rule && (
                <>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      margin: '8px 0',
                      flexWrap: 'wrap',
                    }}
                  >
                    <TextField
                      size="small"
                      select
                      label="سرشاخه مشخصات"
                      value={rule.groupName || 'مشخصات کلی'}
                      onChange={(e) =>
                        onChange(
                          rules.map((item) =>
                            item.attributeId === a.id
                              ? { ...item, groupName: e.target.value }
                              : item,
                          ),
                        )
                      }
                      sx={{ minWidth: 170 }}
                    >
                      {standardAttributeGroups.map((grp) => (
                        <MenuItem key={grp} value={grp}>
                          {grp}
                        </MenuItem>
                      ))}
                      {rule.groupName &&
                        !standardAttributeGroups.some((group) => group === rule.groupName) && (
                          <MenuItem value={rule.groupName}>{rule.groupName}</MenuItem>
                        )}
                    </TextField>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={ruleIndex <= 0}
                        onClick={() => moveRule(a.id, -1)}
                      >
                        ▲ بالا
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={ruleIndex === -1 || ruleIndex >= rules.length - 1}
                        onClick={() => moveRule(a.id, 1)}
                      >
                        ▼ پایین
                      </Button>
                      <span
                        style={{
                          fontSize: '0.8rem',
                          color: 'var(--muted)',
                          marginInlineStart: '6px',
                        }}
                      >
                        ترتیب: {rule.sortOrder}
                      </span>
                    </div>
                  </div>
                  <div className="catalog-rule-flags">
                    {ruleOptions.map(([key, label]) => (
                      <FormControlLabel
                        key={key}
                        control={
                          <Switch
                            size="small"
                            checked={rule[key]}
                            disabled={
                              key === 'isVariantAxis' && a.dataType === 'MultiSelect' && !rule[key]
                            }
                            slotProps={{ input: { 'aria-label': label + ' ' + title } }}
                            onChange={(_, checked) =>
                              onChange(
                                rules.map((item) =>
                                  item.attributeId === a.id ? { ...item, [key]: checked } : item,
                                ),
                              )
                            }
                          />
                        }
                        label={label}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })}
        {!matching.length && <p className="muted">ویژگی منطبق پیدا نشد.</p>}
      </div>
    </section>
  );
}

function CategoryForm({
  item,
  data,
  title,
  onClose,
}: {
  item?: Category;
  data: Catalog;
  title: string;
  onClose: () => void;
}) {
  const [upload, setUpload] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [value, set] = useState(() => ({
    slug: item?.slug ?? '',
    parentId: item?.parentId ?? null,
    imageUrl: item?.imageUrl ?? '/products/phone-silver.svg',
    icon: item?.icon ?? '',
    sortOrder: String(item?.sortOrder ?? 0),
    isActive: item?.isActive ?? true,
    translations: metadataTranslations(item?.translations),
    attributes: item?.attributes ?? [],
    version: item?.version,
  }));
  const mutation = useSave(
    '/admin/categories' + (item ? '/' + encodeURIComponent(item.id) : ''),
    onClose,
  );
  const slugError = metadataIdentifierError(
    value.slug.trim(),
    !data.categories.some((c) => c.id !== item?.id && c.slug === value.slug.trim()),
  );
  const parents = categoryParentOptions(data.categories, item?.id);
  const invalidParent = Boolean(value.parentId && !parents.some((c) => c.id === value.parentId));
  const order = normalizedDigits(value.sortOrder.trim());
  const sortError =
    !/^-?\d{1,10}$/.test(order) || Number(order) < -2147483648 || Number(order) > 2147483647;
  const invalidAxis = data.attributes.some(
    (a) =>
      a.dataType === 'MultiSelect' &&
      value.attributes.some((rule) => rule.attributeId === a.id && rule.isVariantAxis),
  );
  const parentError = invalidParent
    ? 'یک دستهٔ والد معتبر انتخاب کنید.'
    : codeError(mutation.error, 'invalid_category_tree');
  return (
    <MetadataForm
      title={title}
      onClose={onClose}
      busy={upload}
      mutation={mutation}
      maxWidth="xl"
      danger={
        item ? <DeleteMetadataButton kind="categories" item={item} onClose={onClose} /> : undefined
      }
      onSave={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (
          slugError ||
          invalidParent ||
          sortError ||
          !value.imageUrl ||
          invalidAxis ||
          !validTitles(value.translations)
        ) {
          invalid(event.currentTarget);
          return;
        }
        if (!mutation.isPending && !upload)
          mutation.mutate({ ...value, slug: value.slug.trim(), sortOrder: Number(order) });
      }}
    >
      <Titles
        values={value.translations}
        onChange={(translations) => set({ ...value, translations })}
        submitted={submitted}
        description
      />
      <div className="catalog-meta-form-grid">
        <Identifier
          label="نشانی دسته"
          value={value.slug}
          onChange={(slug) => set({ ...value, slug })}
          error={(submitted ? slugError : undefined) ?? codeError(mutation.error, 'invalid_slug')}
        />
        <TextField
          select
          label="دستهٔ والد"
          value={value.parentId ?? ''}
          error={Boolean(parentError)}
          helperText={parentError ?? 'برای دسته‌های اصلی، «بدون والد» را انتخاب کنید.'}
          onChange={(event) => set({ ...value, parentId: event.target.value || null })}
        >
          <MenuItem value="">بدون والد</MenuItem>
          {invalidParent && (
            <MenuItem value={value.parentId!} disabled>
              والد فعلی نامعتبر است
            </MenuItem>
          )}
          {parents.map((p) => (
            <MenuItem
              key={p.id}
              value={p.id}
              sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
            >
              {metadataName(p, p.slug)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="ترتیب نمایش"
          value={value.sortOrder}
          onChange={(event) => set({ ...value, sortOrder: event.target.value })}
          error={submitted && sortError}
          helperText={
            submitted && sortError ? 'عدد صحیح معتبر وارد کنید.' : 'عدد کمتر، نمایش زودتر.'
          }
          slotProps={{ htmlInput: { dir: 'ltr', inputMode: 'numeric' } }}
        />
        <Active
          label="دسته فعال است"
          checked={value.isActive}
          onChange={(isActive) => set({ ...value, isActive })}
        />
      </div>
      {submitted && !value.imageUrl && (
        <Alert severity="error">یک تصویر برای دسته انتخاب کنید.</Alert>
      )}
      <ImageEditor
        label="تصویر دسته"
        max={1}
        value={value.imageUrl ? [value.imageUrl] : []}
        onChange={(urls) => set((old) => ({ ...old, imageUrl: urls[0] ?? '' }))}
        onBusy={setUpload}
      />
      <CategoryIconPicker
        value={value.icon}
        onChange={(icon) => set((old) => ({ ...old, icon }))}
      />
      {submitted && invalidAxis && (
        <Alert severity="error">
          در بخش ویژگی‌ها، گزینهٔ «محور تنوع» را برای ویژگی چندانتخابی خاموش کنید.
        </Alert>
      )}
      <CategoryRules
        attributes={data.attributes}
        rules={value.attributes}
        onChange={(attributes) => set({ ...value, attributes })}
      />
    </MetadataForm>
  );
}

type DraftOption = AttributeDefinition['options'][number] & { rowKey: string };
function AttributeForm({
  item,
  data,
  title,
  onClose,
}: {
  item?: AttributeDefinition;
  data: Catalog;
  title: string;
  onClose: () => void;
}) {
  const [submitted, setSubmitted] = useState(false);
  const [value, set] = useState(() => ({
    key: item?.key ?? '',
    dataType: item?.dataType ?? 'Text',
    unit: item?.unit ?? '',
    translations: metadataTranslations(item?.translations).map((tr) => ({
      ...tr,
      description: '',
    })),
    options: (item?.options ?? [])
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((option): DraftOption => ({ ...option, rowKey: option.id })),
    version: item?.version,
  }));
  const mutation = useSave(
    '/admin/attributes' + (item ? '/' + encodeURIComponent(item.id) : ''),
    onClose,
  );
  const keyError = metadataIdentifierError(
    value.key.trim(),
    !data.attributes.some((a) => a.id !== item?.id && a.key === value.key.trim()),
  );
  const axisConflict =
    value.dataType === 'MultiSelect' &&
    Boolean(item) &&
    data.categories.some((c) =>
      c.attributes.some((rule) => rule.attributeId === item!.id && rule.isVariantAxis),
    );
  const optionPayload = metadataOptions(
    value.dataType,
    value.options.map(({ rowKey: _, ...option }) => option),
  );
  const optionValues = new Map<string, number>();
  for (const option of optionPayload) {
    const key = option.value.toLocaleLowerCase('en');
    optionValues.set(key, (optionValues.get(key) ?? 0) + 1);
  }
  const optionError = (option: DraftOption) =>
    requiredText(option.value, 400) ??
    ((optionValues.get(option.value.trim().toLocaleLowerCase('en')) ?? 0) > 1
      ? 'مقدار گزینه باید یکتا باشد.'
      : undefined);
  const updateOption = (rowKey: string, patch: Partial<DraftOption>) =>
    set((old) => ({
      ...old,
      options: old.options.map((option) =>
        option.rowKey === rowKey ? { ...option, ...patch } : option,
      ),
    }));
  const typeError = axisConflict
    ? 'ابتدا این ویژگی را از محورهای تنوع دسته‌های مرتبط بردارید.'
    : codeError(mutation.error, 'attribute_in_use');
  const unitIsPreset = unitChoices.some(([unit]) => unit === value.unit);
  return (
    <MetadataForm
      title={title}
      onClose={onClose}
      mutation={mutation}
      danger={
        item ? <DeleteMetadataButton kind="attributes" item={item} onClose={onClose} /> : undefined
      }
      onSave={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (
          keyError ||
          !validTitles(value.translations) ||
          axisConflict ||
          (hasOptions(value.dataType) &&
            value.options.some((o) => optionError(o) || !o.labelFa.trim() || !o.labelEn.trim()))
        ) {
          invalid(event.currentTarget);
          return;
        }
        if (!mutation.isPending)
          mutation.mutate({
            ...value,
            key: value.key.trim(),
            unit: value.unit.trim() || null,
            options: optionPayload,
          });
      }}
    >
      <Titles
        values={value.translations}
        onChange={(translations) => set({ ...value, translations })}
        submitted={submitted}
      />
      <div className="catalog-meta-form-grid">
        <Identifier
          label="کلید ویژگی"
          value={value.key}
          onChange={(key) => set({ ...value, key })}
          error={(submitted ? keyError : undefined) ?? codeError(mutation.error, 'invalid_slug')}
        />
        <TextField
          select
          label="نوع داده"
          value={value.dataType}
          error={Boolean(typeError)}
          helperText={typeError ?? 'نوع داده شکل ورود مقدار در فرم کالا را مشخص می‌کند.'}
          onChange={(event) =>
            set({ ...value, dataType: event.target.value as AttributeDefinition['dataType'] })
          }
        >
          {Object.entries(attributeTypeLabels).map(([id, label]) => (
            <MenuItem key={id} value={id}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="واحد نمایش"
          value={unitIsPreset ? value.unit : '__custom__'}
          onChange={(event) =>
            set({
              ...value,
              unit: event.target.value === '__custom__' ? value.unit : event.target.value,
            })
          }
          helperText="واحد فقط کنار مقدار عددی نمایش داده می‌شود و روی قیمت اثر ندارد."
        >
          {unitChoices.map(([unit, label]) => (
            <MenuItem key={unit || 'none'} value={unit}>
              {label}
            </MenuItem>
          ))}
          <MenuItem value="__custom__">واحد دیگر…</MenuItem>
        </TextField>
        {!unitIsPreset && (
          <TextField
            label="واحد دلخواه"
            value={value.unit}
            onChange={(event) => set({ ...value, unit: event.target.value })}
            helperText="از یک واحد کوتاه و روشن استفاده کنید."
            slotProps={{ htmlInput: { maxLength: 80 } }}
          />
        )}
      </div>
      <Alert severity="info">
        متن برای نام یا توضیح آزاد، عدد برای مقدار و واحد، تاریخ برای تاریخ تقویمی، بله/خیر برای
        قابلیت، و انتخابی برای گزینه‌های کنترل‌شده است. «تاریخ» در فیلتر فروشگاه قرار نمی‌گیرد.
      </Alert>
      {!hasOptions(value.dataType) && Boolean(item?.options.length) && (
        <Alert severity="warning">
          با ذخیرهٔ این نوع داده، گزینه‌های قبلی از تعریف ویژگی برداشته می‌شوند. گزینه‌های
          استفاده‌شده در کالا قابل حذف نیستند.
        </Alert>
      )}
      {hasOptions(value.dataType) && (
        <section className="catalog-rule-section" aria-label="گزینه‌های ویژگی">
          <div className="catalog-option-heading">
            <div>
              <h3>گزینه‌های قابل انتخاب</h3>
              <p>برای هر گزینه یک مقدار ثابت و دو برچسب وارد کنید.</p>
            </div>
            <Button
              variant="outlined"
              startIcon={<Plus size={16} />}
              onClick={() =>
                set((old) => ({
                  ...old,
                  options: [
                    ...old.options,
                    {
                      id: '',
                      rowKey: crypto.randomUUID(),
                      value: '',
                      labelFa: '',
                      labelEn: '',
                      sortOrder: old.options.length,
                    },
                  ],
                }))
              }
            >
              افزودن گزینه
            </Button>
          </div>
          {value.options.map((o, index) => {
            const error = submitted ? optionError(o) : undefined;
            const faError = submitted && !o.labelFa.trim() ? 'برچسب فارسی الزامی است.' : undefined;
            const enError =
              submitted && !o.labelEn.trim() ? 'برچسب انگلیسی الزامی است.' : undefined;
            return (
              <div className="catalog-option-row" key={o.rowKey}>
                <TextField
                  required
                  label="مقدار ثابت"
                  value={o.value}
                  error={Boolean(error)}
                  helperText={error}
                  onChange={(event) => updateOption(o.rowKey, { value: event.target.value })}
                  slotProps={{ htmlInput: { maxLength: 400, dir: 'auto' } }}
                />
                <TextField
                  required
                  label="برچسب فارسی"
                  value={o.labelFa}
                  error={Boolean(faError)}
                  helperText={faError}
                  onChange={(event) => updateOption(o.rowKey, { labelFa: event.target.value })}
                />
                <TextField
                  required
                  label="برچسب انگلیسی"
                  value={o.labelEn}
                  error={Boolean(enError)}
                  helperText={enError}
                  onChange={(event) => updateOption(o.rowKey, { labelEn: event.target.value })}
                  slotProps={{ htmlInput: { dir: 'ltr' } }}
                />
                <Button
                  color="error"
                  aria-label={'حذف گزینهٔ ' + number.format(index + 1)}
                  onClick={() =>
                    set((old) => ({
                      ...old,
                      options: old.options.filter((option) => option.rowKey !== o.rowKey),
                    }))
                  }
                >
                  <Trash2 size={17} />
                </Button>
              </div>
            );
          })}
          {!value.options.length && <p className="muted">هنوز گزینه‌ای تعریف نشده است.</p>}
        </section>
      )}
    </MetadataForm>
  );
}

export function CatalogMetadataDialog({
  kind,
  id,
  label,
  data,
  onClose,
}: {
  kind: MetadataKind;
  id: string | null;
  label: string;
  data: Catalog;
  onClose: () => void;
}) {
  const title = (id ? 'ویرایش ' : 'افزودن ') + label;
  if (kind === 'brands')
    return (
      <BrandForm
        item={data.brands.find((item) => item.id === id)}
        data={data}
        title={title}
        onClose={onClose}
      />
    );
  if (kind === 'categories')
    return (
      <CategoryForm
        item={data.categories.find((item) => item.id === id)}
        data={data}
        title={title}
        onClose={onClose}
      />
    );
  return (
    <AttributeForm
      item={data.attributes.find((item) => item.id === id)}
      data={data}
      title={title}
      onClose={onClose}
    />
  );
}
