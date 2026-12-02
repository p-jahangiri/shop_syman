import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Star } from 'lucide-react';
import {
  parseFieldOptions,
  parseFieldValidation,
  type DynamicFieldDefinition,
} from '../../api/contracts/dynamic-workspace';

const SECTION_LABELS: Record<string, string> = {
  general: 'اطلاعات تکمیلی',
  warehouse: 'انبار و لجستیک',
  pricing: 'قیمت و مالی',
  specs: 'مشخصات اختصاصی',
  operations: 'عملیات و پیگیری',
};

function formatRialToTomanHint(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  const digits = String(value).replace(/[^\d-]/g, '');
  if (!digits || digits === '-') return '';
  try {
    const rial = BigInt(digits);
    const toman = rial / 10n;
    return `معادل ${toman.toLocaleString('fa-IR')} تومان`;
  } catch {
    return '';
  }
}

export function validateDynamicValues(
  fields: readonly DynamicFieldDefinition[],
  values: Record<string, unknown>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    if (!field.isActive || !field.showInForm || field.readOnly) continue;
    const v = parseFieldValidation(field.validationJson);
    const raw = values[field.fieldKey];
    const empty =
      raw === null ||
      raw === undefined ||
      (typeof raw === 'string' && raw.trim() === '') ||
      (Array.isArray(raw) && raw.length === 0);

    if (v.required && empty) {
      errors[field.fieldKey] = `تکمیل «${field.labelFa}» الزامی است.`;
      continue;
    }
    if (empty) continue;

    if (field.fieldType === 'text' || field.fieldType === 'textarea') {
      const str = String(raw).trim();
      if (v.minLength != null && str.length < v.minLength) {
        errors[field.fieldKey] = `حداقل ${v.minLength} نویسه وارد کنید.`;
      } else if (v.maxLength != null && str.length > v.maxLength) {
        errors[field.fieldKey] = `حداکثر ${v.maxLength} نویسه مجاز است.`;
      } else if (v.pattern) {
        try {
          if (!new RegExp(v.pattern).test(str)) {
            errors[field.fieldKey] = 'قالب مقدار واردشده با الگوی تعریف‌شده مطابقت ندارد.';
          }
        } catch {
          // Ignore invalid regex on client; server validates authoritatively.
        }
      }
    } else if (field.fieldType === 'number') {
      const num = Number(raw);
      if (Number.isNaN(num)) {
        errors[field.fieldKey] = 'عدد معتبر وارد کنید.';
      } else {
        if (v.min != null && num < v.min) errors[field.fieldKey] = `حداقل مقدار مجاز ${v.min} است.`;
        if (v.max != null && num > v.max)
          errors[field.fieldKey] = `حداکثر مقدار مجاز ${v.max} است.`;
      }
    } else if (field.fieldType === 'money_rial') {
      const str = String(raw).trim();
      if (!/^-?\d+$/.test(str)) {
        errors[field.fieldKey] = 'مبلغ باید عدد صحیح به ریال باشد.';
      } else {
        const num = Number(str);
        if (v.min != null && num < v.min) errors[field.fieldKey] = `مبلغ کمتر از حداقل مجاز است.`;
        if (v.max != null && num > v.max) errors[field.fieldKey] = `مبلغ بیشتر از حداکثر مجاز است.`;
      }
    } else if (field.fieldType === 'url') {
      try {
        const parsed = new URL(String(raw).trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          errors[field.fieldKey] = 'لینک باید با http:// یا https:// شروع شود.';
        }
      } catch {
        errors[field.fieldKey] = 'نشانی لینک معتبر نیست.';
      }
    } else if (field.fieldType === 'color') {
      if (!/^#[0-9a-f]{6}$/i.test(String(raw).trim())) {
        errors[field.fieldKey] = 'کد رنگ باید ۶ رقمی باشد (مثال: #2563eb).';
      }
    } else if (field.fieldType === 'percent') {
      const num = Number(raw);
      const min = v.min ?? 0;
      const max = v.max ?? 100;
      if (Number.isNaN(num) || num < min || num > max) {
        errors[field.fieldKey] = `درصد باید بین ${min} تا ${max} باشد.`;
      }
    } else if (field.fieldType === 'rating') {
      const num = Number(raw);
      if (!Number.isInteger(num) || num < 1 || num > 5) {
        errors[field.fieldKey] = 'امتیاز باید عددی بین ۱ تا ۵ باشد.';
      }
    } else if (field.fieldType === 'phone') {
      const clean = String(raw).replace(/[\s-]/g, '').trim();
      if (!/^\+?[0-9۰-۹٠-٩]{7,15}$/.test(clean)) {
        errors[field.fieldKey] = 'شماره تماس معتبر وارد کنید.';
      }
    } else if (field.fieldType === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(raw).trim())) {
        errors[field.fieldKey] = 'نشانی ایمیل معتبر نیست.';
      }
    } else if (field.fieldType === 'national_code') {
      const normalized = String(raw)
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/-/g, '')
        .trim();
      let valid = /^\d{10}$/.test(normalized) && new Set(normalized).size > 1;
      if (valid) {
        let sum = 0;
        for (let i = 0; i < 9; i++) sum += Number(normalized[i]) * (10 - i);
        const rem = sum % 11;
        const check = Number(normalized[9]);
        valid = rem < 2 ? check === rem : check === 11 - rem;
      }
      if (!valid) {
        errors[field.fieldKey] = 'کد ملی ۱۰ رقمی معتبر نیست.';
      }
    } else if (field.fieldType === 'json') {
      if (typeof raw === 'string') {
        try {
          JSON.parse(raw);
        } catch {
          errors[field.fieldKey] = 'ساختار JSON معتبر نیست.';
        }
      }
    }
  }
  return errors;
}

