import { useCallback, useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Save, SlidersHorizontal, X } from 'lucide-react';
import {
  listDynamicFields,
  readDynamicValuesBatch,
  saveDynamicRecordValues,
  type DynamicEntityKey,
  type DynamicFieldDefinition,
} from '../api/contracts/dynamic-workspace';
import {
  DynamicFieldCell,
  DynamicFieldsForm,
  formatDynamicFieldDisplay,
  validateDynamicValues,
} from '../components/forms/dynamic-fields-form';
import type { WorkspaceColumn } from '../components/tables/workspace-data-table';
import { DynamicFilterBar } from '../components/tables/dynamic-filter-bar';
import {
  countActiveDynamicFilters,
  matchesDynamicFilters,
  type DynamicFilterState,
} from '../utils/dynamic-filter';

function parseDefaultValue(json: string | null | undefined): unknown {
  if (!json) return undefined;
  try {
    return JSON.parse(json);
  } catch {
    return json;
  }
}

export function useDynamicEntityWorkspace<Row>(
  entityKey: DynamicEntityKey,
  rows: readonly Row[],
  getRowId: (row: Row) => string,
  options?: { writable?: boolean },
) {
  const writable = options?.writable ?? true;
  const [fields, setFields] = useState<DynamicFieldDefinition[]>([]);
  const [valuesByRecord, setValuesByRecord] = useState<Record<string, Record<string, unknown>>>({});
  const [drawerTarget, setDrawerTarget] = useState<{ id: string; title: string } | null>(null);
  const [draftValues, setDraftValues] = useState<Record<string, unknown>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState('');
  const [dynamicFilters, setDynamicFilters] = useState<DynamicFilterState>({});

  const loadFields = useCallback(async () => {
    try {
      const response = await listDynamicFields(entityKey, false);
      setFields(response.items);
    } catch {
      // Non-blocking: core table still operates even if dynamic metadata is unavailable.
    }
  }, [entityKey]);

  useEffect(() => {
    void loadFields();
  }, [loadFields]);

  const rowIdsKey = useMemo(() => rows.map(getRowId).filter(Boolean).join(','), [rows, getRowId]);

  useEffect(() => {
    if (!fields.length || !rowIdsKey) return;
    let active = true;
    const ids = rowIdsKey.split(',').filter(Boolean);
    void readDynamicValuesBatch(entityKey, ids)
      .then((res) => {
        if (active) setValuesByRecord(res.items ?? {});
      })
      .catch(() => {
        // Keep previous values on transient read failure.
      });
    return () => {
      active = false;
    };
  }, [entityKey, fields.length, rowIdsKey]);

  const tableFields = useMemo(
    () =>
      fields.filter((f) => f.isActive && f.showInTable).sort((a, b) => a.sortOrder - b.sortOrder),
    [fields],
  );

  const dynamicColumns = useMemo<WorkspaceColumn<Row, string>[]>(() => {
    return tableFields.map((field) => ({
      key: `dyn_${field.fieldKey}`,
      label: field.labelFa,
      type:
        field.fieldType === 'money_rial'
          ? 'money'
          : field.fieldType === 'number'
            ? 'number'
            : 'custom',
      sortable: false,
      filter: 'none',
      mobilePriority: 'hidden',
      formatter: (row: Row) => {
        const id = getRowId(row);
        const value = valuesByRecord[id]?.[field.fieldKey];
        return <DynamicFieldCell field={field} value={value} />;
      },
      tooltip: (row: Row) => {
        const id = getRowId(row);
        return formatDynamicFieldDisplay(field, valuesByRecord[id]?.[field.fieldKey]);
      },
    }));
  }, [tableFields, valuesByRecord, getRowId]);

  const openDynamicDrawer = useCallback(
    (row: Row, title: string) => {
      const id = getRowId(row);
      const existing = valuesByRecord[id] ?? {};
      const next: Record<string, unknown> = { ...existing };
      for (const field of fields) {
        if (next[field.fieldKey] === undefined && field.defaultValueJson) {
          const defVal = parseDefaultValue(field.defaultValueJson);
          if (defVal !== undefined) next[field.fieldKey] = defVal;
        }
      }
      setDrawerTarget({ id, title });
      setDraftValues(next);
      setFieldErrors({});
      setError(null);
    },
    [fields, getRowId, valuesByRecord],
  );

  const closeDynamicDrawer = useCallback(() => {
    setDrawerTarget(null);
    setFieldErrors({});
    setError(null);
  }, []);

  const handleSaveDrawer = useCallback(async () => {
    if (!drawerTarget || !writable) return;
    const validationErrors = validateDynamicValues(fields, draftValues);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError('لطفاً خطاهای مشخص‌شده در فیلدها را اصلاح کنید.');
      return;
    }
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      const result = await saveDynamicRecordValues(entityKey, drawerTarget.id, draftValues);
      setValuesByRecord((prev) => ({ ...prev, [drawerTarget.id]: result.values }));
      setSavedNotice(`فیلدهای پویای «${drawerTarget.title}» ذخیره شد.`);
      setDrawerTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیرهٔ فیلدهای پویا ناموفق بود.');
    } finally {
      setSaving(false);
    }
  }, [drawerTarget, entityKey, draftValues, fields, writable]);

  const formFieldsCount = fields.filter((f) => f.isActive && f.showInForm).length;
  const filledCount = fields.filter((f) => {
    if (!f.isActive || !f.showInForm) return false;
    const val = draftValues[f.fieldKey];
    return (
      val !== null && val !== undefined && val !== '' && (!Array.isArray(val) || val.length > 0)
    );
  }).length;

  const drawerElement = (
    <>
      <Drawer
        anchor="left"
        open={Boolean(drawerTarget)}
        onClose={closeDynamicDrawer}
        slotProps={{ paper: { sx: { width: { xs: '100%', sm: 520 }, p: 2.5 } } }}
      >
        <Stack spacing={2} sx={{ height: '100%' }}>
          <Stack
            direction="row"
            sx={{
              justifyContent: 'space-between',
              alignItems: 'center',
              pb: 1.5,
              borderBottom: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: 2,
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SlidersHorizontal size={18} />
              </Box>
              <Box>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    فیلدهای پویا
                  </Typography>
                  {formFieldsCount > 0 ? (
                    <Chip
                      size="small"
                      label={`${filledCount.toLocaleString('fa-IR')} از ${formFieldsCount.toLocaleString('fa-IR')}`}
                      variant="outlined"
                    />
                  ) : null}
                </Stack>
                {drawerTarget ? (
                  <Typography variant="caption" color="text.secondary">
                    {drawerTarget.title}
                  </Typography>
                ) : null}
              </Box>
            </Stack>
            <IconButton
              size="small"
              aria-label="بستن کشوی فیلدهای پویا"
              onClick={closeDynamicDrawer}
            >
              <X size={18} />
            </IconButton>
          </Stack>

          {!writable ? (
            <Alert severity="info">دسترسی شما برای این بخش فقط‌خواندنی است.</Alert>
          ) : null}
          {error ? <Alert severity="error">{error}</Alert> : null}

          <Box sx={{ flex: 1, overflowY: 'auto', pt: 0.5 }}>
            <DynamicFieldsForm
              fields={fields}
              values={draftValues}
              onChange={(next) => {
                setDraftValues(next);
                if (Object.keys(fieldErrors).length) setFieldErrors({});
              }}
              disabled={saving || !writable}
              errors={fieldErrors}
            />
          </Box>

          <Stack
            direction="row"
            spacing={1.5}
            sx={{
              justifyContent: 'flex-end',
              pt: 1.5,
              borderTop: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Button variant="outlined" onClick={closeDynamicDrawer} disabled={saving}>
              بستن
            </Button>
            {writable ? (
              <Button
                variant="contained"
                startIcon={<Save size={16} />}
                disabled={saving || formFieldsCount === 0}
                onClick={handleSaveDrawer}
              >
                {saving ? 'در حال ذخیره...' : 'ذخیره فیلدهای پویا'}
              </Button>
            ) : null}
          </Stack>
        </Stack>
      </Drawer>
      <Snackbar
        open={Boolean(savedNotice)}
        autoHideDuration={4000}
        onClose={() => setSavedNotice('')}
      >
        <Alert severity="success" onClose={() => setSavedNotice('')}>
          {savedNotice}
        </Alert>
      </Snackbar>
    </>
  );

  const filterableFields = useMemo(
    () =>
      fields.filter((f) => f.isActive && f.filterable).sort((a, b) => a.sortOrder - b.sortOrder),
    [fields],
  );

  const filteredRows = useMemo(() => {
    if (!filterableFields.length || countActiveDynamicFilters(dynamicFilters) === 0) {
      return rows;
    }
    return rows.filter((row) =>
      matchesDynamicFilters(filterableFields, valuesByRecord[getRowId(row)], dynamicFilters),
    );
  }, [rows, filterableFields, valuesByRecord, getRowId, dynamicFilters]);

  const filterBarElement =
    filterableFields.length > 0 ? (
      <DynamicFilterBar
        fields={filterableFields}
        filters={dynamicFilters}
        onChange={setDynamicFilters}
        filteredCount={filteredRows.length}
        totalCount={rows.length}
      />
    ) : null;

  return {
    fields,
    tableFields,
    filterableFields,
    hasDynamicFields: fields.length > 0,
    valuesByRecord,
    dynamicColumns,
    dynamicFilters,
    setDynamicFilters,
    filteredRows,
    filterBarElement,
    openDynamicDrawer,
    drawerElement,
    reloadFields: loadFields,
  };
}
