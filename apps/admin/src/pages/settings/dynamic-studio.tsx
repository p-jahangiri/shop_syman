import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { ArrowDown, ArrowUp, CheckCircle2, Plus, Power, Sparkles, Trash2 } from 'lucide-react';
const DynamicLayoutsTab = lazy(() =>
  import('../../features/dynamic-studio/dynamic-layouts-tab').then((m) => ({
    default: m.DynamicLayoutsTab,
  })),
);
const DynamicMenuTab = lazy(() =>
  import('../../features/dynamic-studio/dynamic-menu-tab').then((m) => ({
    default: m.DynamicMenuTab,
  })),
);
import {
  DYNAMIC_FIELD_PRESETS,
  type DynamicFieldPreset,
} from '../../features/dynamic-studio/dynamic-field-templates';
import {
  emptyDraft,
  FieldEditorCard,
  parseDefaultDisplay,
  serializeDefaultValue,
  type FieldDraft,
} from '../../features/dynamic-studio/field-editor-card';
import { LivePreviewPanel } from '../../features/dynamic-studio/live-preview-panel';
import {
  deleteDynamicField,
  deleteGridLayout,
  DYNAMIC_ENTITY_LABELS,
  DYNAMIC_FIELD_TYPE_LABELS,
  listDynamicFields,
  listGridLayouts,
  parseFieldOptions,
  parseFieldValidation,
  readDynamicMenuConfig,
  saveDynamicField,
  saveDynamicMenuConfig,
  type AdminGridLayoutRecord,
  type DynamicEntityKey,
  type DynamicFieldDefinition,
  type DynamicMenuGroupOverride,
} from '../../api/contracts/dynamic-workspace';
import { navigation, navigationGroups } from '../../layout/admin-navigation';

const ENTITY_OPTIONS = Object.entries(DYNAMIC_ENTITY_LABELS) as [DynamicEntityKey, string][];

function defaultMenuGroups(): DynamicMenuGroupOverride[] {
  const navMap = new Map(navigation.map((item) => [item.id, item.label]));
  return navigationGroups.map((group) => ({
    id: group.id,
    label: group.label,
    pages: group.pages.map((pageId) => ({
      id: pageId,
      label: navMap.get(pageId) ?? pageId,
      hidden: false,
    })),
  }));
}

