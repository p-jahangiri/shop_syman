import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  Copy,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  TicketPercent,
  Trash2,
} from 'lucide-react';
import { api } from '../../api/api';
import {
  createAdminCoupon,
  deleteAdminCoupon,
  listAdminCoupons,
  listCouponRedemptions,
  toggleAdminCoupon,
  updateAdminCoupon,
  type CouponAdminItem,
  type CouponAdminListResponse,
  type CouponDiscountType,
  type CouponProductScope,
  type CouponRedemptionItem,
  type CouponStatus,
  type CouponUpsertInput,
  type CouponUserScope,
} from '../../api/coupons-client';

interface OptionItem {
  id: string;
  label: string;
}

const PERSIAN_DAYS: { value: number; label: string }[] = [
  { value: 6, label: 'شنبه' },
  { value: 0, label: 'یکشنبه' },
  { value: 1, label: 'دوشنبه' },
  { value: 2, label: 'سه‌شنبه' },
  { value: 3, label: 'چهارشنبه' },
  { value: 4, label: 'پنج‌شنبه' },
  { value: 5, label: 'جمعه' },
];

const PURCHASE_KIND_OPTIONS: { value: string; label: string }[] = [
  { value: 'cash', label: 'خرید نقدی' },
  { value: 'cheque', label: 'خرید چکی' },
  { value: 'credit', label: 'خرید اعتباری' },
  { value: 'installment', label: 'خرید اقساطی' },
];

const STATUS_META: Record<
  CouponStatus,
  { label: string; color: 'success' | 'info' | 'warning' | 'error' | 'default' }
> = {
  active: { label: 'فعال', color: 'success' },
  scheduled: { label: 'زمان‌بندی‌شده', color: 'info' },
  expired: { label: 'منقضی‌شده', color: 'warning' },
  exhausted: { label: 'تکمیل ظرفیت', color: 'error' },
  disabled: { label: 'غیرفعال', color: 'default' },
};

function rialToTomanInput(rial?: string | null): string {
  if (!rial) return '';
  try {
    const val = BigInt(rial);
    if (val <= 0n) return '';
    return (val / 10n).toString();
  } catch {
    return '';
  }
}

function tomanInputToRial(tomanStr: string): string | null {
  const digits = tomanStr.replace(/[^\d]/g, '');
  if (!digits) return null;
  try {
    const val = BigInt(digits);
    if (val <= 0n) return null;
    return (val * 10n).toString();
  } catch {
    return null;
  }
}

function formatToman(rial?: string | null): string {
  if (!rial) return '۰ تومان';
  try {
    const toman = BigInt(rial) / 10n;
    return `${toman.toLocaleString('fa-IR')} تومان`;
  } catch {
    return '۰ تومان';
  }
}