export function formatDynamicFieldDisplay(field: DynamicFieldDefinition, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  switch (field.fieldType) {
    case 'boolean':
      return value === true ? 'بله' : 'خیر';
    case 'money_rial': {
      try {
        const toman = BigInt(String(value)) / 10n;
        return `${toman.toLocaleString('fa-IR')} تومان`;
      } catch {
        return String(value);
      }
    }
    case 'select': {
      const options = parseFieldOptions(field.optionsJson);
      const found = options.find((opt) => opt.value === String(value));
      return found ? found.labelFa : String(value);
    }
    case 'multiselect': {
      if (!Array.isArray(value) || value.length === 0) return '—';
      const options = parseFieldOptions(field.optionsJson);
      const map = new Map(options.map((o) => [o.value, o.labelFa]));
      return value.map((item) => map.get(String(item)) ?? String(item)).join('، ');
    }
    case 'percent':
      return `${Number(value).toLocaleString('fa-IR')}٪`;
    case 'rating':
      return `${Number(value).toLocaleString('fa-IR')} از ۵`;
    case 'tags':
      return Array.isArray(value) && value.length ? value.map(String).join('، ') : '—';
    case 'json':
      return typeof value === 'string' ? value : JSON.stringify(value);
    default:
      return String(value);
  }
}

