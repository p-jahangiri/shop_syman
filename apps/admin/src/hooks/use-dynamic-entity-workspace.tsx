import { useCallback, useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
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
} from '../components/forms/dynamic-fields-form';
import type { WorkspaceColumn } from '../components/tables/workspace-data-table';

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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setError(null);
    },
    [fields, getRowId, valuesByRecord],
  );

  const closeDynamicDrawer = useCallback(() => {
    setDrawerTarget(null);
    setError(null);
  }, []);

  const handleSaveDrawer = useCallback(async () => {
    if (!drawerTarget || !writable) return;
    setSaving(true);
    setError(null);
    try {
      const result = await saveDynamicRecordValues(entityKey, drawerTarget.id, draftValues);
      setValuesByRecord((prev) => ({ ...prev, [drawerTarget.id]: result.values }));
      setDrawerTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیرهٔ فیلدهای پویا ناموفق بود.');
    } finally {
      setSaving(false);
    }
  }, [drawerTarget, entityKey, draftValues, writable]);

  const drawerElement = (
    <Drawer
      anchor="left"
      open={Boolean(drawerTarget)}
      onClose={closeDynamicDrawer}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 480 }, p: 2.5 } } }}
    >
      <Stack spacing={2} sx={{ height: '100%' }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <SlidersHorizontal size={18} />
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                فیلدهای پویا
              </Typography>
              {drawerTarget ? (
                <Typography variant="caption" color="text.secondary">
                  {drawerTarget.title}
                </Typography>
              ) : null}
            </Box>
          </Stack>
          <IconButton size="small" aria-label="بستن کشوی فیلدهای پویا" onClick={closeDynamicDrawer}>
            <X size={18} />
          </IconButton>
        </Stack>

        {!writable ? <Alert severity="info">دسترسی شما برای این بخش فقط‌خواندنی است.</Alert> : null}
        {error ? <Alert severity="error">{error}</Alert> : null}

        <Box sx={{ flex: 1, overflowY: 'auto', pt: 0.5 }}>
          <DynamicFieldsForm
            fields={fields}
            values={draftValues}
            onChange={setDraftValues}
            disabled={saving || !writable}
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
              disabled={saving || fields.length === 0}
              onClick={handleSaveDrawer}
            >
              {saving ? 'در حال ذخیره...' : 'ذخیره فیلدهای پویا'}
            </Button>
          ) : null}
        </Stack>
      </Stack>
    </Drawer>
  );

  return {
    fields,
    tableFields,
    hasDynamicFields: fields.length > 0,
    valuesByRecord,
    dynamicColumns,
    openDynamicDrawer,
    drawerElement,
    reloadFields: loadFields,
  };
}