function minuteToTimeStr(min?: number | null): string {
  if (min === null || min === undefined) return '';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function timeStrToMinute(str: string): number | null {
  if (!str || !str.includes(':')) return null;
  const [hStr, mStr] = str.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

function isoToLocalDatetimeInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localDatetimeInputToIso(val: string): string | null {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function generateRandomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SAYMAN-${suffix}`;
}

interface FormState {
  code: string;
  title: string;
  description: string;
  isActive: boolean;
  discountType: CouponDiscountType;
  discountPercent: string;
  discountAmountToman: string;
  maxDiscountToman: string;
  minOrderToman: string;
  maxOrderToman: string;
  minQuantity: string;
  firstOrderOnly: boolean;
  excludeDiscountedItems: boolean;
  allowedPurchaseKinds: string[];
  productScope: CouponProductScope;
  includedProductIds: string[];
  excludedProductIds: string[];
  includedCategoryIds: string[];
  excludedCategoryIds: string[];
  includedBrands: string[];
  includedVariantIdsText: string;
  userScope: CouponUserScope;
  allowedUserIds: string[];
  allowedPhonesText: string;
  startsAtLocal: string;
  endsAtLocal: string;
  allowedDaysOfWeek: number[];
  dailyStartTime: string;
  dailyEndTime: string;
  maxTotalUses: string;
  maxUsesPerUser: string;
}

const EMPTY_FORM: FormState = {
  code: '',
  title: '',
  description: '',
  isActive: true,
  discountType: 'percentage',
  discountPercent: '10',
  discountAmountToman: '',
  maxDiscountToman: '',
  minOrderToman: '',
  maxOrderToman: '',
  minQuantity: '',
  firstOrderOnly: false,
  excludeDiscountedItems: false,
  allowedPurchaseKinds: [],
  productScope: 'all',
  includedProductIds: [],
  excludedProductIds: [],
  includedCategoryIds: [],
  excludedCategoryIds: [],
  includedBrands: [],
  includedVariantIdsText: '',
  userScope: 'all',
  allowedUserIds: [],
  allowedPhonesText: '',
  startsAtLocal: '',
  endsAtLocal: '',
  allowedDaysOfWeek: [],
  dailyStartTime: '',
  dailyEndTime: '',
  maxTotalUses: '',
  maxUsesPerUser: '1',
};

function itemToForm(item: CouponAdminItem, duplicate = false): FormState {
  return {
    code: duplicate ? `${item.code}-COPY` : item.code,
    title: duplicate ? `${item.title} (کپی)` : item.title,
    description: item.description ?? '',
    isActive: item.isActive,
    discountType: item.discountType,
    discountPercent: item.discountPercent ? String(item.discountPercent) : '',
    discountAmountToman: rialToTomanInput(item.discountAmountRial),
    maxDiscountToman: rialToTomanInput(item.maxDiscountRial),
    minOrderToman: rialToTomanInput(item.minOrderRial),
    maxOrderToman: rialToTomanInput(item.maxOrderRial),
    minQuantity: item.minQuantity ? String(item.minQuantity) : '',
    firstOrderOnly: item.firstOrderOnly,
    excludeDiscountedItems: item.excludeDiscountedItems,
    allowedPurchaseKinds: item.allowedPurchaseKinds ?? [],
    productScope: item.productScope,
    includedProductIds: item.includedProductIds ?? [],
    excludedProductIds: item.excludedProductIds ?? [],
    includedCategoryIds: item.includedCategoryIds ?? [],
    excludedCategoryIds: item.excludedCategoryIds ?? [],
    includedBrands: item.includedBrands ?? [],
    includedVariantIdsText: (item.includedVariantIds ?? []).join('\n'),
    userScope: item.userScope,
    allowedUserIds: item.allowedUserIds ?? [],
    allowedPhonesText: (item.allowedPhones ?? []).join('\n'),
    startsAtLocal: isoToLocalDatetimeInput(item.startsAt),
    endsAtLocal: isoToLocalDatetimeInput(item.endsAt),
    allowedDaysOfWeek: item.allowedDaysOfWeek ?? [],
    dailyStartTime: minuteToTimeStr(item.dailyStartMinute),
    dailyEndTime: minuteToTimeStr(item.dailyEndMinute),
    maxTotalUses: item.maxTotalUses ? String(item.maxTotalUses) : '',
    maxUsesPerUser: item.maxUsesPerUser ? String(item.maxUsesPerUser) : '',
  };
}

export default function CouponsPage({
  writable,
  onOpenOrder,
}: {
  writable: boolean;
  onOpenOrder?: (orderNumber: string) => void;
}) {
  const [data, setData] = useState<CouponAdminListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Reference options for targeting pickers
  const [productOptions, setProductOptions] = useState<OptionItem[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<OptionItem[]>([]);
  const [brandOptions, setBrandOptions] = useState<OptionItem[]>([]);
  const [customerOptions, setCustomerOptions] = useState<OptionItem[]>([]);

  // Editor dialog
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorTab, setEditorTab] = useState(0);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Redemptions dialog
  const [redemptionsCoupon, setRedemptionsCoupon] = useState<CouponAdminItem | null>(null);
  const [redemptions, setRedemptions] = useState<CouponRedemptionItem[]>([]);
  const [redemptionsLoading, setRedemptionsLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listAdminCoupons(search, statusFilter);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در بارگذاری کدهای تخفیف');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  // Load targeting reference lists once
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [prods, cats, brands, custs] = await Promise.allSettled([
          api<{ items?: Array<{ id: string; nameFa?: string; name?: string; slug?: string }> }>(
            '/api/admin/products?pageSize=200',
          ),
          api<Array<{ id: string; nameFa?: string; name?: string }>>('/api/admin/categories'),
          api<Array<{ id: string; name?: string }>>('/api/admin/brands'),
          api<{ items?: Array<{ id: string; displayName?: string; userName?: string; phone?: string }> }>(
            '/api/admin/customers?pageSize=200',
          ),
        ]);
        if (!active) return;
        if (prods.status === 'fulfilled' && Array.isArray(prods.value?.items)) {
          setProductOptions(
            prods.value.items.map((p) => ({
              id: p.id,
              label: p.nameFa || p.name || p.slug || p.id,
            })),
          );
        }
        if (cats.status === 'fulfilled' && Array.isArray(cats.value)) {
          setCategoryOptions(
            cats.value.map((c) => ({ id: c.id, label: c.nameFa || c.name || c.id })),
          );
        }
        if (brands.status === 'fulfilled' && Array.isArray(brands.value)) {
          setBrandOptions(brands.value.map((b) => ({ id: b.id, label: b.name || b.id })));
        }
        if (custs.status === 'fulfilled' && Array.isArray(custs.value?.items)) {
          setCustomerOptions(
            custs.value.items.map((u) => ({
              id: u.id,
              label: `${u.displayName || u.userName || u.id}${u.phone ? ` (${u.phone})` : ''}`,
            })),
          );
        }
      } catch {
        // optional lookup enrichment
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, code: generateRandomCode() });
    setEditorTab(0);
    setFormError('');
    setEditorOpen(true);
  };

  const openEdit = (item: CouponAdminItem, duplicate = false) => {
    setEditingId(duplicate ? null : item.id);
    setForm(itemToForm(item, duplicate));
    setEditorTab(0);
    setFormError('');
    setEditorOpen(true);
  };

  const handleSave = async () => {
    setFormError('');
    const payload: CouponUpsertInput = {
      code: form.code.trim(),
      title: form.title.trim(),
      description: form.description.trim() || null,
      isActive: form.isActive,
      discountType: form.discountType,
      discountPercent:
        form.discountType === 'percentage' && form.discountPercent
          ? Number(form.discountPercent)
          : null,
      discountAmountRial:
        form.discountType === 'fixed_cart' || form.discountType === 'fixed_item'
          ? tomanInputToRial(form.discountAmountToman)
          : null,
      maxDiscountRial: tomanInputToRial(form.maxDiscountToman),
      minOrderRial: tomanInputToRial(form.minOrderToman),
      maxOrderRial: tomanInputToRial(form.maxOrderToman),
      minQuantity: form.minQuantity ? Number(form.minQuantity) : null,
      firstOrderOnly: form.firstOrderOnly,
      excludeDiscountedItems: form.excludeDiscountedItems,
      allowedPurchaseKinds: form.allowedPurchaseKinds,
      productScope: form.productScope,
      includedProductIds: form.includedProductIds,
      excludedProductIds: form.excludedProductIds,
      includedCategoryIds: form.includedCategoryIds,
      excludedCategoryIds: form.excludedCategoryIds,
      includedBrands: form.includedBrands,
      includedVariantIds: form.includedVariantIdsText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean),
      userScope: form.userScope,
      allowedUserIds: form.allowedUserIds,
      allowedPhones: form.allowedPhonesText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean),
      startsAt: localDatetimeInputToIso(form.startsAtLocal),
      endsAt: localDatetimeInputToIso(form.endsAtLocal),
      allowedDaysOfWeek: form.allowedDaysOfWeek,
      dailyStartMinute: timeStrToMinute(form.dailyStartTime),
      dailyEndMinute: timeStrToMinute(form.dailyEndTime),
      maxTotalUses: form.maxTotalUses ? Number(form.maxTotalUses) : null,
      maxUsesPerUser: form.maxUsesPerUser ? Number(form.maxUsesPerUser) : null,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateAdminCoupon(editingId, payload);
        setNotice(`کد تخفیف «${payload.code.toUpperCase()}» با موفقیت به‌روزرسانی شد.`);
      } else {
        await createAdminCoupon(payload);
        setNotice(`کد تخفیف «${payload.code.toUpperCase()}» با موفقیت ایجاد شد.`);
      }
      setEditorOpen(false);
      await load();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'ذخیره کد تخفیف با خطا مواجه شد.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: CouponAdminItem) => {
    try {
      await toggleAdminCoupon(item.id, !item.isActive);
      setNotice(`وضعیت کد «${item.code}» تغییر کرد.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تغییر وضعیت با خطا مواجه شد.');
    }
  };

  const handleDelete = async (item: CouponAdminItem) => {
    if (!window.confirm(`آیا از حذف/غیرفعال‌سازی کد تخفیف «${item.code}» مطمئن هستید؟`)) return;
    try {
      const res = await deleteAdminCoupon(item.id);
      setNotice(
        res.hardDeleted
          ? `کد تخفیف «${item.code}» حذف شد.`
          : `کد «${item.code}» به‌دلیل داشتن سابقهٔ سفارش، غیرفعال شد تا تاریخچهٔ مالی حفظ شود.`,
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'حذف کد تخفیف با خطا مواجه شد.');
    }
  };

  const openRedemptions = async (item: CouponAdminItem) => {
    setRedemptionsCoupon(item);
    setRedemptions([]);
    setRedemptionsLoading(true);
    try {
      const rows = await listCouponRedemptions(item.id);
      setRedemptions(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در خواندن سوابق استفاده');
    } finally {
      setRedemptionsLoading(false);
    }
  };

  const describeDiscount = (c: CouponAdminItem): string => {
    if (c.discountType === 'free_shipping') return 'ارسال رایگان';
    if (c.discountType === 'percentage') {
      const cap = c.maxDiscountRial ? ` (سقف ${formatToman(c.maxDiscountRial)})` : '';
      return `${c.discountPercent ?? 0}٪${cap}`;
    }
    if (c.discountType === 'fixed_item') return `${formatToman(c.discountAmountRial)} / هر عدد`;
    return formatToman(c.discountAmountRial);
  };

  const describeRules = (c: CouponAdminItem): string[] => {
    const tags: string[] = [];
    if (c.productScope === 'products') tags.push(`${c.includedProductIds.length} محصول خاص`);
    else if (c.productScope === 'categories') tags.push(`${c.includedCategoryIds.length} دسته‌بندی`);
    else if (c.productScope === 'brands') tags.push(`${c.includedBrands.length} برند`);
    else if (c.productScope === 'variants') tags.push(`${c.includedVariantIds.length} تنوع`);
    else tags.push('کل فروشگاه');

    if (c.userScope === 'specific_users')
      tags.push(`کاربران خاص (${c.allowedUserIds.length + c.allowedPhones.length})`);
    else if (c.userScope === 'new_customers' || c.firstOrderOnly) tags.push('خرید اول');
    else if (c.userScope === 'returning_customers') tags.push('مشتریان قدیمی');

    if (c.dailyStartMinute != null && c.dailyEndMinute != null) {
      tags.push(`ساعت ${minuteToTimeStr(c.dailyStartMinute)}–${minuteToTimeStr(c.dailyEndMinute)}`);
    }
    if (c.allowedDaysOfWeek.length > 0) {
      tags.push(`${c.allowedDaysOfWeek.length} روز هفته`);
    }
    if (c.minOrderRial) tags.push(`حداقل ${formatToman(c.minOrderRial)}`);
    return tags;
  };

  const selectedProductOpts = useMemo(
    () => productOptions.filter((o) => form.includedProductIds.includes(o.id)),
    [productOptions, form.includedProductIds],
  );
  const excludedProductOpts = useMemo(
    () => productOptions.filter((o) => form.excludedProductIds.includes(o.id)),
    [productOptions, form.excludedProductIds],
  );
  const selectedCategoryOpts = useMemo(
    () => categoryOptions.filter((o) => form.includedCategoryIds.includes(o.id)),
    [categoryOptions, form.includedCategoryIds],
  );
  const excludedCategoryOpts = useMemo(
    () => categoryOptions.filter((o) => form.excludedCategoryIds.includes(o.id)),
    [categoryOptions, form.excludedCategoryIds],
  );
  const selectedBrandOpts = useMemo(
    () => brandOptions.filter((o) => form.includedBrands.includes(o.id) || form.includedBrands.includes(o.label)),
    [brandOptions, form.includedBrands],
  );
  const selectedCustomerOpts = useMemo(
    () => customerOptions.filter((o) => form.allowedUserIds.includes(o.id)),
    [customerOptions, form.allowedUserIds],
  );

  return (
    <Stack spacing={2.5}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}
      >
        <Stack direction="row" spacing={1.2} sx={{ alignItems: 'center' }}>
          <TicketPercent size={24} />
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              مدیریت کدهای تخفیف
            </Typography>
            <Typography variant="body2" color="text.secondary">
              تعریف کدهای درصدی، مبلغی و ارسال رایگان با محدودیت کالا، کاربر، ساعت روزانه و خرید اول
            </Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => void load()}>
            بروزرسانی
          </Button>
          {writable && (
            <Button variant="contained" startIcon={<Plus size={17} />} onClick={openCreate}>
              کد تخفیف جدید
            </Button>
          )}
        </Stack>
      </Stack>

      {error && (
        <Alert severity="error" onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      {/* KPI Strip */}
      <Grid container spacing={2}>
        {[
          { label: 'کل کدهای تخفیف', value: (data?.totalCount ?? 0).toLocaleString('fa-IR') },
          { label: 'کدهای فعال هم‌اکنون', value: (data?.activeCount ?? 0).toLocaleString('fa-IR') },
          { label: 'کل دفعات استفاده', value: (data?.totalRedemptions ?? 0).toLocaleString('fa-IR') },
          { label: 'مجموع تخفیف اعطاشده', value: formatToman(data?.totalDiscountGivenRial) },
        ].map((kpi) => (
          <Grid size={{ xs: 6, md: 3 }} key={kpi.label}>
            <Card variant="outlined">
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Typography variant="caption" color="text.secondary">
                  {kpi.label}
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, mt: 0.3 }}>
                  {kpi.value}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Filters */}
      <Card variant="outlined">
        <CardContent sx={{ pb: 2 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: 'center' }}>
            <TextField
              size="small"
              fullWidth
              placeholder="جست‌وجو با کد یا عنوان تخفیف..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Stack direction="row" spacing={0.8} useFlexGap sx={{ flexWrap: 'wrap' }}>
              {(
                [
                  ['all', 'همه'],
                  ['active', 'فعال'],
                  ['scheduled', 'زمان‌بندی‌شده'],
                  ['expired', 'منقضی'],
                  ['exhausted', 'تکمیل‌شده'],
                  ['disabled', 'غیرفعال'],
                ] as const
              ).map(([val, label]) => (
                <Chip
                  key={val}
                  label={label}
                  size="small"
                  color={statusFilter === val ? 'primary' : 'default'}
                  variant={statusFilter === val ? 'filled' : 'outlined'}
                  onClick={() => setStatusFilter(val)}
                />
              ))}
            </Stack>
          </Stack>
        </CardContent>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>کد تخفیف</TableCell>
                <TableCell>عنوان</TableCell>
                <TableCell>مقدار تخفیف</TableCell>
                <TableCell>شرایط و محدوده</TableCell>
                <TableCell>مصرف</TableCell>
                <TableCell>وضعیت</TableCell>
                <TableCell align="left">عملیات</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                    <CircularProgress size={26} />
                  </TableCell>
                </TableRow>
              ) : !data?.items.length ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                    <Typography color="text.secondary">
                      هنوز کد تخفیفی ثبت نشده است. روی «کد تخفیف جدید» کلیک کنید.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((item) => {
                  const meta = STATUS_META[item.status] ?? STATUS_META.disabled;
                  return (
                    <TableRow key={item.id} hover>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                          <Chip
                            label={item.code}
                            size="small"
                            variant="outlined"
                            sx={{ fontFamily: 'monospace', fontWeight: 700, direction: 'ltr' }}
                          />
                          <Tooltip title="کپی کد">
                            <IconButton
                              size="small"
                              onClick={() => {
                                void navigator.clipboard?.writeText(item.code);
                                setNotice(`کد «${item.code}» کپی شد.`);
                              }}
                            >
                              <Copy size={14} />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {item.title}
                        </Typography>
                        {item.description && (
                          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', maxWidth: 220 }}>
                            {item.description}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {describeDiscount(item)}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                          {describeRules(item).map((tag) => (
                            <Chip key={tag} label={tag} size="small" variant="outlined" />
                          ))}
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {item.currentUses.toLocaleString('fa-IR')}
                          {item.maxTotalUses ? ` / ${item.maxTotalUses.toLocaleString('fa-IR')}` : ' / ∞'}
                        </Typography>
                        {BigInt(item.totalDiscountGivenRial || '0') > 0n && (
                          <Typography variant="caption" color="text.secondary">
                            {formatToman(item.totalDiscountGivenRial)}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                          <Chip label={meta.label} color={meta.color} size="small" />
                          {writable && (
                            <Switch
                              size="small"
                              checked={item.isActive}
                              onChange={() => void handleToggle(item)}
                            />
                          )}
                        </Stack>
                      </TableCell>
                      <TableCell align="left">
                        <Stack direction="row" spacing={0.3} sx={{ justifyContent: 'flex-end' }}>
                          <Tooltip title="سوابق استفاده">
                            <IconButton size="small" onClick={() => void openRedemptions(item)}>
                              <History size={16} />
                            </IconButton>
                          </Tooltip>
                          {writable && (
                            <>
                              <Tooltip title="ویرایش">
                                <IconButton size="small" onClick={() => openEdit(item, false)}>
                                  <Pencil size={16} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="تکثیر (کپی)">
                                <IconButton size="small" onClick={() => openEdit(item, true)}>
                                  <Copy size={16} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="حذف / غیرفعال‌سازی">
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => void handleDelete(item)}
                                >
                                  <Trash2 size={16} />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog
        open={editorOpen}
        onClose={() => !saving && setEditorOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>{editingId ? 'ویرایش کد تخفیف' : 'ساخت کد تخفیف جدید'}</DialogTitle>
        <DialogContent dividers>
          {formError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {formError}
            </Alert>
          )}

          <Tabs
            value={editorTab}
            onChange={(_, v) => setEditorTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab label="۱. مشخصات و مبلغ" />
            <Tab label="۲. محدوده کالاها" />
            <Tab label="۳. کاربران مجاز" />
            <Tab label="۴. زمان‌بندی و ساعت" />
            <Tab label="۵. سقف مصرف و شرایط" />
          </Tabs>

          {/* Tab 0: Core & Discount */}
          {editorTab === 0 && (
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="کد تخفیف (لاتین یا عددی)"
                  fullWidth
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  slotProps={{
                    input: {
                      sx: { direction: 'ltr', fontFamily: 'monospace', fontWeight: 700 },
                      endAdornment: (
                        <InputAdornment position="end">
                          <Tooltip title="تولید کد تصادفی">
                            <IconButton
                              size="small"
                              onClick={() => setForm({ ...form, code: generateRandomCode() })}
                            >
                              <Sparkles size={16} />
                            </IconButton>
                          </Tooltip>
                        </InputAdornment>
                      ),
                    },
                  }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="عنوان کمپین / تخفیف"
                  fullWidth
                  required
                  placeholder="مثلاً: تخفیف شبانه لوازم جانبی اپل"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="توضیحات داخلی (اختیاری)"
                  fullWidth
                  multiline
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth>
                  <InputLabel>نوع تخفیف</InputLabel>
                  <Select
                    label="نوع تخفیف"
                    value={form.discountType}
                    onChange={(e) =>
                      setForm({ ...form, discountType: e.target.value as CouponDiscountType })
                    }
                  >
                    <MenuItem value="percentage">درصدی (٪ از مبلغ مشمول)</MenuItem>
                    <MenuItem value="fixed_cart">مبلغ ثابت روی کل سبد (تومان)</MenuItem>
                    <MenuItem value="fixed_item">مبلغ ثابت به ازای هر عدد کالا (تومان)</MenuItem>
                    <MenuItem value="free_shipping">ارسال رایگان</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              {form.discountType === 'percentage' && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="درصد تخفیف (۱ تا ۱۰۰)"
                    type="number"
                    fullWidth
                    required
                    value={form.discountPercent}
                    onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
                    slotProps={{ input: { endAdornment: <InputAdornment position="end">٪</InputAdornment> } }}
                  />
                </Grid>
              )}
              {(form.discountType === 'fixed_cart' || form.discountType === 'fixed_item') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="مبلغ تخفیف (تومان)"
                    fullWidth
                    required
                    value={form.discountAmountToman}
                    onChange={(e) => setForm({ ...form, discountAmountToman: e.target.value })}
                    helperText={
                      tomanInputToRial(form.discountAmountToman)
                        ? `معادل ${BigInt(tomanInputToRial(form.discountAmountToman)!).toLocaleString('fa-IR')} ریال`
                        : 'مبلغ را به تومان وارد کنید'
                    }
                  />
                </Grid>
              )}
              {form.discountType !== 'free_shipping' && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="سقف مبلغ تخفیف (تومان — اختیاری)"
                    fullWidth
                    value={form.maxDiscountToman}
                    onChange={(e) => setForm({ ...form, maxDiscountToman: e.target.value })}
                    helperText="مثلاً ۱۵٪ تا سقف ۵۰۰,۰۰۰ تومان"
                  />
                </Grid>
              )}
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    />
                  }
                  label="کد تخفیف فعال باشد"
                />
              </Grid>
            </Grid>
          )}

          {/* Tab 1: Product Targeting */}
          {editorTab === 1 && (
            <Stack spacing={2}>
              <FormControl fullWidth>
                <InputLabel>محدودهٔ کالاهای مشمول</InputLabel>
                <Select
                  label="محدودهٔ کالاهای مشمول"
                  value={form.productScope}
                  onChange={(e) =>
                    setForm({ ...form, productScope: e.target.value as CouponProductScope })
                  }
                >
                  <MenuItem value="all">کل فروشگاه (همهٔ کالاها)</MenuItem>
                  <MenuItem value="products">فقط محصولات انتخاب‌شده</MenuItem>
                  <MenuItem value="categories">فقط دسته‌بندی‌های انتخاب‌شده</MenuItem>
                  <MenuItem value="brands">فقط برندهای انتخاب‌شده</MenuItem>
                  <MenuItem value="variants">فقط تنوع‌ها (Variant ID) مشخص</MenuItem>
                </Select>
              </FormControl>

              {form.productScope === 'products' && (
                <Autocomplete
                  multiple
                  options={productOptions}
                  getOptionLabel={(o) => o.label}
                  value={selectedProductOpts}
                  onChange={(_, val) => setForm({ ...form, includedProductIds: val.map((v) => v.id) })}
                  renderInput={(params) => <TextField {...params} label="محصولات مشمول تخفیف" />}
                />
              )}

              {form.productScope === 'categories' && (
                <Autocomplete
                  multiple
                  options={categoryOptions}
                  getOptionLabel={(o) => o.label}
                  value={selectedCategoryOpts}
                  onChange={(_, val) => setForm({ ...form, includedCategoryIds: val.map((v) => v.id) })}
                  renderInput={(params) => <TextField {...params} label="دسته‌بندی‌های مشمول تخفیف" />}
                />
              )}

              {form.productScope === 'brands' && (
                <Autocomplete
                  multiple
                  options={brandOptions}
                  getOptionLabel={(o) => o.label}
                  value={selectedBrandOpts}
                  onChange={(_, val) => setForm({ ...form, includedBrands: val.map((v) => v.id) })}
                  renderInput={(params) => <TextField {...params} label="برندهای مشمول تخفیف" />}
                />
              )}

              {form.productScope === 'variants' && (
                <TextField
                  label="شناسه‌های تنوع (هر شناسه در یک خط)"
                  multiline
                  rows={3}
                  fullWidth
                  value={form.includedVariantIdsText}
                  onChange={(e) => setForm({ ...form, includedVariantIdsText: e.target.value })}
                />
              )}

              <Divider>استثناها (اختیاری)</Divider>
              <Autocomplete
                multiple
                options={productOptions}
                getOptionLabel={(o) => o.label}
                value={excludedProductOpts}
                onChange={(_, val) => setForm({ ...form, excludedProductIds: val.map((v) => v.id) })}
                renderInput={(params) => <TextField {...params} label="محصولات مستثنی‌شده (شامل تخفیف نشوند)" />}
              />
              <Autocomplete
                multiple
                options={categoryOptions}
                getOptionLabel={(o) => o.label}
                value={excludedCategoryOpts}
                onChange={(_, val) => setForm({ ...form, excludedCategoryIds: val.map((v) => v.id) })}
                renderInput={(params) => <TextField {...params} label="دسته‌بندی‌های مستثنی‌شده" />}
              />

              <FormControlLabel
                control={
                  <Checkbox
                    checked={form.excludeDiscountedItems}
                    onChange={(e) => setForm({ ...form, excludeDiscountedItems: e.target.checked })}
                  />
                }
                label="کالاهایی که هم‌اکنون تخفیف خط‌خورده دارند، مشمول این کد نشوند"
              />
            </Stack>
          )}

          {/* Tab 2: Audience / Users */}
          {editorTab === 2 && (
            <Stack spacing={2}>
              <FormControl fullWidth>
                <InputLabel>کاربران مجاز</InputLabel>
                <Select
                  label="کاربران مجاز"
                  value={form.userScope}
                  onChange={(e) =>
                    setForm({ ...form, userScope: e.target.value as CouponUserScope })
                  }
                >
                  <MenuItem value="all">همهٔ کاربران</MenuItem>
                  <MenuItem value="specific_users">کاربران یا شماره‌های موبایل خاص (VIP)</MenuItem>
                  <MenuItem value="new_customers">فقط مشتریان جدید (بدون سفارش قبلی)</MenuItem>
                  <MenuItem value="returning_customers">فقط مشتریان قدیمی (دارای خرید قبلی)</MenuItem>
                </Select>
              </FormControl>

              {form.userScope === 'specific_users' && (
                <>
                  <Autocomplete
                    multiple
                    options={customerOptions}
                    getOptionLabel={(o) => o.label}
                    value={selectedCustomerOpts}
                    onChange={(_, val) => setForm({ ...form, allowedUserIds: val.map((v) => v.id) })}
                    renderInput={(params) => <TextField {...params} label="انتخاب مشتریان خاص از لیست" />}
                  />
                  <TextField
                    label="یا شماره‌های موبایل مجاز (هر شماره در یک خط یا با ویرگول)"
                    placeholder="09120000001&#10;09351234567"
                    multiline
                    rows={3}
                    fullWidth
                    value={form.allowedPhonesText}
                    onChange={(e) => setForm({ ...form, allowedPhonesText: e.target.value })}
                    slotProps={{ input: { sx: { direction: 'ltr', fontFamily: 'monospace' } } }}
                  />
                </>
              )}

              <FormControlLabel
                control={
                  <Checkbox
                    checked={form.firstOrderOnly}
                    onChange={(e) => setForm({ ...form, firstOrderOnly: e.target.checked })}
                  />
                }
                label="فقط برای اولین سفارش هر کاربر قابل استفاده باشد"
              />
            </Stack>
          )}

          {/* Tab 3: Schedule & Happy Hours */}
          {editorTab === 3 && (
            <Stack spacing={2.5}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="تاریخ و ساعت شروع (اختیاری)"
                    type="datetime-local"
                    fullWidth
                    value={form.startsAtLocal}
                    onChange={(e) => setForm({ ...form, startsAtLocal: e.target.value })}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="تاریخ و ساعت پایان (اختیاری)"
                    type="datetime-local"
                    fullWidth
                    value={form.endsAtLocal}
                    onChange={(e) => setForm({ ...form, endsAtLocal: e.target.value })}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                </Grid>
              </Grid>

              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  روزهای مجاز هفته (خالی = همهٔ روزها)
                </Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  {PERSIAN_DAYS.map((day) => {
                    const selected = form.allowedDaysOfWeek.includes(day.value);
                    return (
                      <Chip
                        key={day.value}
                        label={day.label}
                        color={selected ? 'primary' : 'default'}
                        variant={selected ? 'filled' : 'outlined'}
                        onClick={() => {
                          const next = selected
                            ? form.allowedDaysOfWeek.filter((d) => d !== day.value)
                            : [...form.allowedDaysOfWeek, day.value];
                          setForm({ ...form, allowedDaysOfWeek: next });
                        }}
                      />
                    );
                  })}
                </Stack>
              </Box>

              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  بازهٔ ساعتی روزانه به وقت تهران — Happy Hour (اختیاری، پشتیبانی از بازهٔ شبانه مثل ۲۲:۰۰ تا ۰۲:۰۰)
                </Typography>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      label="از ساعت"
                      type="time"
                      fullWidth
                      value={form.dailyStartTime}
                      onChange={(e) => setForm({ ...form, dailyStartTime: e.target.value })}
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                  </Grid>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      label="تا ساعت"
                      type="time"
                      fullWidth
                      value={form.dailyEndTime}
                      onChange={(e) => setForm({ ...form, dailyEndTime: e.target.value })}
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                  </Grid>
                </Grid>
              </Box>
            </Stack>
          )}

          {/* Tab 4: Limits & Cart Rules */}
          {editorTab === 4 && (
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="سقف کل استفاده در فروشگاه (خالی = نامحدود)"
                  type="number"
                  fullWidth
                  value={form.maxTotalUses}
                  onChange={(e) => setForm({ ...form, maxTotalUses: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="سقف استفاده به ازای هر کاربر (خالی = نامحدود)"
                  type="number"
                  fullWidth
                  value={form.maxUsesPerUser}
                  onChange={(e) => setForm({ ...form, maxUsesPerUser: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="حداقل مبلغ سبد مشمول (تومان)"
                  fullWidth
                  value={form.minOrderToman}
                  onChange={(e) => setForm({ ...form, minOrderToman: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="حداکثر مبلغ سبد مشمول (تومان)"
                  fullWidth
                  value={form.maxOrderToman}
                  onChange={(e) => setForm({ ...form, maxOrderToman: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="حداقل تعداد کالا در سبد"
                  type="number"
                  fullWidth
                  value={form.minQuantity}
                  onChange={(e) => setForm({ ...form, minQuantity: e.target.value })}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Typography variant="subtitle2" gutterBottom>
                  روش‌های خرید مجاز (خالی = همهٔ روش‌ها)
                </Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  {PURCHASE_KIND_OPTIONS.map((opt) => {
                    const selected = form.allowedPurchaseKinds.includes(opt.value);
                    return (
                      <Chip
                        key={opt.value}
                        label={opt.label}
                        color={selected ? 'primary' : 'default'}
                        variant={selected ? 'filled' : 'outlined'}
                        onClick={() => {
                          const next = selected
                            ? form.allowedPurchaseKinds.filter((k) => k !== opt.value)
                            : [...form.allowedPurchaseKinds, opt.value];
                          setForm({ ...form, allowedPurchaseKinds: next });
                        }}
                      />
                    );
                  })}
                </Stack>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditorOpen(false)} disabled={saving}>
            انصراف
          </Button>
          <Button variant="contained" onClick={() => void handleSave()} disabled={saving}>
            {saving ? 'در حال ذخیره...' : editingId ? 'ذخیره تغییرات' : 'ایجاد کد تخفیف'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Redemptions Dialog */}
      <Dialog
        open={Boolean(redemptionsCoupon)}
        onClose={() => setRedemptionsCoupon(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>سوابق استفاده از کد «{redemptionsCoupon?.code}»</DialogTitle>
        <DialogContent dividers>
          {redemptionsLoading ? (
            <Box sx={{ py: 4, textAlign: 'center' }}>
              <CircularProgress size={26} />
            </Box>
          ) : redemptions.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
              هنوز هیچ سفارشی از این کد تخفیف استفاده نکرده است.
            </Typography>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>شماره سفارش</TableCell>
                  <TableCell>کاربر</TableCell>
                  <TableCell>مبلغ تخفیف</TableCell>
                  <TableCell>جمع سفارش</TableCell>
                  <TableCell>وضعیت</TableCell>
                  <TableCell>زمان ثبت</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {redemptions.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      {r.orderNumber && onOpenOrder ? (
                        <Button size="small" onClick={() => onOpenOrder(r.orderNumber!)}>
                          {r.orderNumber}
                        </Button>
                      ) : (
                        r.orderNumber || r.orderId
                      )}
                    </TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: 12 }}>{r.userId}</TableCell>
                    <TableCell>{formatToman(r.discountRial)}</TableCell>
                    <TableCell>{formatToman(r.orderSubtotalRial)}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={
                          r.status === 'Redeemed'
                            ? 'نهایی‌شده'
                            : r.status === 'Released'
                              ? 'آزادشده (لغو)'
                              : 'رزروشده'
                        }
                        color={
                          r.status === 'Redeemed'
                            ? 'success'
                            : r.status === 'Released'
                              ? 'default'
                              : 'info'
                        }
                      />
                    </TableCell>
                    <TableCell>{new Date(r.createdAt).toLocaleString('fa-IR')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRedemptionsCoupon(null)}>بستن</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
