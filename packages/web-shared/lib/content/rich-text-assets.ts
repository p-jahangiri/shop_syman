export interface RichTextFontOption {
  id: string;
  family: string;
  cssFamily: string;
  labelFa: string;
  labelEn: string;
  category: 'persian' | 'bilingual' | 'display' | 'latin' | 'mono';
  sampleFa: string;
  sampleEn: string;
}

export const RICH_TEXT_FONTS: readonly RichTextFontOption[] = [
  {
    id: 'vazirmatn',
    family: 'Vazirmatn',
    cssFamily: "'Vazirmatn', system-ui, sans-serif",
    labelFa: 'وزیرمتن (استاندارد)',
    labelEn: 'Vazirmatn (Default)',
    category: 'persian',
    sampleFa: 'فروشگاه هوشمند سایمان',
    sampleEn: 'Sayman Smart Store',
  },
  {
    id: 'noto-arabic',
    family: 'Noto Sans Arabic',
    cssFamily: "'Noto Sans Arabic', 'Vazirmatn', sans-serif",
    labelFa: 'نوتو سنس عربی (رسمی)',
    labelEn: 'Noto Sans Arabic',
    category: 'persian',
    sampleFa: 'طراحی خوانا و رسمی',
    sampleEn: 'Clean Editorial Style',
  },
  {
    id: 'rubik',
    family: 'Rubik',
    cssFamily: "'Rubik', 'Vazirmatn', sans-serif",
    labelFa: 'روبیک (نرم و مدرن)',
    labelEn: 'Rubik (Modern)',
    category: 'bilingual',
    sampleFa: 'معرفی محصول و مقایسه',
    sampleEn: 'Product Showcase 2026',
  },
  {
    id: 'lalezar',
    family: 'Lalezar',
    cssFamily: "'Lalezar', 'Vazirmatn', sans-serif",
    labelFa: 'لاله‌زار (تیتر و بنر)',
    labelEn: 'Lalezar (Display)',
    category: 'display',
    sampleFa: 'جشنواره فروش ویژه!',
    sampleEn: 'SPECIAL OFFER',
  },
  {
    id: 'amiri',
    family: 'Amiri',
    cssFamily: "'Amiri', 'Vazirmatn', serif",
    labelFa: 'امیری (کلاسیک)',
    labelEn: 'Amiri (Classic Serif)',
    category: 'persian',
    sampleFa: 'داستان برند و اصالت',
    sampleEn: 'Classic Editorial Serif',
  },
  {
    id: 'inter',
    family: 'Inter',
    cssFamily: "'Inter', 'Vazirmatn', system-ui, sans-serif",
    labelFa: 'اینتر (انگلیسی مدرن)',
    labelEn: 'Inter (UI Sans)',
    category: 'latin',
    sampleFa: 'متن دوزبانه و فنی',
    sampleEn: 'Modern English Typography',
  },
  {
    id: 'jetbrains-mono',
    family: 'JetBrains Mono',
    cssFamily: "'JetBrains Mono', ui-monospace, monospace",
    labelFa: 'جت‌برینز مونو (کد و مدل)',
    labelEn: 'JetBrains Mono (Code)',
    category: 'mono',
    sampleFa: 'SKU-PRO-256GB',
    sampleEn: 'A18 Pro · 256GB · 5G',
  },
] as const;

export const ALLOWED_RICH_TEXT_FONTS = new Set<string>(RICH_TEXT_FONTS.map((f) => f.family));

export function resolveRichTextFontCss(family: string | null | undefined): string | undefined {
  if (!family) return undefined;
  const found = RICH_TEXT_FONTS.find((item) => item.family === family);
  return found?.cssFamily;
}

export const RICH_TEXT_FONT_SIZES = [
  '12px',
  '14px',
  '16px',
  '18px',
  '20px',
  '24px',
  '28px',
  '36px',
  '48px',
] as const;

export type RichTextFontSize = (typeof RICH_TEXT_FONT_SIZES)[number];

export const ALLOWED_RICH_TEXT_FONT_SIZES = new Set<string>(RICH_TEXT_FONT_SIZES);

export const RICH_TEXT_LINE_HEIGHTS = ['1.3', '1.5', '1.75', '2', '2.4'] as const;
export type RichTextLineHeight = (typeof RICH_TEXT_LINE_HEIGHTS)[number];
export const ALLOWED_RICH_TEXT_LINE_HEIGHTS = new Set<string>(RICH_TEXT_LINE_HEIGHTS);

