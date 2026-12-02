import {
  Box,
  Button,
  Card,
  CardContent,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { Plus, Save, Trash2, Wand2 } from 'lucide-react';
import {
  DYNAMIC_ENTITY_LABELS,
  DYNAMIC_FIELD_TYPE_LABELS,
  type DynamicEntityKey,
  type DynamicFieldOption,
  type DynamicFieldType,
} from '../../api/contracts/dynamic-workspace-model';
import { DYNAMIC_SECTION_OPTIONS, suggestFieldKey } from './dynamic-field-templates';

const FIELD_TYPE_OPTIONS = Object.entries(DYNAMIC_FIELD_TYPE_LABELS) as [
  DynamicFieldType,
  string,
][];

export type FieldDraft = {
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
  min: string;
  max: string;
  minLength: string;
  maxLength: string;
  pattern: string;
  defaultValue: string;
  sortOrder: number;
  isActive: boolean;
  options: DynamicFieldOption[];
  version?: string | null;
};

export function emptyDraft(entityKey: DynamicEntityKey, nextOrder: number): FieldDraft {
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
    min: '',
    max: '',
    minLength: '',
    maxLength: '',
    pattern: '',
    defaultValue: '',
    sortOrder: nextOrder,
    isActive: true,
    options: [],
    version: null,
  };
}

export function serializeDefaultValue(fieldType: DynamicFieldType, raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (fieldType === 'boolean') return JSON.stringify(trimmed === 'true' || trimmed === '1');
  if (fieldType === 'number' || fieldType === 'percent' || fieldType === 'rating') {
    const n = Number(trimmed);
    return Number.isNaN(n) ? null : JSON.stringify(n);
  }
  return JSON.stringify(trimmed);
}

export function parseDefaultDisplay(json: string | null | undefined): string {
  if (!json) return '';
  try {
    const parsed = JSON.parse(json);
    return parsed === null || parsed === undefined ? '' : String(parsed);
  } catch {
    return json;
  }
}

