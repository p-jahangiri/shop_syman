import { useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Plus, Save, Trash2 } from 'lucide-react';
import { DynamicLayoutsTab } from '../../features/dynamic-studio/dynamic-layouts-tab';
import { DynamicMenuTab } from '../../features/dynamic-studio/dynamic-menu-tab';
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
  type DynamicFieldOption,
  type DynamicFieldType,
  type DynamicMenuGroupOverride,
} from '../../api/contracts/dynamic-workspace';
import { DynamicFieldsForm } from '../../components/forms/dynamic-fields-form';
import { navigation, navigationGroups } from '../../layout/admin-navigation';

const ENTITY_OPTIONS = Object.entries(DYNAMIC_ENTITY_LABELS) as [DynamicEntityKey, string][];
const FIELD_TYPE_OPTIONS = Object.entries(DYNAMIC_FIELD_TYPE_LABELS) as [
  DynamicFieldType,
  string,
][];

type FieldDraft = {
  id: string | null;
  entityKey: DynamicEntityKey;
  fieldKey: string;
  labelFa: string;
  labelEn: string;
  descriptionFa: string;
  fieldType: DynamicFieldType;
  sectionKey: string;
  showInTable: boolean;
  showInForm: boolean;
  filterable: boolean;
  sortable: boolean;
  readOnly: boolean;
  required: boolean;
  sortOrder: number;
  isActive: boolean;
  options: DynamicFieldOption[];
  version?: string | null;
};

