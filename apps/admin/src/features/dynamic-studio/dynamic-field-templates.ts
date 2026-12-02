import type {
  DynamicEntityKey,
  DynamicFieldOption,
  DynamicFieldType,
} from '../../api/contracts/dynamic-workspace';

export type DynamicFieldPreset = {
  entityKey: DynamicEntityKey;
  fieldKey: string;
  labelFa: string;
  labelEn: string;
  descriptionFa: string;
  fieldType: DynamicFieldType;
  sectionKey: string;
  options?: DynamicFieldOption[];
};

export const DYNAMIC_SECTION_OPTIONS = [
  { key: 'general', label: 'اطلاعات تکمیلی (general)' },
  { key: 'warehouse', label: 'انبار و لجستیک (warehouse)' },
  { key: 'pricing', label: 'قیمت و مالی (pricing)' },
  { key: 'specs', label: 'مشخصات اختصاصی (specs)' },
  { key: 'operations', label: 'عملیات و پیگیری (operations)' },
] as const;

export const DYNAMIC_FIELD_PRESETS: readonly DynamicFieldPreset[] = [
  {
    entityKey: 'inventory',
    fieldKey: 'shelf_code',
    labelFa: 'کد قفسه انبار',
    labelEn: 'Shelf Code',
    descriptionFa: 'محل فیزیکی کالا در انبار (مثال: A-12)',
    fieldType: 'text',
    sectionKey: 'warehouse',
  },
  {
    entityKey: 'inventory',
    fieldKey: 'supplier_name',
    labelFa: 'نام تأمین‌کننده',
    labelEn: 'Supplier',
    descriptionFa: 'تأمین‌کننده یا واردکنندهٔ آخرین پارت',
    fieldType: 'text',
    sectionKey: 'warehouse',
  },
  {
    entityKey: 'inventory',
    fieldKey: 'box_condition',
    labelFa: 'وضعیت پلمپ و جعبه',
    labelEn: 'Box Condition',
    descriptionFa: 'وضعیت ظاهری بسته‌بندی در انبار',
    fieldType: 'select',
    sectionKey: 'warehouse',
    options: [
      { value: 'sealed', labelFa: 'پلمپ کارخانه', labelEn: 'Factory Sealed' },
      { value: 'opened', labelFa: 'بازشده / تست‌شده', labelEn: 'Opened' },
      { value: 'damaged_box', labelFa: 'جعبه آسیب‌دیده', labelEn: 'Damaged Box' },
    ],
  },
  {
    entityKey: 'inventory',
    fieldKey: 'prep_cost_rial',
    labelFa: 'هزینه آماده‌سازی',
    labelEn: 'Prep Cost',
    descriptionFa: 'هزینهٔ جانبی بسته‌بندی یا تست به ریال',
    fieldType: 'money_rial',
    sectionKey: 'pricing',
  },
  {
    entityKey: 'product',
    fieldKey: 'origin_country',
    labelFa: 'کشور سازنده / پارت‌نامبر',
    labelEn: 'Origin / Region',
    descriptionFa: 'مثلاً ویتنام، هند، CH/A، ZAA',
    fieldType: 'text',
    sectionKey: 'specs',
  },
  {
    entityKey: 'product',
    fieldKey: 'review_video_url',
    labelFa: 'لینک ویدیوی بررسی',
    labelEn: 'Review Video URL',
    descriptionFa: 'نشانی ویدیوی معرفی یا آنباکسینگ',
    fieldType: 'url',
    sectionKey: 'general',
  },
  {
    entityKey: 'product',
    fieldKey: 'sales_tags',
    labelFa: 'برچسب‌های داخلی فروش',
    labelEn: 'Internal Sales Tags',
    descriptionFa: 'دسته‌بندی سریع برای تیم فروش',
    fieldType: 'multiselect',
    sectionKey: 'operations',
    options: [
      { value: 'hot', labelFa: 'پرفروش', labelEn: 'Hot' },
      { value: 'margin_high', labelFa: 'حاشیه سود بالا', labelEn: 'High Margin' },
      { value: 'clearance', labelFa: 'فروش فوری', labelEn: 'Clearance' },
    ],
  },
  {
    entityKey: 'order',
    fieldKey: 'courier_tracking',
    labelFa: 'کد رهگیری پیک / پست',
    labelEn: 'Courier Tracking',
    descriptionFa: 'شماره پیگیری مرسوله در سامانه پست یا تیپاکس',
    fieldType: 'text',
    sectionKey: 'operations',
  },
  {
    entityKey: 'order',
    fieldKey: 'needs_coordination_call',
    labelFa: 'نیاز به تماس هماهنگی',
    labelEn: 'Needs Call',
    descriptionFa: 'پیش از ارسال با مشتری تماس گرفته شود',
    fieldType: 'boolean',
    sectionKey: 'operations',
  },
  {
    entityKey: 'order',
    fieldKey: 'packing_note',
    labelFa: 'یادداشت بسته‌بندی',
    labelEn: 'Packing Note',
    descriptionFa: 'توضیحات داخلی برای واحد بسته‌بندی و ارسال',
    fieldType: 'textarea',
    sectionKey: 'warehouse',
  },
  {
    entityKey: 'customer',
    fieldKey: 'customer_tier',
    labelFa: 'سطح مشتری',
    labelEn: 'Customer Tier',
    descriptionFa: 'سطح وفاداری مشتری برای تخفیف یا پیگیری ویژه',
    fieldType: 'select',
    sectionKey: 'general',
    options: [
      { value: 'standard', labelFa: 'عادی', labelEn: 'Standard' },
      { value: 'silver', labelFa: 'نقره‌ای', labelEn: 'Silver' },
      { value: 'gold', labelFa: 'طلایی', labelEn: 'Gold' },
      { value: 'vip', labelFa: 'ویژه (VIP)', labelEn: 'VIP' },
    ],
  },
  {
    entityKey: 'customer',
    fieldKey: 'internal_note',
    labelFa: 'یادداشت داخلی مشتری',
    labelEn: 'Internal Note',
    descriptionFa: 'توضیحات اختصاصی تیم فروش و پشتیبانی',
    fieldType: 'textarea',
    sectionKey: 'operations',
  },
  {
    entityKey: 'return_request',
    fieldKey: 'tech_verdict',
    labelFa: 'نتیجه بررسی فنی',
    labelEn: 'Technical Verdict',
    descriptionFa: 'جمع‌بندی کارشناس فنی پس از دریافت کالا',
    fieldType: 'textarea',
    sectionKey: 'operations',
  },
  {
    entityKey: 'used_item',
    fieldKey: 'included_accessories',
    labelFa: 'لوازم همراه دستگاه',
    labelEn: 'Included Accessories',
    descriptionFa: 'اقلام موجود همراه گوشی یا کنسول کارکرده',
    fieldType: 'multiselect',
    sectionKey: 'specs',
    options: [
      { value: 'box', labelFa: 'جعبه اصلی', labelEn: 'Original Box' },
      { value: 'charger', labelFa: 'شارژر', labelEn: 'Charger' },
      { value: 'cable', labelFa: 'کابل', labelEn: 'Cable' },
      { value: 'case', labelFa: 'قاب / گلس', labelEn: 'Case / Glass' },
    ],
  },
];

const PERSIAN_LATIN: Record<string, string> = {
  ا: 'a',
  آ: 'a',
  ب: 'b',
  پ: 'p',
  ت: 't',
  ث: 's',
  ج: 'j',
  چ: 'ch',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'z',
  ر: 'r',
  ز: 'z',
  ژ: 'zh',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'z',
  ط: 't',
  ظ: 'z',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'q',
  ک: 'k',
  ك: 'k',
  گ: 'g',
  ل: 'l',
  م: 'm',
  ن: 'n',
  و: 'v',
  ه: 'h',
  ی: 'y',
  ي: 'y',
};

export function suggestFieldKey(source: string): string {
  const mapped = Array.from(source.trim().toLowerCase())
    .map((ch) => {
      if (/[a-z0-9]/.test(ch)) return ch;
      if (ch in PERSIAN_LATIN) return PERSIAN_LATIN[ch];
      return '_';
    })
    .join('')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (!mapped) return 'custom_field';
  return /^[a-z]/.test(mapped) ? mapped.slice(0, 60) : `f_${mapped}`.slice(0, 60);
}