export function FieldEditorCard({
  entityKey,
  draft,
  saving,
  onChange,
  onSave,
  onCancel,
}: {
  entityKey: DynamicEntityKey;
  draft: FieldDraft;
  saving: boolean;
  onChange: (next: FieldDraft) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <Card variant="outlined" sx={{ borderRadius: 3 }}>
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
          {draft.id
            ? `ویرایش فیلد: ${draft.fieldKey}`
            : `تعریف فیلد جدید برای ${DYNAMIC_ENTITY_LABELS[entityKey]}`}
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
            gap: 2,
          }}
        >
          <TextField
            size="small"
            label="عنوان فارسی"
            value={draft.labelFa}
            required
            onChange={(e) => onChange({ ...draft, labelFa: e.target.value })}
          />
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'flex-start' }}>
            <TextField
              fullWidth
              size="small"
              label="کلید انگلیسی (JSON Key)"
              value={draft.fieldKey}
              disabled={Boolean(draft.id)}
              required
              slotProps={{ htmlInput: { dir: 'ltr', placeholder: 'shelf_code' } }}
              helperText="فقط حروف کوچک انگلیسی، عدد و _"
              onChange={(e) => onChange({ ...draft, fieldKey: e.target.value.toLowerCase() })}
            />
            {!draft.id ? (
              <Tooltip title="تولید خودکار کلید از عنوان فارسی">
                <span>
                  <IconButton
                    size="small"
                    aria-label="تولید خودکار کلید"
                    disabled={!draft.labelFa.trim()}
                    onClick={() => onChange({ ...draft, fieldKey: suggestFieldKey(draft.labelFa) })}
                    sx={{ mt: 0.5 }}
                  >
                    <Wand2 size={17} />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}
          </Stack>

          <FormControl size="small">
            <InputLabel>نوع فیلد</InputLabel>
            <Select
              label="نوع فیلد"
              value={draft.fieldType}
              onChange={(e) =>
                onChange({ ...draft, fieldType: e.target.value as DynamicFieldType })
              }
            >
              {FIELD_TYPE_OPTIONS.map(([type, label]) => (
                <MenuItem key={type} value={type}>
                  {label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small">
            <InputLabel>گروه/بخش فرم</InputLabel>
            <Select
              label="گروه/بخش فرم"
              value={draft.sectionKey}
              onChange={(e) => onChange({ ...draft, sectionKey: e.target.value })}
            >
              {DYNAMIC_SECTION_OPTIONS.map((sec) => (
                <MenuItem key={sec.key} value={sec.key}>
                  {sec.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            size="small"
            label="عنوان انگلیسی (اختیاری)"
            value={draft.labelEn}
            slotProps={{ htmlInput: { dir: 'ltr' } }}
            onChange={(e) => onChange({ ...draft, labelEn: e.target.value })}
          />
          <TextField
            size="small"
            label="مقدار پیش‌فرض (اختیاری)"
            value={draft.defaultValue}
            onChange={(e) => onChange({ ...draft, defaultValue: e.target.value })}
          />

          {draft.fieldType === 'number' ||
          draft.fieldType === 'money_rial' ||
          draft.fieldType === 'percent' ? (
            <>
              <TextField
                size="small"
                type="number"
                label="حداقل مقدار مجاز"
                value={draft.min}
                slotProps={{ htmlInput: { dir: 'ltr' } }}
                onChange={(e) => onChange({ ...draft, min: e.target.value })}
              />
              <TextField
                size="small"
                type="number"
                label="حداکثر مقدار مجاز"
                value={draft.max}
                slotProps={{ htmlInput: { dir: 'ltr' } }}
                onChange={(e) => onChange({ ...draft, max: e.target.value })}
              />
            </>
          ) : null}

          {draft.fieldType === 'text' || draft.fieldType === 'textarea' ? (
            <>
              <TextField
                size="small"
                type="number"
                label="حداقل طول متن"
                value={draft.minLength}
                slotProps={{ htmlInput: { dir: 'ltr' } }}
                onChange={(e) => onChange({ ...draft, minLength: e.target.value })}
              />
              <TextField
                size="small"
                type="number"
                label="حداکثر طول متن"
                value={draft.maxLength}
                slotProps={{ htmlInput: { dir: 'ltr' } }}
                onChange={(e) => onChange({ ...draft, maxLength: e.target.value })}
              />
              <TextField
                size="small"
                label="الگوی Regex (اختیاری)"
                value={draft.pattern}
                slotProps={{ htmlInput: { dir: 'ltr', placeholder: '^[A-Z]-\\d+$' } }}
                sx={{ gridColumn: { sm: '1 / -1' } }}
                onChange={(e) => onChange({ ...draft, pattern: e.target.value })}
              />
            </>
          ) : null}

          <TextField
            size="small"
            label="راهنمای فیلد برای کاربر (اختیاری)"
            value={draft.descriptionFa}
            sx={{ gridColumn: { sm: '1 / -1' } }}
            onChange={(e) => onChange({ ...draft, descriptionFa: e.target.value })}
          />
        </Box>

        {draft.fieldType === 'select' || draft.fieldType === 'multiselect' ? (
          <Box sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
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
                  onChange({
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
                      onChange({ ...draft, options: next });
                    }}
                  />
                  <TextField
                    size="small"
                    label="برچسب فارسی"
                    value={opt.labelFa}
                    onChange={(e) => {
                      const next = [...draft.options];
                      next[idx] = { ...opt, labelFa: e.target.value };
                      onChange({ ...draft, options: next });
                    }}
                  />
                  <IconButton
                    size="small"
                    color="error"
                    aria-label="حذف گزینه"
                    onClick={() =>
                      onChange({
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

        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', mt: 2 }}>
          <FormControlLabel
            control={
              <Switch
                checked={draft.showInTable}
                onChange={(e) => onChange({ ...draft, showInTable: e.target.checked })}
              />
            }
            label="ستون در جدول"
          />
          <FormControlLabel
            control={
              <Switch
                checked={draft.showInForm}
                onChange={(e) => onChange({ ...draft, showInForm: e.target.checked })}
              />
            }
            label="نمایش در فرم"
          />
          <FormControlLabel
            control={
              <Switch
                checked={draft.filterable}
                onChange={(e) => onChange({ ...draft, filterable: e.target.checked })}
              />
            }
            label="قابل فیلتر در جدول"
          />
          <FormControlLabel
            control={
              <Switch
                checked={draft.required}
                onChange={(e) => onChange({ ...draft, required: e.target.checked })}
              />
            }
            label="اجباری"
          />
          <FormControlLabel
            control={
              <Switch
                checked={draft.readOnly}
                onChange={(e) => onChange({ ...draft, readOnly: e.target.checked })}
              />
            }
            label="فقط‌خواندنی"
          />
          <FormControlLabel
            control={
              <Switch
                checked={draft.isActive}
                onChange={(e) => onChange({ ...draft, isActive: e.target.checked })}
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
            onClick={onSave}
          >
            {draft.id ? 'ذخیره تغییرات فیلد' : 'ثبت فیلد جدید'}
          </Button>
          {draft.id ? (
            <Button variant="outlined" onClick={onCancel}>
              انصراف
            </Button>
          ) : null}
        </Stack>
      </CardContent>
    </Card>
  );
}