export function isValidRichImageWidth(value: string): boolean {
  if (value === 'auto') return true;
  const pct = /^(\d{2,3})%$/.exec(value);
  if (pct) {
    const n = Number(pct[1]);
    return n >= 15 && n <= 100;
  }
  const px = /^(\d{2,4})px$/.exec(value);
  if (px) {
    const n = Number(px[1]);
    return n >= 60 && n <= 1200;
  }
  return false;
}

export interface RichTextColorSwatch {
  hex: string;
  labelFa: string;
  labelEn: string;
}

export const RICH_TEXT_TEXT_COLORS: readonly RichTextColorSwatch[] = [
  { hex: '#111827', labelFa: 'ذغالی تیره', labelEn: 'Charcoal' },
  { hex: '#374151', labelFa: 'خاکستری تیره', labelEn: 'Slate' },
  { hex: '#6b7280', labelFa: 'خاکستری میانی', labelEn: 'Muted Gray' },
  { hex: '#dc2626', labelFa: 'قرمز', labelEn: 'Red' },
  { hex: '#ea580c', labelFa: 'نارنجی', labelEn: 'Orange' },
  { hex: '#d97706', labelFa: 'کهربایی', labelEn: 'Amber' },
  { hex: '#16a34a', labelFa: 'سبز', labelEn: 'Green' },
  { hex: '#0d9488', labelFa: 'فیروزه‌ای', labelEn: 'Teal' },
  { hex: '#2563eb', labelFa: 'آبی', labelEn: 'Blue' },
  { hex: '#4f46e5', labelFa: 'نیلی', labelEn: 'Indigo' },
  { hex: '#9333ea', labelFa: 'بنفش', labelEn: 'Purple' },
  { hex: '#db2777', labelFa: 'سرخابی', labelEn: 'Pink' },
] as const;

export const RICH_TEXT_HIGHLIGHT_COLORS: readonly RichTextColorSwatch[] = [
  { hex: '#fef08a', labelFa: 'زرد ملایم', labelEn: 'Soft Yellow' },
  { hex: '#fed7aa', labelFa: 'هلویی', labelEn: 'Peach' },
  { hex: '#fecaca', labelFa: 'قرمز روشن', labelEn: 'Soft Red' },
  { hex: '#bbf7d0', labelFa: 'سبز نعنایی', labelEn: 'Mint Green' },
  { hex: '#bfdbfe', labelFa: 'آبی آسمانی', labelEn: 'Sky Blue' },
  { hex: '#e9d5ff', labelFa: 'یاسی', labelEn: 'Lavender' },
  { hex: '#fbcfe8', labelFa: 'صورتی روشن', labelEn: 'Soft Pink' },
  { hex: '#e5e7eb', labelFa: 'خاکستری روشن', labelEn: 'Light Gray' },
] as const;

export const RICH_TEXT_CALLOUT_TONES = ['info', 'tip', 'success', 'warning', 'promo'] as const;
export type RichTextCalloutTone = (typeof RICH_TEXT_CALLOUT_TONES)[number];

export interface RichTextStickerItem {
  id: string;
  packId: string;
  labelFa: string;
  labelEn: string;
  keywords: readonly string[];
  badgeTextFa: string;
  badgeTextEn: string;
  accentFrom: string;
  accentTo: string;
  textColor: string;
  icon:
    | 'percent'
    | 'bolt'
    | 'shield'
    | 'sparkles'
    | 'flame'
    | 'star'
    | 'gift'
    | 'truck'
    | 'phone'
    | 'battery'
    | 'check'
    | 'heart'
    | 'party'
    | 'thumbsUp'
    | 'crown'
    | 'clock'
    | 'headset'
    | 'award'
    | 'tag'
    | 'lock'
    | 'rocket'
    | 'bulb'
    | 'alert'
    | 'gem';
  /** Optional custom image URL for user/tenant extended sticker packs */
  customSrc?: string;
}

export interface RichTextStickerPack {
  id: string;
  labelFa: string;
  labelEn: string;
  items: readonly RichTextStickerItem[];
}

