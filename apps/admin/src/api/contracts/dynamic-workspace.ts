import { api, save } from '../api';
import type {
  AdminGridLayoutRecord,
  DynamicEntityKey,
  DynamicFieldDefinition,
  DynamicFieldInput,
  DynamicFieldType,
  DynamicMenuConfigData,
  SavedGridLayoutData,
} from './dynamic-workspace-model';

export * from './dynamic-workspace-model';

export async function listDynamicFields(entityKey?: DynamicEntityKey, includeInactive = false) {
  const params = new URLSearchParams();
  if (entityKey) params.set('entityKey', entityKey);
  if (includeInactive) params.set('includeInactive', 'true');
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return api<{
    entities: DynamicEntityKey[];
    fieldTypes: DynamicFieldType[];
    items: DynamicFieldDefinition[];
  }>(`/admin/dynamic/fields${suffix}`);
}

export async function saveDynamicField(id: string | null, input: DynamicFieldInput) {
  if (id) {
    return save<DynamicFieldDefinition>(
      `/admin/dynamic/fields/${encodeURIComponent(id)}`,
      input,
      'PUT',
    );
  }
  return save<DynamicFieldDefinition>('/admin/dynamic/fields', input, 'POST');
}

export async function deleteDynamicField(id: string, permanent = false) {
  const suffix = permanent ? '?permanent=true' : '';
  return api<void>(`/admin/dynamic/fields/${encodeURIComponent(id)}${suffix}`, {
    method: 'DELETE',
  });
}

export async function listGridLayouts(gridKey: string) {
  return api<{ items: AdminGridLayoutRecord[] }>(
    `/admin/dynamic/grid-layouts/${encodeURIComponent(gridKey)}`,
  );
}

export async function saveGridLayout(
  gridKey: string,
  id: string | null,
  input: {
    layoutName: string;
    layout: SavedGridLayoutData;
    isDefault: boolean;
    isShared: boolean;
    version?: string | null;
  },
) {
  const path = id
    ? `/admin/dynamic/grid-layouts/${encodeURIComponent(gridKey)}/${encodeURIComponent(id)}`
    : `/admin/dynamic/grid-layouts/${encodeURIComponent(gridKey)}`;
  return save<AdminGridLayoutRecord>(path, input, id ? 'PUT' : 'POST');
}

export async function deleteGridLayout(gridKey: string, id: string) {
  return api<void>(
    `/admin/dynamic/grid-layouts/${encodeURIComponent(gridKey)}/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}

export async function readDynamicMenuConfig() {
  return api<{ version?: string | null; config: DynamicMenuConfigData }>('/admin/dynamic/menu');
}

export async function saveDynamicMenuConfig(
  config: DynamicMenuConfigData,
  version?: string | null,
) {
  return save<{ version: string }>(
    '/admin/dynamic/menu',
    { config, version: version ?? null },
    'PUT',
  );
}

export async function readDynamicValuesBatch(entityKey: DynamicEntityKey, recordIds: string[]) {
  if (!recordIds.length) return { items: {} as Record<string, Record<string, unknown>> };
  return save<{ items: Record<string, Record<string, unknown>> }>(
    `/admin/dynamic/values/${encodeURIComponent(entityKey)}/batch`,
    { recordIds },
    'POST',
  );
}

export async function saveDynamicRecordValues(
  entityKey: DynamicEntityKey,
  recordId: string,
  values: Record<string, unknown>,
) {
  return save<{ entityKey: string; recordId: string; values: Record<string, unknown> }>(
    `/admin/dynamic/values/${encodeURIComponent(entityKey)}/${encodeURIComponent(recordId)}`,
    { values },
    'PUT',
  );
}