export function DynamicStudioPage({ onMenuSaved }: { onMenuSaved?: () => void }) {
  const [tab, setTab] = useState<'fields' | 'menu' | 'layouts'>('fields');
  const [entityKey, setEntityKey] = useState<DynamicEntityKey>('inventory');
  const [allFields, setAllFields] = useState<DynamicFieldDefinition[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [draft, setDraft] = useState<FieldDraft>(() => emptyDraft('inventory', 10));
  const [fieldSearch, setFieldSearch] = useState('');
  const [previewValues, setPreviewValues] = useState<Record<string, unknown>>({});
  const [confirmDelete, setConfirmDelete] = useState<DynamicFieldDefinition | null>(null);

  // Menu tab state
  const [menuGroups, setMenuGroups] = useState<DynamicMenuGroupOverride[]>(defaultMenuGroups);
  const [menuVersion, setMenuVersion] = useState<string | null>(null);

  // Layouts tab state
  const [selectedGridKey, setSelectedGridKey] = useState('inventory');
  const [layouts, setLayouts] = useState<AdminGridLayoutRecord[]>([]);

  const fields = useMemo(
    () =>
      allFields
        .filter((f) => f.entityKey === entityKey)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.fieldKey.localeCompare(b.fieldKey)),
    [allFields, entityKey],
  );

  const activeCountByEntity = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const f of allFields) {
      if (f.isActive) counts[f.entityKey] = (counts[f.entityKey] ?? 0) + 1;
    }
    return counts;
  }, [allFields]);

  const loadAllFields = async (targetEntity?: DynamicEntityKey) => {
    setLoading(true);
    setError(null);
    try {
      const response = await listDynamicFields(undefined, true);
      setAllFields(response.items);
      if (targetEntity) {
        const entityItems = response.items.filter((f) => f.entityKey === targetEntity);
        setDraft(emptyDraft(targetEntity, (entityItems.length + 1) * 10));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خواندن فیلدهای پویا ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  const loadMenu = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await readDynamicMenuConfig();
      setMenuVersion(res.version ?? null);
      setMenuGroups(res.config?.groups?.length ? res.config.groups : defaultMenuGroups());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خواندن تنظیمات منو ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  const loadLayouts = async (gridKey: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await listGridLayouts(gridKey);
      setLayouts(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خواندن چیدمان جداول ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'fields') void loadAllFields();
    if (tab === 'menu') void loadMenu();
    if (tab === 'layouts') void loadLayouts(selectedGridKey);
  }, [tab, selectedGridKey]);

  const selectEntity = (nextEntity: DynamicEntityKey) => {
    setEntityKey(nextEntity);
    const count = allFields.filter((f) => f.entityKey === nextEntity).length;
    setDraft(emptyDraft(nextEntity, (count + 1) * 10));
    setPreviewValues({});
    setError(null);
    setNotice(null);
  };

  const editField = (field: DynamicFieldDefinition) => {
    const validation = parseFieldValidation(field.validationJson);
    setDraft({
      id: field.id,
      entityKey: field.entityKey,
      fieldKey: field.fieldKey,
      labelFa: field.labelFa,
      labelEn: field.labelEn,
      descriptionFa: field.descriptionFa,
      fieldType: field.fieldType,
      sectionKey: field.sectionKey,
      showInTable: field.showInTable,
      showInForm: field.showInForm,
      filterable: field.filterable,
      sortable: field.sortable,
      readOnly: field.readOnly,
      required: Boolean(validation.required),
      min: validation.min != null ? String(validation.min) : '',
      max: validation.max != null ? String(validation.max) : '',
      minLength: validation.minLength != null ? String(validation.minLength) : '',
      maxLength: validation.maxLength != null ? String(validation.maxLength) : '',
      pattern: validation.pattern ?? '',
      defaultValue: parseDefaultDisplay(field.defaultValueJson),
      sortOrder: field.sortOrder,
      isActive: field.isActive,
      options: parseFieldOptions(field.optionsJson),
      version: field.version,
    });
    setNotice(null);
    setError(null);
  };

  const applyPreset = (preset: DynamicFieldPreset) => {
    setDraft({
      ...emptyDraft(entityKey, (fields.length + 1) * 10),
      fieldKey: preset.fieldKey,
      labelFa: preset.labelFa,
      labelEn: preset.labelEn,
      descriptionFa: preset.descriptionFa,
      fieldType: preset.fieldType,
      sectionKey: preset.sectionKey,
      options: preset.options ? [...preset.options] : [],
    });
    setNotice(
      `قالب آمادهٔ «${preset.labelFa}» بارگذاری شد؛ می‌توانید آن را ویرایش یا مستقیم ثبت کنید.`,
    );
    setError(null);
  };

  const handleSaveField = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    const validationObj: Record<string, unknown> = { required: draft.required };
    if (draft.min.trim() !== '') validationObj.min = Number(draft.min);
    if (draft.max.trim() !== '') validationObj.max = Number(draft.max);
    if (draft.minLength.trim() !== '') validationObj.minLength = Number(draft.minLength);
    if (draft.maxLength.trim() !== '') validationObj.maxLength = Number(draft.maxLength);
    if (draft.pattern.trim() !== '') validationObj.pattern = draft.pattern.trim();

    try {
      await saveDynamicField(draft.id, {
        entityKey: draft.entityKey,
        fieldKey: draft.fieldKey.trim(),
        labelFa: draft.labelFa.trim(),
        labelEn: draft.labelEn.trim(),
        descriptionFa: draft.descriptionFa.trim(),
        fieldType: draft.fieldType,
        optionsJson: JSON.stringify(draft.options),
        validationJson: JSON.stringify(validationObj),
        defaultValueJson: serializeDefaultValue(draft.fieldType, draft.defaultValue),
        sectionKey: draft.sectionKey.trim() || 'general',
        showInTable: draft.showInTable,
        showInForm: draft.showInForm,
        filterable: draft.filterable,
        sortable: draft.sortable,
        readOnly: draft.readOnly,
        requiredPermission: null,
        sortOrder: Number(draft.sortOrder) || 0,
        isActive: draft.isActive,
        version: draft.version ?? null,
      });
      setNotice(
        draft.id
          ? 'فیلد پویا به‌روزرسانی شد.'
          : 'فیلد پویا با موفقیت ساخته شد و فوراً در فرم و جدول همان بخش فعال است.',
      );
      await loadAllFields(entityKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیرهٔ فیلد پویا ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (field: DynamicFieldDefinition) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (field.isActive) {
        await deleteDynamicField(field.id);
        setNotice(`فیلد «${field.labelFa}» غیرفعال شد (داده‌های قبلی در JSON محفوظ می‌مانند).`);
      } else {
        await saveDynamicField(field.id, {
          entityKey: field.entityKey,
          fieldKey: field.fieldKey,
          labelFa: field.labelFa,
          labelEn: field.labelEn,
          descriptionFa: field.descriptionFa,
          fieldType: field.fieldType,
          optionsJson: field.optionsJson,
          validationJson: field.validationJson,
          defaultValueJson: field.defaultValueJson ?? null,
          sectionKey: field.sectionKey,
          showInTable: field.showInTable,
          showInForm: field.showInForm,
          filterable: field.filterable,
          sortable: field.sortable,
          readOnly: field.readOnly,
          requiredPermission: field.requiredPermission ?? null,
          sortOrder: field.sortOrder,
          isActive: true,
          version: field.version,
        });
        setNotice(`فیلد «${field.labelFa}» دوباره فعال شد.`);
      }
      setConfirmDelete(null);
      await loadAllFields(entityKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تغییر وضعیت فیلد ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const handlePermanentDelete = async (field: DynamicFieldDefinition) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await deleteDynamicField(field.id, true);
      setNotice(`فیلد «${field.labelFa}» (${field.fieldKey}) به‌صورت دائمی حذف شد.`);
      setConfirmDelete(null);
      await loadAllFields(entityKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حذف دائمی فیلد ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const handleMoveField = async (visibleIndex: number, delta: number) => {
    const targetVisible = visibleIndex + delta;
    if (targetVisible < 0 || targetVisible >= visibleFields.length) return;
    const current = visibleFields[visibleIndex];
    const swap = visibleFields[targetVisible];
    if (!current || !swap) return;
    setSaving(true);
    setError(null);
    try {
      const sameOrder = swap.sortOrder === current.sortOrder;
      const currentIdx = fields.findIndex((f) => f.id === current.id);
      const swapIdx = fields.findIndex((f) => f.id === swap.id);
      const nextCurrentOrder = sameOrder ? (swapIdx >= 0 ? swapIdx : visibleIndex + delta) : swap.sortOrder;
      const nextSwapOrder = sameOrder ? (currentIdx >= 0 ? currentIdx : visibleIndex) : current.sortOrder;
      await Promise.all([
        saveDynamicField(current.id, {
          ...current,
          sortOrder: nextCurrentOrder,
        }),
        saveDynamicField(swap.id, {
          ...swap,
          sortOrder: nextSwapOrder,
        }),
      ]);
      await loadAllFields(entityKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تغییر ترتیب فیلد ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMenu = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await saveDynamicMenuConfig({ groups: menuGroups }, menuVersion);
      setMenuVersion(saved.version);
      setNotice('ساختار منوی پنل ذخیره شد.');
      onMenuSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیرهٔ ساختار منو ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const visibleFields = useMemo(() => {
    const q = fieldSearch.trim().toLowerCase();
    if (!q) return fields;
    return fields.filter(
      (f) =>
        f.labelFa.toLowerCase().includes(q) ||
        f.labelEn.toLowerCase().includes(q) ||
        f.fieldKey.toLowerCase().includes(q),
    );
  }, [fields, fieldSearch]);

  const activeFieldsForPreview = useMemo(() => fields.filter((f) => f.isActive), [fields]);
  const entityPresets = useMemo(
    () =>
      DYNAMIC_FIELD_PRESETS.filter(
        (preset) =>
          preset.entityKey === entityKey &&
          !fields.some((existing) => existing.fieldKey === preset.fieldKey),
      ),
    [entityKey, fields],
  );

  return (
    <Stack spacing={2.5}>
      <Card variant="outlined" sx={{ borderRadius: 3 }}>
        <CardContent sx={{ pb: '12px !important' }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.5}
            sx={{ justifyContent: 'space-between', alignItems: { md: 'center' }, mb: 1.5 }}
          >
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700 }} gutterBottom>
                طراح پویا (Dynamic Studio)
              </Typography>
              <Typography variant="body2" color="text.secondary">
                فیلدها و ستون‌های جدید را بدون تغییر کد برای انبار، کالاها، سفارش‌ها، مشتریان،
                مرجوعی‌ها و کالای کارکرده تعریف کنید.
              </Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Chip
                icon={<CheckCircle2 size={15} />}
                label={`${allFields.filter((f) => f.isActive).length.toLocaleString('fa-IR')} فیلد فعال در کل سیستم`}
                color="primary"
                variant="outlined"
              />
            </Stack>
          </Stack>
          <Tabs
            value={tab}
            onChange={(_, v) => {
              setTab(v);
              setError(null);
              setNotice(null);
            }}
          >
            <Tab value="fields" label="فیلدها و ستون‌های پویا" />
            <Tab value="menu" label="طراحی منوی پنل" />
            <Tab value="layouts" label="نماهای ذخیرهٔ جداول" />
          </Tabs>
        </CardContent>
      </Card>

      {error ? <Alert severity="error">{error}</Alert> : null}
      {notice ? <Alert severity="success">{notice}</Alert> : null}

      {tab === 'fields' ? (
        <Stack spacing={2.5}>
          {/* Entity Selector Dropdown & Quick Presets */}
          <Card variant="outlined" sx={{ borderRadius: 3 }}>
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={2}
                sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
              >
                <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 320 } }}>
                  <InputLabel id="dynamic-entity-select-label">انتخاب بخش / جدول هدف</InputLabel>
                  <Select
                    labelId="dynamic-entity-select-label"
                    label="انتخاب بخش / جدول هدف"
                    value={entityKey}
                    onChange={(e) => selectEntity(e.target.value as DynamicEntityKey)}
                  >
                    {ENTITY_OPTIONS.map(([key, label]) => {
                      const count = activeCountByEntity[key] ?? 0;
                      return (
                        <MenuItem key={key} value={key}>
                          <Stack
                            direction="row"
                            spacing={1}
                            sx={{
                              width: '100%',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <span>{label}</span>
                            {count > 0 ? (
                              <Chip
                                size="small"
                                color="primary"
                                variant="outlined"
                                label={`${count.toLocaleString('fa-IR')} فعال`}
                              />
                            ) : null}
                          </Stack>
                        </MenuItem>
                      );
                    })}
                  </Select>
                </FormControl>

                <TextField
                  size="small"
                  label="جست‌وجو در فیلدهای این بخش"
                  placeholder="نام یا کلید انگلیسی..."
                  value={fieldSearch}
                  onChange={(e) => setFieldSearch(e.target.value)}
                  sx={{ minWidth: { xs: '100%', sm: 240 } }}
                />
              </Stack>

              {entityPresets.length > 0 ? (
                <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px dashed', borderColor: 'divider' }}>
                  <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{ flexWrap: 'wrap', alignItems: 'center' }}
                  >
                    <Stack
                      direction="row"
                      spacing={0.5}
                      sx={{ alignItems: 'center', color: 'text.secondary' }}
                    >
                      <Sparkles size={15} />
                      <Typography variant="caption" sx={{ fontWeight: 700 }}>
                        قالب‌های آماده برای این بخش:
                      </Typography>
                    </Stack>
                    {entityPresets.map((preset) => (
                      <Chip
                        key={preset.fieldKey}
                        size="small"
                        clickable
                        variant="outlined"
                        icon={<Plus size={13} />}
                        label={preset.labelFa}
                        onClick={() => applyPreset(preset)}
                      />
                    ))}
                  </Stack>
                </Box>
              ) : null}
            </CardContent>
          </Card>

          {/* Existing Fields Table */}
          <Card variant="outlined" sx={{ borderRadius: 3 }}>
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 1.5 }}
              >
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  فیلدهای تعریف‌شده برای {DYNAMIC_ENTITY_LABELS[entityKey]}
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Plus size={16} />}
                  onClick={() => setDraft(emptyDraft(entityKey, (fields.length + 1) * 10))}
                >
                  فیلد جدید
                </Button>
              </Stack>

              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>ترتیب</TableCell>
                      <TableCell>کلید JSON</TableCell>
                      <TableCell>عنوان فارسی</TableCell>
                      <TableCell>نوع فیلد</TableCell>
                      <TableCell>نمایش</TableCell>
                      <TableCell>وضعیت</TableCell>
                      <TableCell align="left">عملیات</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {visibleFields.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          align="center"
                          sx={{ py: 3.5, color: 'text.secondary' }}
                        >
                          {loading
                            ? 'در حال بارگذاری...'
                            : fieldSearch.trim()
                              ? 'فیلدی با این جست‌وجو پیدا نشد.'
                              : 'هنوز فیلد پویایی برای این بخش تعریف نشده است. از قالب‌های آماده یا فرم پایین اولین فیلد را اضافه کنید.'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      visibleFields.map((field, index) => (
                        <TableRow
                          key={field.id}
                          hover
                          selected={draft.id === field.id}
                          sx={{ opacity: field.isActive ? 1 : 0.6 }}
                        >
                          <TableCell>
                            <Stack direction="row" spacing={0.25}>
                              <IconButton
                                size="small"
                                aria-label="انتقال به بالا"
                                disabled={saving || index === 0}
                                onClick={() => void handleMoveField(index, -1)}
                              >
                                <ArrowUp size={14} />
                              </IconButton>
                              <IconButton
                                size="small"
                                aria-label="انتقال به پایین"
                                disabled={saving || index === visibleFields.length - 1}
                                onClick={() => void handleMoveField(index, 1)}
                              >
                                <ArrowDown size={14} />
                              </IconButton>
                            </Stack>
                          </TableCell>
                          <TableCell
                            dir="ltr"
                            sx={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
                          >
                            {field.fieldKey}
                          </TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>{field.labelFa}</TableCell>
                          <TableCell>
                            {DYNAMIC_FIELD_TYPE_LABELS[field.fieldType] ?? field.fieldType}
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.5}>
                              {field.showInTable ? (
                                <Chip size="small" label="جدول" variant="outlined" />
                              ) : null}
                              {field.showInForm ? (
                                <Chip size="small" label="فرم" variant="outlined" />
                              ) : null}
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={field.isActive ? 'فعال' : 'غیرفعال'}
                              color={field.isActive ? 'success' : 'default'}
                            />
                          </TableCell>
                          <TableCell align="left">
                            <Stack
                              direction="row"
                              spacing={0.5}
                              sx={{ justifyContent: 'flex-end' }}
                            >
                              <Button size="small" onClick={() => editField(field)}>
                                ویرایش
                              </Button>
                              <Tooltip
                                title={field.isActive ? 'غیرفعال کردن موقت' : 'فعال‌سازی مجدد'}
                              >
                                <IconButton
                                  size="small"
                                  color={field.isActive ? 'warning' : 'success'}
                                  aria-label={
                                    field.isActive
                                      ? `غیرفعال کردن ${field.labelFa}`
                                      : `فعال‌سازی مجدد ${field.labelFa}`
                                  }
                                  disabled={saving}
                                  onClick={() => void handleToggleActive(field)}
                                >
                                  <Power size={15} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="حذف کامل (دائمی)">
                                <IconButton
                                  size="small"
                                  color="error"
                                  aria-label={`حذف دائمی ${field.labelFa}`}
                                  disabled={saving}
                                  onClick={() => setConfirmDelete(field)}
                                >
                                  <Trash2 size={15} />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </Box>
            </CardContent>
          </Card>

          {/* Field Editor + Live Preview Grid */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.35fr) minmax(0, 1fr)' },
              gap: 2.5,
              alignItems: 'start',
            }}
          >
            <FieldEditorCard
              entityKey={entityKey}
              draft={draft}
              saving={saving}
              onChange={setDraft}
              onSave={handleSaveField}
              onCancel={() => setDraft(emptyDraft(entityKey, (fields.length + 1) * 10))}
            />
            <LivePreviewPanel
              fields={activeFieldsForPreview}
              values={previewValues}
              onChange={setPreviewValues}
            />
          </Box>
        </Stack>
      ) : null}

      {tab === 'menu' ? (
        <Suspense fallback={<Typography variant="body2">در حال بارگذاری مدیریت منو...</Typography>}>
          <DynamicMenuTab
            menuGroups={menuGroups}
            saving={saving}
            onChange={setMenuGroups}
            onReset={() => setMenuGroups(defaultMenuGroups())}
            onSave={handleSaveMenu}
          />
        </Suspense>
      ) : null}

      {tab === 'layouts' ? (
        <Suspense
          fallback={<Typography variant="body2">در حال بارگذاری نماهای ذخیره‌شده...</Typography>}
        >
          <DynamicLayoutsTab
            selectedGridKey={selectedGridKey}
            layouts={layouts}
            loading={loading}
            onSelectGridKey={setSelectedGridKey}
            onDeleteLayout={async (id) => {
              setError(null);
              try {
                await deleteGridLayout(selectedGridKey, id);
                await loadLayouts(selectedGridKey);
                setNotice('نمای ذخیره‌شده حذف شد.');
              } catch (err) {
                setError(err instanceof Error ? err.message : 'حذف نمای ذخیره‌شده ناموفق بود.');
                throw err;
              }
            }}
          />
        </Suspense>
      ) : null}

      {/* Permanent Delete / Deactivate Confirmation Dialog */}
      <Dialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>حذف کامل فیلد پویا</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            آیا مطمئن هستید که می‌خواهید تعریف فیلد «{confirmDelete?.labelFa}» (
            <code>{confirmDelete?.fieldKey}</code>) را به‌صورت <strong>دائمی</strong> از سیستم حذف
            کنید؟
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            اگر فقط می‌خواهید موقتاً در فرم و جدول نمایش داده نشود، می‌توانید از گزینهٔ «فقط غیرفعال
            کن» استفاده کنید. با حذف کامل، تعریف این فیلد از دیتابیس پاک می‌شود.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(null)} disabled={saving}>
            انصراف
          </Button>
          {confirmDelete?.isActive ? (
            <Button
              color="warning"
              variant="outlined"
              disabled={saving}
              onClick={() => confirmDelete && void handleToggleActive(confirmDelete)}
            >
              فقط غیرفعال کن
            </Button>
          ) : null}
          <Button
            color="error"
            variant="contained"
            disabled={saving}
            onClick={() => confirmDelete && void handlePermanentDelete(confirmDelete)}
          >
            حذف دائمی
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
