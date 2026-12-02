import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Collapse from '@mui/material/Collapse';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Filter, X } from 'lucide-react';
import { useState } from 'react';
import {
  parseFieldOptions,
  type DynamicFieldDefinition,
} from '../../api/contracts/dynamic-workspace-model';
import { countActiveDynamicFilters, type DynamicFilterState } from '../../utils/dynamic-filter';

export function DynamicFilterBar({
  fields,
  filters,
  onChange,
  filteredCount,
  totalCount,
}: {
  fields: readonly DynamicFieldDefinition[];
  filters: DynamicFilterState;
  onChange: (next: DynamicFilterState) => void;
  filteredCount: number;
  totalCount: number;
}) {
  const [open, setOpen] = useState(false);
  const activeCount = countActiveDynamicFilters(filters);

  if (!fields.length) return null;

  const update = (key: string, value: string) => {
    const next = { ...filters };
    if (!value) delete next[key];
    else next[key] = value;
    onChange(next);
  };

  return (
    <Box
      sx={{
        mb: 1.5,
        px: 1.5,
        py: 1,
        borderRadius: 2,
        border: '1px solid',
        borderColor: activeCount > 0 ? 'primary.main' : 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Button
            size="small"
            variant={open || activeCount > 0 ? 'contained' : 'outlined'}
            startIcon={<Filter size={14} />}
            onClick={() => setOpen((v) => !v)}
          >
            فیلتر فیلدهای پویا
          </Button>
          {activeCount > 0 ? (
            <Chip
              size="small"
              color="primary"
              label={`${activeCount.toLocaleString('fa-IR')} فیلتر فعال · ${filteredCount.toLocaleString('fa-IR')} از ${totalCount.toLocaleString('fa-IR')}`}
            />
          ) : (
            <Typography variant="caption" color="text.secondary">
              {fields.length.toLocaleString('fa-IR')} فیلد قابل فیلتر
            </Typography>
          )}
        </Stack>
        {activeCount > 0 ? (
          <Button
            size="small"
            color="inherit"
            startIcon={<X size={14} />}
            onClick={() => onChange({})}
          >
            پاک کردن فیلترها
          </Button>
        ) : null}
      </Stack>

      <Collapse in={open}>
        <Box
          sx={{
            mt: 1.5,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
            gap: 1.25,
          }}
        >
          {fields.map((field) => {
            const val = filters[field.fieldKey] ?? '';

            if (field.fieldType === 'boolean') {
              return (
                <FormControl key={field.fieldKey} size="small" fullWidth>
                  <InputLabel>{field.labelFa}</InputLabel>
                  <Select
                    label={field.labelFa}
                    value={val}
                    onChange={(e) => update(field.fieldKey, e.target.value)}
                  >
                    <MenuItem value="">همه</MenuItem>
                    <MenuItem value="true">بله</MenuItem>
                    <MenuItem value="false">خیر</MenuItem>
                  </Select>
                </FormControl>
              );
            }

            if (field.fieldType === 'select' || field.fieldType === 'multiselect') {
              const opts = parseFieldOptions(field.optionsJson);
              return (
                <FormControl key={field.fieldKey} size="small" fullWidth>
                  <InputLabel>{field.labelFa}</InputLabel>
                  <Select
                    label={field.labelFa}
                    value={val}
                    onChange={(e) => update(field.fieldKey, e.target.value)}
                  >
                    <MenuItem value="">همه</MenuItem>
                    {opts.map((opt) => (
                      <MenuItem key={opt.value} value={opt.value}>
                        {opt.labelFa || opt.value}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              );
            }

            if (field.fieldType === 'rating') {
              return (
                <FormControl key={field.fieldKey} size="small" fullWidth>
                  <InputLabel>{field.labelFa}</InputLabel>
                  <Select
                    label={field.labelFa}
                    value={val}
                    onChange={(e) => update(field.fieldKey, e.target.value)}
                  >
                    <MenuItem value="">همه</MenuItem>
                    {[5, 4, 3, 2, 1].map((n) => (
                      <MenuItem key={n} value={String(n)}>
                        {n.toLocaleString('fa-IR')} ستاره
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              );
            }

            return (
              <TextField
                key={field.fieldKey}
                size="small"
                fullWidth
                label={field.labelFa}
                value={val}
                placeholder="جست‌وجو..."
                onChange={(e) => update(field.fieldKey, e.target.value)}
              />
            );
          })}
        </Box>
      </Collapse>
    </Box>
  );
}