function emptyDraft(entityKey: DynamicEntityKey, nextOrder: number): FieldDraft {
  return {
    id: null,
    entityKey,
    fieldKey: '',
    labelFa: '',
    labelEn: '',
    descriptionFa: '',
    fieldType: 'text',
    sectionKey: 'general',
    showInTable: true,
    showInForm: true,
    filterable: true,
    sortable: false,
    readOnly: false,
    required: false,
    sortOrder: nextOrder,
    isActive: true,
    options: [],
    version: null,
  };
}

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
  const [fields, setFields] = useState<DynamicFieldDefinition[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [draft, setDraft] = useState<FieldDraft>(() => emptyDraft('inventory', 10));
  const [previewValues, setPreviewValues] = useState<Record<string, unknown>>({});

  // Menu tab state
  const [menuGroups, setMenuGroups] = useState<DynamicMenuGroupOverride[]>(defaultMenuGroups);
  const [menuVersion, setMenuVersion] = useState<string | null>(null);

  // Layouts tab state
  const [selectedGridKey, setSelectedGridKey] = useState('inventory');
  const [layouts, setLayouts] = useState<AdminGridLayoutRecord[]>([]);

  const loadFields = async (targetEntity: DynamicEntityKey) => {
    setLoading(true);
    setError(null);
    try {
      const response = await listDynamicFields(targetEntity, true);
      setFields(response.items);
      setDraft(emptyDraft(targetEntity, (response.items.length + 1) * 10));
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
      if (res.config?.groups?.length) {
        setMenuGroups(res.config.groups);
      } else {
        setMenuGroups(defaultMenuGroups());
      }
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
    if (tab === 'fields') void loadFields(entityKey);
    if (tab === 'menu') void loadMenu();
    if (tab === 'layouts') void loadLayouts(selectedGridKey);
  }, [tab, entityKey, selectedGridKey]);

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
      sortOrder: field.sortOrder,
      isActive: field.isActive,
      options: parseFieldOptions(field.optionsJson),
      version: field.version,
    });
    setNotice(null);
    setError(null);
  };

  const handleSaveField = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await saveDynamicField(draft.id, {
        entityKey: draft.entityKey,
        fieldKey: draft.fieldKey.trim(),
        labelFa: draft.labelFa.trim(),
        labelEn: draft.labelEn.trim(),
        descriptionFa: draft.descriptionFa.trim(),
        fieldType: draft.fieldType,
        optionsJson: JSON.stringify(draft.options),
        validationJson: JSON.stringify({ required: draft.required }),
        defaultValueJson: null,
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
          : 'فیلد پویا با موفقیت ساخته شد و فوراً در فرم و جدول فعال است.',
      );
      await loadFields(entityKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیرهٔ فیلد پویا ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivateField = async (id: string) => {
    setSaving(true);
    setError(null);
    try {
      await deleteDynamicField(id);
      setNotice('فیلد غیرفعال شد (داده‌های قبلی در JSON حفظ می‌شوند).');
      await loadFields(entityKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'غیرفعال‌سازی فیلد ناموفق بود.');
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

  const activeFieldsForPreview = useMemo(() => fields.filter((f) => f.isActive), [fields]);

  return (
    <Stack spacing={2.5}>
      <Card variant="outlined">
        <CardContent sx={{ pb: '12px !important' }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }} gutterBottom>
            طراح پویا (Dynamic Studio)
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            فیلدها و ستون‌های جدید را بدون تغییر کد برای انبار، کالاها، سفارش‌ها و مشتریان تعریف
            کنید؛ چیدمان جداول و منوی پنل را به‌صورت زنده مدیریت کنید.
          </Typography>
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
          <Card variant="outlined">
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={2}
                sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
              >
                <FormControl size="small" sx={{ minWidth: 260 }}>
                  <InputLabel>بخش / موجودیت هدف</InputLabel>
                  <Select
                    label="بخش / موجودیت هدف"
                    value={entityKey}
                    onChange={(e) => setEntityKey(e.target.value as DynamicEntityKey)}
                  >
                    {ENTITY_OPTIONS.map(([key, label]) => (
                      <MenuItem key={key} value={key}>
                        {label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <Button
                  variant="outlined"
                  startIcon={<Plus size={16} />}
                  onClick={() => setDraft(emptyDraft(entityKey, (fields.length + 1) * 10))}
                >
                  فیلد جدید
                </Button>
              </Stack>

              <Box sx={{ mt: 2, overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>کلید JSON</TableCell>
                      <TableCell>عنوان فارسی</TableCell>
                      <TableCell>نوع فیلد</TableCell>
                      <TableCell>نمایش</TableCell>
                      <TableCell>وضعیت</TableCell>
                      <TableCell align="left">عملیات</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {fields.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          align="center"
                          sx={{ py: 3, color: 'text.secondary' }}
                        >
                          {loading
                            ? 'در حال بارگذاری...'
                            : 'هنوز فیلد پویایی برای این بخش تعریف نشده است.'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      fields.map((field) => (
                        <TableRow key={field.id} hover selected={draft.id === field.id}>
                          <TableCell dir="ltr" sx={{ fontFamily: 'monospace' }}>
                            {field.fieldKey}
                          </TableCell>
                          <TableCell>{field.labelFa}</TableCell>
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
                              {field.isActive ? (
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => handleDeactivateField(field.id)}
                                >
                                  <Trash2 size={15} />
                                </IconButton>
                              ) : null}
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

          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
                {draft.id
                  ? `ویرایش فیلد: ${draft.fieldKey}`
                  : `تعریف فیلد جدید برای ${DYNAMIC_ENTITY_LABELS[entityKey]}`}
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
                  gap: 2,
                }}
              >
                <TextField
                  size="small"
                  label="کلید انگلیسی (JSON Key)"
                  value={draft.fieldKey}
                  disabled={Boolean(draft.id)}
                  required
                  slotProps={{ htmlInput: { dir: 'ltr', placeholder: 'shelf_code' } }}
                  helperText="فقط حروف کوچک انگلیسی، عدد و _ (مثال: shelf_code)"
                  onChange={(e) => setDraft({ ...draft, fieldKey: e.target.value.toLowerCase() })}
                />
                <TextField
                  size="small"
                  label="عنوان فارسی"
                  value={draft.labelFa}
                  required
                  onChange={(e) => setDraft({ ...draft, labelFa: e.target.value })}
                />
                <TextField
                  size="small"
                  label="عنوان انگلیسی (اختیاری)"
                  value={draft.labelEn}
                  slotProps={{ htmlInput: { dir: 'ltr' } }}
                  onChange={(e) => setDraft({ ...draft, labelEn: e.target.value })}
                />
                <FormControl size="small">
                  <InputLabel>نوع فیلد</InputLabel>
                  <Select
                    label="نوع فیلد"
                    value={draft.fieldType}
                    onChange={(e) =>
                      setDraft({ ...draft, fieldType: e.target.value as DynamicFieldType })
                    }
                  >
                    {FIELD_TYPE_OPTIONS.map(([type, label]) => (
                      <MenuItem key={type} value={type}>
                        {label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  label="گروه/بخش فرم (Section)"
                  value={draft.sectionKey}
                  slotProps={{ htmlInput: { dir: 'ltr', placeholder: 'general' } }}
                  onChange={(e) => setDraft({ ...draft, sectionKey: e.target.value })}
                />
                <TextField
                  size="small"
                  type="number"
                  label="ترتیب نمایش"
                  value={draft.sortOrder}
                  onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) })}
                />
                <TextField
                  size="small"
                  label="راهنمای فیلد (اختیاری)"
                  value={draft.descriptionFa}
                  sx={{ gridColumn: { md: '1 / -1' } }}
                  onChange={(e) => setDraft({ ...draft, descriptionFa: e.target.value })}
                />
              </Box>

              {draft.fieldType === 'select' || draft.fieldType === 'multiselect' ? (
                <Box sx={{ mt: 2, p: 1.5, borderRadius: 1.5, bgcolor: 'action.hover' }}>
                  <Stack
                    direction="row"
                    sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1 }}
                  >
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      گزینه‌های انتخابی
                    </Typography>
                    <Button
                      size="small"
                      startIcon={<Plus size={14} />}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          options: [...draft.options, { value: '', labelFa: '', labelEn: '' }],
                        })
                      }
                    >
                      افزودن گزینه
                    </Button>
                  </Stack>
                  <Stack spacing={1}>
                    {draft.options.map((opt, idx) => (
                      <Stack
                        key={idx}
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        sx={{ alignItems: 'center' }}
                      >
                        <TextField
                          size="small"
                          label="مقدار (انگلیسی)"
                          value={opt.value}
                          slotProps={{ htmlInput: { dir: 'ltr' } }}
                          onChange={(e) => {
                            const next = [...draft.options];
                            next[idx] = { ...opt, value: e.target.value };
                            setDraft({ ...draft, options: next });
                          }}
                        />
                        <TextField
                          size="small"
                          label="برچسب فارسی"
                          value={opt.labelFa}
                          onChange={(e) => {
                            const next = [...draft.options];
                            next[idx] = { ...opt, labelFa: e.target.value };
                            setDraft({ ...draft, options: next });
                          }}
                        />
                        <TextField
                          size="small"
                          label="برچسب انگلیسی"
                          value={opt.labelEn}
                          slotProps={{ htmlInput: { dir: 'ltr' } }}
                          onChange={(e) => {
                            const next = [...draft.options];
                            next[idx] = { ...opt, labelEn: e.target.value };
                            setDraft({ ...draft, options: next });
                          }}
                        />
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              options: draft.options.filter((_, i) => i !== idx),
                            })
                          }
                        >
                          <Trash2 size={15} />
                        </IconButton>
                      </Stack>
                    ))}
                  </Stack>
                </Box>
              ) : null}

              <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', mt: 2 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={draft.showInTable}
                      onChange={(e) => setDraft({ ...draft, showInTable: e.target.checked })}
                    />
                  }
                  label="نمایش به‌عنوان ستون در جدول"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={draft.showInForm}
                      onChange={(e) => setDraft({ ...draft, showInForm: e.target.checked })}
                    />
                  }
                  label="نمایش در فرم ویرایش"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={draft.required}
                      onChange={(e) => setDraft({ ...draft, required: e.target.checked })}
                    />
                  }
                  label="اجباری"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={draft.readOnly}
                      onChange={(e) => setDraft({ ...draft, readOnly: e.target.checked })}
                    />
                  }
                  label="فقط‌خواندنی"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={draft.isActive}
                      onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                    />
                  }
                  label="فعال"
                />
              </Stack>

              <Stack direction="row" spacing={1.5} sx={{ mt: 2.5 }}>
                <Button
                  variant="contained"
                  startIcon={<Save size={16} />}
                  disabled={saving || !draft.fieldKey.trim() || !draft.labelFa.trim()}
                  onClick={handleSaveField}
                >
                  {draft.id ? 'ذخیره تغییرات فیلد' : 'ثبت فیلد جدید'}
                </Button>
                {draft.id ? (
                  <Button
                    variant="outlined"
                    onClick={() => setDraft(emptyDraft(entityKey, (fields.length + 1) * 10))}
                  >
                    انصراف از ویرایش
                  </Button>
                ) : null}
              </Stack>
            </CardContent>
          </Card>

          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
                پیش‌نمایش زندهٔ فرم ({DYNAMIC_ENTITY_LABELS[entityKey]})
              </Typography>
              <DynamicFieldsForm
                fields={activeFieldsForPreview}
                values={previewValues}
                onChange={setPreviewValues}
              />
            </CardContent>
          </Card>
        </Stack>
      ) : null}

      {tab === 'menu' ? (
        <DynamicMenuTab
          menuGroups={menuGroups}
          saving={saving}
          onChange={setMenuGroups}
          onReset={() => setMenuGroups(defaultMenuGroups())}
          onSave={handleSaveMenu}
        />
      ) : null}

      {tab === 'layouts' ? (
        <DynamicLayoutsTab
          selectedGridKey={selectedGridKey}
          layouts={layouts}
          loading={loading}
          onSelectGridKey={setSelectedGridKey}
          onDeleteLayout={async (id) => {
            await deleteGridLayout(selectedGridKey, id);
            await loadLayouts(selectedGridKey);
          }}
        />
      ) : null}
    </Stack>
  );
}