export function DynamicFieldCell({
  field,
  value,
}: {
  field: DynamicFieldDefinition;
  value: unknown;
}) {
  if (value === null || value === undefined || value === '') {
    return <span style={{ opacity: 0.45 }}>—</span>;
  }
  if (field.fieldType === 'color' && typeof value === 'string') {
    return (
      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
        <Box
          sx={{
            width: 14,
            height: 14,
            borderRadius: '50%',
            bgcolor: value,
            border: '1px solid rgba(0,0,0,0.2)',
            flexShrink: 0,
          }}
        />
        <span dir="ltr" style={{ fontSize: '0.82rem', fontFamily: 'monospace' }}>
          {value}
        </span>
      </Stack>
    );
  }
  if (field.fieldType === 'boolean') {
    return (
      <Chip
        size="small"
        label={value === true ? 'بله' : 'خیر'}
        color={value === true ? 'success' : 'default'}
        variant="outlined"
      />
    );
  }
  if (field.fieldType === 'url' && typeof value === 'string') {
    return (
      <a href={value} target="_blank" rel="noreferrer" dir="ltr" style={{ fontSize: '0.82rem' }}>
        {value.replace(/^https?:\/\//, '').slice(0, 32)}
      </a>
    );
  }
  if (field.fieldType === 'phone' && typeof value === 'string') {
    return (
      <a href={`tel:${value}`} dir="ltr" style={{ fontSize: '0.84rem' }}>
        {value}
      </a>
    );
  }
  if (field.fieldType === 'email' && typeof value === 'string') {
    return (
      <a href={`mailto:${value}`} dir="ltr" style={{ fontSize: '0.82rem' }}>
        {value}
      </a>
    );
  }
  if (field.fieldType === 'percent') {
    return (
      <Chip size="small" label={`${Number(value).toLocaleString('fa-IR')}٪`} variant="outlined" />
    );
  }
  if (field.fieldType === 'rating') {
    const score = Math.max(0, Math.min(5, Math.round(Number(value))));
    return (
      <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center', color: 'warning.main' }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={14}
            fill={star <= score ? 'currentColor' : 'none'}
            strokeWidth={1.75}
          />
        ))}
      </Stack>
    );
  }
  if (field.fieldType === 'tags' && Array.isArray(value)) {
    return (
      <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {value.slice(0, 3).map((tag) => (
          <Chip key={String(tag)} size="small" label={String(tag)} variant="outlined" />
        ))}
        {value.length > 3 ? <Chip size="small" label={`+${value.length - 3}`} /> : null}
      </Stack>
    );
  }
  if (field.fieldType === 'json') {
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    return (
      <code dir="ltr" style={{ fontSize: '0.78rem' }}>
        {text.slice(0, 36)}
        {text.length > 36 ? '…' : ''}
      </code>
    );
  }
  if (field.fieldType === 'multiselect' && Array.isArray(value)) {
    const options = parseFieldOptions(field.optionsJson);
    const map = new Map(options.map((o) => [o.value, o.labelFa]));
    return (
      <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {value.slice(0, 3).map((item) => (
          <Chip key={String(item)} size="small" label={map.get(String(item)) ?? String(item)} />
        ))}
        {value.length > 3 ? <Chip size="small" label={`+${value.length - 3}`} /> : null}
      </Stack>
    );
  }
  return <span>{formatDynamicFieldDisplay(field, value)}</span>;
}