export const BUILTIN_STICKER_PACKS: readonly RichTextStickerPack[] = [
  {
    id: 'promo',
    labelFa: 'فروش و تخفیف',
    labelEn: 'Sales & Promo',
    items: [
      {
        id: 'promo-sale',
        packId: 'promo',
        labelFa: 'تخفیف ویژه',
        labelEn: 'Special Sale',
        keywords: ['تخفیف', 'حراج', 'فروش', 'sale', 'discount', 'off'],
        badgeTextFa: 'تخفیف ویژه',
        badgeTextEn: 'SPECIAL SALE',
        accentFrom: '#ef4444',
        accentTo: '#f97316',
        textColor: '#ffffff',
        icon: 'percent',
      },
      {
        id: 'promo-hot',
        packId: 'promo',
        labelFa: 'پیشنهاد داغ',
        labelEn: 'Hot Deal',
        keywords: ['داغ', 'آتش', 'پرفروش', 'hot', 'deal', 'fire'],
        badgeTextFa: 'پیشنهاد داغ',
        badgeTextEn: 'HOT DEAL',
        accentFrom: '#dc2626',
        accentTo: '#eab308',
        textColor: '#ffffff',
        icon: 'flame',
      },
      {
        id: 'promo-new',
        packId: 'promo',
        labelFa: 'محصول جدید',
        labelEn: 'New Arrival',
        keywords: ['جدید', 'تازه', 'new', 'arrival', 'fresh'],
        badgeTextFa: 'جدید رسید',
        badgeTextEn: 'NEW ARRIVAL',
        accentFrom: '#2563eb',
        accentTo: '#06b6d4',
        textColor: '#ffffff',
        icon: 'sparkles',
      },
      {
        id: 'promo-gift',
        packId: 'promo',
        labelFa: 'هدیه خرید',
        labelEn: 'Free Gift',
        keywords: ['هدیه', 'کادو', 'جایزه', 'gift', 'bonus'],
        badgeTextFa: 'با هدیه ویژه',
        badgeTextEn: 'FREE GIFT',
        accentFrom: '#9333ea',
        accentTo: '#ec4899',
        textColor: '#ffffff',
        icon: 'gift',
      },
      {
        id: 'promo-limited',
        packId: 'promo',
        labelFa: 'موجودی محدود',
        labelEn: 'Limited Stock',
        keywords: ['محدود', 'زمان', 'فوری', 'limited', 'hurry'],
        badgeTextFa: 'موجودی محدود',
        badgeTextEn: 'LIMITED',
        accentFrom: '#d97706',
        accentTo: '#ef4444',
        textColor: '#ffffff',
        icon: 'clock',
      },
      {
        id: 'promo-best',
        packId: 'promo',
        labelFa: 'پرفروش‌ترین',
        labelEn: 'Best Seller',
        keywords: ['پرفروش', 'برتر', 'تاج', 'best', 'seller', 'top'],
        badgeTextFa: 'پرفروش‌ترین',
        badgeTextEn: 'BEST SELLER',
        accentFrom: '#ca8a04',
        accentTo: '#f59e0b',
        textColor: '#ffffff',
        icon: 'crown',
      },
    ],
  },
  {
    id: 'trust',
    labelFa: 'اعتماد و ارسال',
    labelEn: 'Trust & Delivery',
    items: [
      {
        id: 'trust-original',
        packId: 'trust',
        labelFa: 'ضمانت اصالت',
        labelEn: '100% Authentic',
        keywords: ['اصالت', 'اصل', 'گارانتی', 'authentic', 'original', 'warranty'],
        badgeTextFa: 'ضمانت اصالت',
        badgeTextEn: '100% ORIGINAL',
        accentFrom: '#059669',
        accentTo: '#10b981',
        textColor: '#ffffff',
        icon: 'shield',
      },
      {
        id: 'trust-express',
        packId: 'trust',
        labelFa: 'ارسال فوری',
        labelEn: 'Express Delivery',
        keywords: ['ارسال', 'پیک', 'فوری', 'سریع', 'express', 'delivery', 'shipping'],
        badgeTextFa: 'ارسال فوری',
        badgeTextEn: 'EXPRESS',
        accentFrom: '#0284c7',
        accentTo: '#2563eb',
        textColor: '#ffffff',
        icon: 'truck',
      },
      {
        id: 'trust-secure',
        packId: 'trust',
        labelFa: 'پرداخت امن',
        labelEn: 'Secure Payment',
        keywords: ['پرداخت', 'امن', 'قفل', 'اقساط', 'secure', 'pay'],
        badgeTextFa: 'پرداخت امن',
        badgeTextEn: 'SECURE PAY',
        accentFrom: '#0f766e',
        accentTo: '#14b8a6',
        textColor: '#ffffff',
        icon: 'lock',
      },
      {
        id: 'trust-support',
        packId: 'trust',
        labelFa: 'پشتیبانی تخصصی',
        labelEn: 'Expert Support',
        keywords: ['پشتیبانی', 'مشاوره', 'تلفن', 'support', 'help'],
        badgeTextFa: 'پشتیبانی ۲۴/۷',
        badgeTextEn: '24/7 SUPPORT',
        accentFrom: '#4f46e5',
        accentTo: '#7c3aed',
        textColor: '#ffffff',
        icon: 'headset',
      },
      {
        id: 'trust-award',
        packId: 'trust',
        labelFa: 'انتخاب برتر',
        labelEn: 'Editor Choice',
        keywords: ['برتر', 'مدال', 'نشان', 'award', 'choice'],
        badgeTextFa: 'انتخاب برتر',
        badgeTextEn: 'TOP CHOICE',
        accentFrom: '#b45309',
        accentTo: '#eab308',
        textColor: '#ffffff',
        icon: 'award',
      },
      {
        id: 'trust-price',
        packId: 'trust',
        labelFa: 'بهترین قیمت',
        labelEn: 'Best Price',
        keywords: ['قیمت', 'ارزان', 'تگ', 'price', 'value'],
        badgeTextFa: 'بهترین قیمت',
        badgeTextEn: 'BEST PRICE',
        accentFrom: '#16a34a',
        accentTo: '#65a30d',
        textColor: '#ffffff',
        icon: 'tag',
      },
    ],
  },
  {
    id: 'tech',
    labelFa: 'موبایل و دیجیتال',
    labelEn: 'Tech & Devices',
    items: [
      {
        id: 'tech-flagship',
        packId: 'tech',
        labelFa: 'پرچمدار',
        labelEn: 'Flagship',
        keywords: ['گوشی', 'موبایل', 'پرچمدار', 'flagship', 'phone', 'pro'],
        badgeTextFa: 'پرچمدار',
        badgeTextEn: 'FLAGSHIP',
        accentFrom: '#1e293b',
        accentTo: '#475569',
        textColor: '#ffffff',
        icon: 'phone',
      },
      {
        id: 'tech-fast',
        packId: 'tech',
        labelFa: 'شارژ فوق‌سریع',
        labelEn: 'Super Fast',
        keywords: ['شارژ', 'سریع', 'قدرت', 'fast', 'bolt', 'turbo'],
        badgeTextFa: 'فوق‌سریع',
        badgeTextEn: 'TURBO FAST',
        accentFrom: '#f59e0b',
        accentTo: '#ea580c',
        textColor: '#ffffff',
        icon: 'bolt',
      },
      {
        id: 'tech-battery',
        packId: 'tech',
        labelFa: 'سلامت باتری عالی',
        labelEn: 'Healthy Battery',
        keywords: ['باتری', 'سلامت', 'کارکرده', 'battery', 'health'],
        badgeTextFa: 'باتری سالم',
        badgeTextEn: 'BATTERY OK',
        accentFrom: '#15803d',
        accentTo: '#22c55e',
        textColor: '#ffffff',
        icon: 'battery',
      },
      {
        id: 'tech-premium',
        packId: 'tech',
        labelFa: 'کیفیت پریمیوم',
        labelEn: 'Premium Grade',
        keywords: ['الماس', 'پریمیوم', 'لوکس', 'premium', 'vip', 'gem'],
        badgeTextFa: 'پریمیوم VIP',
        badgeTextEn: 'PREMIUM',
        accentFrom: '#7c3aed',
        accentTo: '#2563eb',
        textColor: '#ffffff',
        icon: 'gem',
      },
      {
        id: 'tech-launch',
        packId: 'tech',
        labelFa: 'نسل جدید',
        labelEn: 'Next Gen',
        keywords: ['موشک', 'نسل', 'پرقدرت', 'rocket', 'launch', 'nextgen'],
        badgeTextFa: 'نسل جدید',
        badgeTextEn: 'NEXT GEN',
        accentFrom: '#0ea5e9',
        accentTo: '#6366f1',
        textColor: '#ffffff',
        icon: 'rocket',
      },
      {
        id: 'tech-tip',
        packId: 'tech',
        labelFa: 'نکتهٔ تخصصی',
        labelEn: 'Pro Tip',
        keywords: ['نکته', 'لامپ', 'راهنما', 'tip', 'idea', 'guide'],
        badgeTextFa: 'نکتهٔ تخصصی',
        badgeTextEn: 'PRO TIP',
        accentFrom: '#eab308',
        accentTo: '#ca8a04',
        textColor: '#ffffff',
        icon: 'bulb',
      },
    ],
  },
  {
    id: 'reactions',
    labelFa: 'واکنش‌ها و نشان‌ها',
    labelEn: 'Reactions & Badges',
    items: [
      {
        id: 'react-verified',
        packId: 'reactions',
        labelFa: 'تأییدشده',
        labelEn: 'Verified',
        keywords: ['تایید', 'تیک', 'درست', 'check', 'verified', 'ok'],
        badgeTextFa: 'تأییدشده',
        badgeTextEn: 'VERIFIED',
        accentFrom: '#16a34a',
        accentTo: '#0d9488',
        textColor: '#ffffff',
        icon: 'check',
      },
      {
        id: 'react-love',
        packId: 'reactions',
        labelFa: 'محبوب کاربران',
        labelEn: 'Fan Favorite',
        keywords: ['قلب', 'عشق', 'محبوب', 'love', 'heart', 'favorite'],
        badgeTextFa: 'محبوب کاربران',
        badgeTextEn: 'LOVED IT',
        accentFrom: '#e11d48',
        accentTo: '#f43f5e',
        textColor: '#ffffff',
        icon: 'heart',
      },
      {
        id: 'react-like',
        packId: 'reactions',
        labelFa: 'پیشنهاد سایمان',
        labelEn: 'Recommended',
        keywords: ['لایک', 'پیشنهاد', 'عالی', 'like', 'thumbs', 'recommended'],
        badgeTextFa: 'پیشنهاد ما',
        badgeTextEn: 'RECOMMENDED',
        accentFrom: '#2563eb',
        accentTo: '#3b82f6',
        textColor: '#ffffff',
        icon: 'thumbsUp',
      },
      {
        id: 'react-star',
        packId: 'reactions',
        labelFa: '۵ ستاره',
        labelEn: '5 Stars',
        keywords: ['ستاره', 'امتیاز', 'عالی', 'star', 'rating', 'five'],
        badgeTextFa: 'امتیاز عالی',
        badgeTextEn: '5 STARS',
        accentFrom: '#d97706',
        accentTo: '#fbbf24',
        textColor: '#ffffff',
        icon: 'star',
      },
      {
        id: 'react-party',
        packId: 'reactions',
        labelFa: 'جشنواره',
        labelEn: 'Celebration',
        keywords: ['جشن', 'تبریک', 'عید', 'party', 'celebrate', 'festival'],
        badgeTextFa: 'جشنواره!',
        badgeTextEn: 'CELEBRATE!',
        accentFrom: '#ec4899',
        accentTo: '#8b5cf6',
        textColor: '#ffffff',
        icon: 'party',
      },
      {
        id: 'react-notice',
        packId: 'reactions',
        labelFa: 'توجه مهم',
        labelEn: 'Important',
        keywords: ['توجه', 'هشدار', 'مهم', 'alert', 'important', 'warning'],
        badgeTextFa: 'توجه مهم',
        badgeTextEn: 'IMPORTANT',
        accentFrom: '#dc2626',
        accentTo: '#b91c1c',
        textColor: '#ffffff',
        icon: 'alert',
      },
    ],
  },
] as const;

export const BUILTIN_STICKERS_BY_ID: ReadonlyMap<string, RichTextStickerItem> = new Map(
  BUILTIN_STICKER_PACKS.flatMap((pack) => pack.items.map((item) => [item.id, item] as const)),
);

export const ALLOWED_BUILTIN_STICKER_IDS = new Set<string>(BUILTIN_STICKERS_BY_ID.keys());
