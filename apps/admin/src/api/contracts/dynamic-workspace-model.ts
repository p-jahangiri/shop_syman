export type DynamicEntityKey =
  | 'inventory'
  | 'serial_inventory'
  | 'product'
  | 'product_variant'
  | 'order'
  | 'customer'
  | 'used_item'
  | 'return_request'
  | 'ticket';

export type DynamicFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'money_rial'
  | 'boolean'
  | 'date'
  | 'select'
  | 'multiselect'
  | 'color'
  | 'url';

export type DynamicFieldOption = {
  value: string;
  labelFa: string;
  labelEn: string;
};

export type DynamicFieldValidation = {
  required?: boolean;
  min?: number | null;
  max?: number | null;
  minLength?: number | null;
  maxLength?: number | null;
  pattern?: string | null;
};

export type DynamicFieldDefinition = {
  id: string;
  entityKey: DynamicEntityKey;
  fieldKey: string;
  labelFa: string;
  labelEn: string;
  descriptionFa: string;
  fieldType: DynamicFieldType;
  optionsJson: string;
  validationJson: string;
  defaultValueJson?: string | null;
  sectionKey: string;
  showInTable: boolean;
  showInForm: boolean;
  filterable: boolean;
  sortable: boolean;
  readOnly: boolean;
  requiredPermission?: string | null;
  sortOrder: number;
  isActive: boolean;
  updatedBy: string;
  updatedAt: string;
  version: string;
};

export type DynamicFieldInput = {
  entityKey: DynamicEntityKey;
  fieldKey: string;
  labelFa: string;
  labelEn: string;
  descriptionFa: string;
  fieldType: DynamicFieldType;
  optionsJson: string;
  validationJson: string;
  defaultValueJson?: string | null;
  sectionKey: string;
  showInTable: boolean;
  showInForm: boolean;
  filterable: boolean;
  sortable: boolean;
  readOnly: boolean;
  requiredPermission?: string | null;
  sortOrder: number;
  isActive: boolean;
  version?: string | null;
};

export type SavedGridLayoutData = {
  visibleColumns?: string[];
  columnOrder?: string[];
  sort?: { key: string; direction: 'asc' | 'desc' };
  pageSize?: number;
};

export type AdminGridLayoutRecord = {
  id: string;
  gridKey: string;
  isShared: boolean;
  layoutName: string;
  layout: SavedGridLayoutData;
  isDefault: boolean;
  updatedBy: string;
  updatedAt: string;
  version: string;
};

export type DynamicMenuPageOverride = {
  id: string;
  label?: string;
  hidden?: boolean;
};

export type DynamicMenuGroupOverride = {
  id: string;
  label: string;
  pages: DynamicMenuPageOverride[];
};

export type DynamicMenuConfigData = {
  groups?: DynamicMenuGroupOverride[];
};

export const DYNAMIC_ENTITY_LABELS: Record<DynamicEntityKey, string> = {
  inventory: 'موجودی و انبار (Stock)',
  serial_inventory: 'انبار سریالی / IMEI',
  product: 'کالاها (Products)',
  product_variant: 'تنوع‌های کالا (Variants)',
  order: 'سفارش‌ها (Orders)',
  customer: 'مشتریان (Customers)',
  used_item: 'کالای کارکرده (Used Items)',
  return_request: 'درخواست‌های مرجوعی (RMA)',
  ticket: 'تیکت‌های پشتیبانی (Tickets)',
};

export const DYNAMIC_FIELD_TYPE_LABELS: Record<DynamicFieldType, string> = {
  text: 'متن کوتاه',
  textarea: 'متن چندخطی',
  number: 'عدد',
  money_rial: 'مبلغ (ریال / تومان)',
  boolean: 'بله / خیر (سوئیچ)',
  date: 'تاریخ',
  select: 'انتخاب تکی (لیست)',
  multiselect: 'انتخاب چندتایی',
  color: 'رنگ (Hex)',
  url: 'لینک (URL)',
};

export function parseFieldOptions(json: string | null | undefined): DynamicFieldOption[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseFieldValidation(json: string | null | undefined): DynamicFieldValidation {
  if (!json) return {};
  try {
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}