export function DynamicFieldsForm({
  fields,
  values,
  onChange,
  disabled = false,
  errors,
}: {
  fields: readonly DynamicFieldDefinition[];
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  disabled?: boolean;
  errors?: Record<string, string>;
}) {
  const formFields = useMemo(
    () =>
      fields.filter((f) => f.isActive && f.showInForm).sort((a, b) => a.sortOrder - b.sortOrder),
    [fields],
  );

  const sections = useMemo(() => {
    const grouped = new Map<string, DynamicFieldDefinition[]>();
    for (const field of formFields) {
      const key = field.sectionKey || 'general';
      const list = grouped.get(key) ?? [];
      list.push(field);
      grouped.set(key, list);
    }
    return [...grouped.entries()];
  }, [formFields]);

  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});

  if (!formFields.length) {
    return (
      <Box
        sx={{
          p: 2.5,
          borderRadius: 2,
          border: '1px dashed',
          borderColor: 'divider',
          textAlign: 'center',
          color: 'text.secondary',
        }}
      >
        <Typography variant="body2">
          هنوز فیلد پویایی برای این بخش تعریف نشده است. از بخش «ساختار و فیلدهای پویا» می‌توانید
          فیلد جدید اضافه کنید.
        </Typography>
      </Box>
    );
  }

  const updateField = (key: string, val: unknown) => {
    onChange({ ...values, [key]: val });
  };

  return (
    <Stack spacing={2}>
      {sections.map(([sectionKey, items]) => (
        <Box
          key={sectionKey}
          sx={{
            p: 2,
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
          }}
        >
          <Typography
            variant="subtitle2"
            sx={{ mb: 1.75, fontWeight: 700, color: 'text.secondary', display: 'flex', gap: 1 }}
          >
            <span>{SECTION_LABELS[sectionKey] ?? sectionKey}</span>
            <Chip size="small" label={items.length.toLocaleString('fa-IR')} variant="outlined" />
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
              gap: 2,
            }}
          >
            {items.map((field) => {
              const validation = parseFieldValidation(field.validationJson);
              const options = parseFieldOptions(field.optionsJson);
              const isDisabled = disabled || field.readOnly;
              const rawVal = values[field.fieldKey];
              const errorText = errors?.[field.fieldKey];
              const helper = errorText || field.descriptionFa || undefined;

              if (field.fieldType === 'boolean') {
                return (
                  <Box
                    key={field.fieldKey}
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      px: 1.25,
                      py: 0.75,
                      borderRadius: 1.5,
                      bgcolor: 'action.hover',
                    }}
                  >
                    <FormControlLabel
                      control={
                        <Switch
                          checked={Boolean(rawVal)}
                          disabled={isDisabled}
                          onChange={(e) => updateField(field.fieldKey, e.target.checked)}
                        />
                      }
                      label={field.labelFa}
                    />
                    {helper ? (
                      <FormHelperText error={Boolean(errorText)}>{helper}</FormHelperText>
                    ) : null}
                  </Box>
                );
              }

              if (field.fieldType === 'select') {
                const strVal = typeof rawVal === 'string' ? rawVal : '';
                return (
                  <FormControl
                    key={field.fieldKey}
                    fullWidth
                    size="small"
                    required={validation.required}
                    error={Boolean(errorText)}
                  >
                    <InputLabel>{field.labelFa}</InputLabel>
                    <Select
                      label={field.labelFa}
                      value={strVal}
                      disabled={isDisabled}
                      onChange={(e) => updateField(field.fieldKey, e.target.value || null)}
                    >
                      <MenuItem value="">
                        <em>انتخاب نشده</em>
                      </MenuItem>
                      {options.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>
                          {opt.labelFa}
                        </MenuItem>
                      ))}
                    </Select>
                    {helper ? <FormHelperText>{helper}</FormHelperText> : null}
                  </FormControl>
                );
              }

              if (field.fieldType === 'multiselect') {
                const arrVal = Array.isArray(rawVal) ? rawVal.map(String) : [];
                const labelMap = new Map(options.map((o) => [o.value, o.labelFa]));
                return (
                  <FormControl
                    key={field.fieldKey}
                    fullWidth
                    size="small"
                    required={validation.required}
                    error={Boolean(errorText)}
                  >
                    <InputLabel>{field.labelFa}</InputLabel>
                    <Select
                      multiple
                      label={field.labelFa}
                      value={arrVal}
                      disabled={isDisabled}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateField(field.fieldKey, typeof val === 'string' ? val.split(',') : val);
                      }}
                      renderValue={(selected) => (
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                          {(selected as string[]).map((val) => (
                            <Chip key={val} size="small" label={labelMap.get(val) ?? val} />
                          ))}
                        </Box>
                      )}
                    >
                      {options.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>
                          <Checkbox checked={arrVal.includes(opt.value)} size="small" />
                          <ListItemText primary={opt.labelFa} />
                        </MenuItem>
                      ))}
                    </Select>
                    {helper ? <FormHelperText>{helper}</FormHelperText> : null}
                  </FormControl>
                );
              }

              if (field.fieldType === 'color') {
                const colorVal =
                  typeof rawVal === 'string' && /^#[0-9a-f]{6}$/i.test(rawVal) ? rawVal : '#2563eb';
                return (
                  <Stack
                    key={field.fieldKey}
                    direction="row"
                    spacing={1.25}
                    sx={{ alignItems: 'center' }}
                  >
                    <input
                      type="color"
                      aria-label={`انتخاب رنگ ${field.labelFa}`}
                      value={colorVal}
                      disabled={isDisabled}
                      onChange={(e) => updateField(field.fieldKey, e.target.value)}
                      style={{
                        width: 40,
                        height: 38,
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                      }}
                    />
                    <TextField
                      fullWidth
                      size="small"
                      label={field.labelFa}
                      value={typeof rawVal === 'string' ? rawVal : ''}
                      disabled={isDisabled}
                      required={validation.required}
                      error={Boolean(errorText)}
                      helperText={helper}
                      slotProps={{ htmlInput: { dir: 'ltr', placeholder: '#2563eb' } }}
                      onChange={(e) => updateField(field.fieldKey, e.target.value || null)}
                    />
                  </Stack>
                );
              }

              if (field.fieldType === 'money_rial') {
                const tomanHint = formatRialToTomanHint(rawVal);
                return (
                  <TextField
                    key={field.fieldKey}
                    fullWidth
                    size="small"
                    label={`${field.labelFa} (ریال)`}
                    value={rawVal === null || rawVal === undefined ? '' : String(rawVal)}
                    disabled={isDisabled}
                    required={validation.required}
                    error={Boolean(errorText)}
                    helperText={
                      errorText ||
                      [tomanHint, field.descriptionFa].filter(Boolean).join(' · ') ||
                      undefined
                    }
                    slotProps={{ htmlInput: { dir: 'ltr', inputMode: 'numeric' } }}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^\d-]/g, '');
                      updateField(field.fieldKey, clean === '' ? null : clean);
                    }}
                  />
                );
              }

              if (field.fieldType === 'number') {
                return (
                  <TextField
                    key={field.fieldKey}
                    fullWidth
                    size="small"
                    type="number"
                    label={field.labelFa}
                    value={rawVal === null || rawVal === undefined ? '' : String(rawVal)}
                    disabled={isDisabled}
                    required={validation.required}
                    error={Boolean(errorText)}
                    helperText={helper}
                    slotProps={{
                      htmlInput: {
                        dir: 'ltr',
                        min: validation.min ?? undefined,
                        max: validation.max ?? undefined,
                      },
                    }}
                    onChange={(e) =>
                      updateField(
                        field.fieldKey,
                        e.target.value === '' ? null : Number(e.target.value),
                      )
                    }
                  />
                );
              }

              if (field.fieldType === 'date') {
                return (
                  <TextField
                    key={field.fieldKey}
                    fullWidth
                    size="small"
                    type="date"
                    label={field.labelFa}
                    value={typeof rawVal === 'string' ? rawVal : ''}
                    disabled={isDisabled}
                    required={validation.required}
                    error={Boolean(errorText)}
                    helperText={helper}
                    slotProps={{ inputLabel: { shrink: true } }}
                    onChange={(e) => updateField(field.fieldKey, e.target.value || null)}
                  />
                );
              }

              if (field.fieldType === 'datetime') {
                const dtVal = typeof rawVal === 'string' ? rawVal.slice(0, 16) : '';
                return (
                  <TextField
                    key={field.fieldKey}
                    fullWidth
                    size="small"
                    type="datetime-local"
                    label={field.labelFa}
                    value={dtVal}
                    disabled={isDisabled}
                    required={validation.required}
                    error={Boolean(errorText)}
                    helperText={helper}
                    slotProps={{ inputLabel: { shrink: true } }}
                    onChange={(e) => updateField(field.fieldKey, e.target.value || null)}
                  />
                );
              }

              if (field.fieldType === 'percent') {
                return (
                  <TextField
                    key={field.fieldKey}
                    fullWidth
                    size="small"
                    type="number"
                    label={`${field.labelFa} (٪)`}
                    value={rawVal === null || rawVal === undefined ? '' : String(rawVal)}
                    disabled={isDisabled}
                    required={validation.required}
                    error={Boolean(errorText)}
                    helperText={helper}
                    slotProps={{
                      htmlInput: {
                        dir: 'ltr',
                        min: validation.min ?? 0,
                        max: validation.max ?? 100,
                        step: '0.1',
                      },
                    }}
                    onChange={(e) =>
                      updateField(
                        field.fieldKey,
                        e.target.value === '' ? null : Number(e.target.value),
                      )
                    }
                  />
                );
              }

              if (field.fieldType === 'rating') {
                const current = typeof rawVal === 'number' ? rawVal : Number(rawVal) || 0;
                return (
                  <Box
                    key={field.fieldKey}
                    sx={{
                      px: 1.25,
                      py: 0.75,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: errorText ? 'error.main' : 'divider',
                    }}
                  >
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      {field.labelFa} {validation.required ? '*' : ''}
                    </Typography>
                    <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center', mt: 0.25 }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <IconButton
                          key={star}
                          size="small"
                          disabled={isDisabled}
                          aria-label={`امتیاز ${star} از ۵`}
                          sx={{ color: star <= current ? 'warning.main' : 'action.disabled' }}
                          onClick={() =>
                            updateField(field.fieldKey, current === star ? null : star)
                          }
                        >
                          <Star size={18} fill={star <= current ? 'currentColor' : 'none'} />
                        </IconButton>
                      ))}
                    </Stack>
                    {helper ? (
                      <FormHelperText error={Boolean(errorText)}>{helper}</FormHelperText>
                    ) : null}
                  </Box>
                );
              }

              if (field.fieldType === 'tags') {
                const currentTags = Array.isArray(rawVal) ? rawVal.map(String) : [];
                const inputText = tagDrafts[field.fieldKey] ?? '';
                const addTag = () => {
                  const trimmed = inputText.trim();
                  if (!trimmed || currentTags.includes(trimmed)) {
                    setTagDrafts((prev) => ({ ...prev, [field.fieldKey]: '' }));
                    return;
                  }
                  updateField(field.fieldKey, [...currentTags, trimmed]);
                  setTagDrafts((prev) => ({ ...prev, [field.fieldKey]: '' }));
                };
                return (
                  <Box key={field.fieldKey} sx={{ gridColumn: { sm: '1 / -1' } }}>
                    <TextField
                      fullWidth
                      size="small"
                      label={field.labelFa}
                      placeholder="برچسب بنویسید و Enter بزنید..."
                      value={inputText}
                      disabled={isDisabled}
                      required={validation.required && currentTags.length === 0}
                      error={Boolean(errorText)}
                      helperText={helper}
                      onChange={(e) =>
                        setTagDrafts((prev) => ({ ...prev, [field.fieldKey]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addTag();
                        }
                      }}
                      onBlur={addTag}
                    />
                    {currentTags.length > 0 ? (
                      <Stack
                        direction="row"
                        spacing={0.5}
                        useFlexGap
                        sx={{ flexWrap: 'wrap', mt: 1 }}
                      >
                        {currentTags.map((tag) => (
                          <Chip
                            key={tag}
                            size="small"
                            label={tag}
                            onDelete={
                              isDisabled
                                ? undefined
                                : () =>
                                    updateField(
                                      field.fieldKey,
                                      currentTags.filter((t) => t !== tag),
                                    )
                            }
                          />
                        ))}
                      </Stack>
                    ) : null}
                  </Box>
                );
              }

              if (
                field.fieldType === 'phone' ||
                field.fieldType === 'email' ||
                field.fieldType === 'national_code'
              ) {
                const placeholder =
                  field.fieldType === 'phone'
                    ? '09123456789'
                    : field.fieldType === 'email'
                      ? 'name@example.com'
                      : '0013520849';
                return (
                  <TextField
                    key={field.fieldKey}
                    fullWidth
                    size="small"
                    type={
                      field.fieldType === 'email'
                        ? 'email'
                        : field.fieldType === 'phone'
                          ? 'tel'
                          : 'text'
                    }
                    label={field.labelFa}
                    value={typeof rawVal === 'string' ? rawVal : ''}
                    disabled={isDisabled}
                    required={validation.required}
                    error={Boolean(errorText)}
                    helperText={helper}
                    slotProps={{
                      htmlInput: {
                        dir: 'ltr',
                        placeholder,
                        maxLength: field.fieldType === 'national_code' ? 10 : undefined,
                      },
                    }}
                    onChange={(e) => updateField(field.fieldKey, e.target.value || null)}
                  />
                );
              }

              if (field.fieldType === 'json') {
                const jsonStr =
                  typeof rawVal === 'string'
                    ? rawVal
                    : rawVal !== null && rawVal !== undefined
                      ? JSON.stringify(rawVal, null, 2)
                      : '';
                return (
                  <TextField
                    key={field.fieldKey}
                    fullWidth
                    size="small"
                    multiline
                    minRows={3}
                    sx={{ gridColumn: { sm: '1 / -1' } }}
                    label={`${field.labelFa} (JSON)`}
                    value={jsonStr}
                    disabled={isDisabled}
                    required={validation.required}
                    error={Boolean(errorText)}
                    helperText={helper}
                    slotProps={{
                      htmlInput: {
                        dir: 'ltr',
                        style: { fontFamily: 'monospace', fontSize: '0.84rem' },
                        placeholder: '{"key": "value"}',
                      },
                    }}
                    onChange={(e) => updateField(field.fieldKey, e.target.value || null)}
                  />
                );
              }

              return (
                <TextField
                  key={field.fieldKey}
                  fullWidth
                  size="small"
                  multiline={field.fieldType === 'textarea'}
                  minRows={field.fieldType === 'textarea' ? 3 : undefined}
                  sx={field.fieldType === 'textarea' ? { gridColumn: { sm: '1 / -1' } } : undefined}
                  label={field.labelFa}
                  value={typeof rawVal === 'string' ? rawVal : ''}
                  disabled={isDisabled}
                  required={validation.required}
                  error={Boolean(errorText)}
                  helperText={helper}
                  slotProps={
                    field.fieldType === 'url'
                      ? { htmlInput: { dir: 'ltr', placeholder: 'https://...' } }
                      : undefined
                  }
                  onChange={(e) => updateField(field.fieldKey, e.target.value || null)}
                />
              );
            })}
          </Box>
        </Box>
      ))}
    </Stack>
  );
}
