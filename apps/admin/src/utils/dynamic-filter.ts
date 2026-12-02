import type { DynamicFieldDefinition } from '../api/contracts/dynamic-workspace-model.ts';

export type DynamicFilterState = Record<string, string>;

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeFilterText(raw: string): string {
  let out = raw.trim().toLowerCase();
  for (let i = 0; i < 10; i++) {
    out = out.replaceAll(PERSIAN_DIGITS[i], String(i)).replaceAll(ARABIC_DIGITS[i], String(i));
  }
  return out.replaceAll('ي', 'ی').replaceAll('ك', 'ک');
}

export function countActiveDynamicFilters(filters: DynamicFilterState): number {
  let count = 0;
  for (const val of Object.values(filters)) {
    if (val && val.trim() !== '') count += 1;
  }
  return count;
}

export function matchesDynamicFilters(
  fields: readonly DynamicFieldDefinition[],
  recordValues: Record<string, unknown> | undefined,
  filters: DynamicFilterState,
): boolean {
  for (const field of fields) {
    const rawFilter = filters[field.fieldKey];
    if (!rawFilter || rawFilter.trim() === '') continue;

    const filterVal = normalizeFilterText(rawFilter);
    const val = recordValues?.[field.fieldKey];

    if (val === null || val === undefined || val === '') return false;

    if (field.fieldType === 'boolean') {
      const boolVal = val === true || val === 'true' || val === '1';
      if (filterVal === 'true' && !boolVal) return false;
      if (filterVal === 'false' && boolVal) return false;
      continue;
    }

    if (field.fieldType === 'select') {
      if (normalizeFilterText(String(val)) !== filterVal) return false;
      continue;
    }

    if (field.fieldType === 'multiselect' || field.fieldType === 'tags') {
      const items = Array.isArray(val) ? val.map((x) => normalizeFilterText(String(x))) : [];
      if (field.fieldType === 'multiselect') {
        if (!items.includes(filterVal)) return false;
      } else {
        if (!items.some((item) => item.includes(filterVal))) return false;
      }
      continue;
    }

    if (field.fieldType === 'rating') {
      if (Number(val) !== Number(filterVal)) return false;
      continue;
    }

    const textVal =
      typeof val === 'object' ? JSON.stringify(val) : normalizeFilterText(String(val));
    if (!normalizeFilterText(textVal).includes(filterVal)) return false;
  }
  return true;
}
