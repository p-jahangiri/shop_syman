import type { HomeBlock, SiteContent } from '@sayman/web-shared/lib/shared/types.ts';

export const BLOCK_LABELS: Record<HomeBlock['kind'], string> = {
  categories: 'دسته‌بندی‌ها',
  collection: 'محصولات منتخب',
  promotions: 'بنرهای تبلیغاتی',
  products: 'فهرست محصولات',
  spotlight: 'لحظهٔ سایمان',
  brands: 'برندها',
  cheque: 'معرفی خرید چکی',
  hero_slider: 'اسلایدر تمام‌عرض',
  flash_sale: 'فروش ویژه (شمارش معکوس)',
  bento_banners: 'بنرهای موزاییکی (بنتو)',
  trust_badges: 'نوار اعتماد و مزایا',
  split_feature: 'معرفی دوتکه (متن + تصویر)',
  faq_block: 'پرسش‌های متداول',
  rich_promo: 'بنر کمپین متنی',
};

export const BLOCK_GROUPS: { group: string; kinds: HomeBlock['kind'][] }[] = [
  {
    group: 'بنر و کمپین',
    kinds: [
      'hero_slider',
      'flash_sale',
      'bento_banners',
      'promotions',
      'rich_promo',
      'split_feature',
    ],
  },
  {
    group: 'فروشگاهی و محصول',
    kinds: ['categories', 'collection', 'products', 'spotlight', 'brands'],
  },
  {
    group: 'اعتماد و محتوا',
    kinds: ['trust_badges', 'cheque', 'faq_block'],
  },
];

export function createNewBlock(kind: HomeBlock['kind']): HomeBlock {
  const id = `${kind}_${Date.now().toString(36).slice(-5)}_${Math.random().toString(36).slice(2, 5)}`;
  const base: HomeBlock = {
    schemaVersion: 2,
    id,
    kind,
    enabled: true,
    title: BLOCK_LABELS[kind],
    style: {
      paddingY: 'md',
      background: 'default',
      layout: 'grid',
      columnsDesktop: 4,
      columnsMobile: 2,
    },
    visibility: { desktop: true, mobile: true },
  };

  if (kind === 'products' || kind === 'collection') {
    return { ...base, limit: 4 };
  }
  if (kind === 'flash_sale') {
    return {
      ...base,
      eyebrow: 'پیشنهاد محدود',
      title: 'فروش ویژه و تخفیف‌های شگفت‌انگیز',
      limit: 6,
      endsAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
      style: { ...base.style, layout: 'carousel', cardStyle: 'deal_spotlight' },
    };
  }
  if (kind === 'hero_slider') {
    return {
      ...base,
      slides: [
        {
          eyebrow: 'نسل جدید پرچمداران',
          title: 'گوشی‌های جدید با ضمانت اصالت و خرید چکی',
          description: 'ارسال سریع، مقایسهٔ دقیق و مشاورهٔ تخصصی پیش از خرید.',
          action: 'مشاهده کاتالوگ',
          href: '/catalog',
          image: '/products/phone-titanium.svg',
        },
        {
          eyebrow: 'تخفیف لوازم جانبی',
          title: 'تا ۲۵٪ تخفیف روی شارژر و هدفون اصل',
          description: 'ارسال فوری برای سفارش‌های بالای ۲ میلیون تومان.',
          action: 'مشاهده تخفیف‌ها',
          href: '/catalog',
          image: '/products/headphones.svg',
        },
      ],
    };
  }
  if (kind === 'promotions' || kind === 'bento_banners') {
    return {
      ...base,
      items: [
        {
          eyebrow: 'پیشنهاد ویژه',
          title: 'پرچمداران موبایل ۱۴۰۵',
          action: 'مشاهده',
          href: '/catalog',
          image: '/products/phone-titanium.svg',
        },
        {
          eyebrow: 'حرفه‌ای و سبک',
          title: 'لپ‌تاپ‌های کاری و گیمینگ',
          action: 'بررسی مدل‌ها',
          href: '/catalog',
          image: '/products/laptop.svg',
        },
      ],
    };
  }
  if (kind === 'trust_badges') {
    return {
      ...base,
      title: '',
      badges: [
        {
          icon: 'shield',
          title: 'ضمانت اصالت کالا',
          description: 'تمام دستگاه‌ها با گارانتی معتبر',
        },
        { icon: 'truck', title: 'ارسال سریع و ایمن', description: 'تحویل مطمئن به سراسر کشور' },
        { icon: 'credit', title: 'امکان خرید چکی', description: 'شرایط شفاف و بدون هزینهٔ پنهان' },
        { icon: 'headset', title: 'پشتیبانی تخصصی', description: 'مشاوره قبل و پس از خرید' },
      ],
    };
  }
  if (kind === 'split_feature') {
    return {
      ...base,
      eyebrow: 'معرفی ویژه',
      title: 'خرید مطمئن دستگاه‌های کارکرده با گزارش سلامت',
      description:
        'تمام دستگاه‌های کارکرده پیش از عرضه تست سخت‌افزاری، سلامت باتری و عکس واقعی دارند.',
      action: 'مشاهده کالاهای کارکرده',
      href: '/catalog',
      image: '/products/phone-silver.svg',
      imageSide: 'end',
    };
  }
  if (kind === 'faq_block') {
    return {
      ...base,
      eyebrow: 'راهنمای خرید',
      title: 'پرسش‌های متداول مشتریان',
      faqs: [
        {
          question: 'شرایط گارانتی و اصالت کالاها چگونه است؟',
          answer: 'همهٔ کالاهای نو دارای گارانتی شرکتی معتبر و کد رجیستری قانونی هستند.',
        },
        {
          question: 'چگونه می‌توانم به‌صورت چکی خرید کنم؟',
          answer: 'در صفحهٔ هر کالا می‌توانید طرح چکی را انتخاب کرده و مدارک را آنلاین ارسال کنید.',
        },
      ],
    };
  }
  if (kind === 'rich_promo') {
    return {
      ...base,
      eyebrow: 'اطلاعیه ویژه',
      title: 'مشاوره رایگان برای انتخاب بهترین گوشی متناسب با بودجه شما',
      description:
        'از ابزار هوشمند پیداکنندهٔ بودجه سایمان استفاده کنید و مدل‌های موجود را مقایسه کنید.',
      action: 'پیداکنندهٔ بودجه',
      href: '/catalog',
    };
  }
  return base;
}

export type PagePreset = {
  id: string;
  label: string;
  description: string;
  seasonal?: boolean;
  heroPatch: Partial<SiteContent['hero']>;
  announcement: string;
  paletteId:
    'sayman' | 'linen' | 'midnight' | 'autumn' | 'iris' | 'coastline' | 'copper' | 'spring';
  designTemplate:
    'signature' | 'minimal' | 'technology' | 'warm' | 'editorial' | 'marketplace' | 'luxury';
  theme: 'light' | 'dark';
  build: () => HomeBlock[];
};

export const PAGE_PRESETS: PagePreset[] = [
  {
    id: 'modern-tech',
    label: 'فروشگاه موبایل مدرن',
    description: 'اسلایدر، نوار اعتماد، دسته‌بندی، کارت‌های مشخصات فنی و بنتو',
    announcement: 'ارسال سریع و گارانتی اصالت کالا برای تمام گوشی‌ها و لپ‌تاپ‌های روز دنیا',
    paletteId: 'coastline',
    designTemplate: 'marketplace',
    theme: 'light',
    heroPatch: {
      eyebrow: 'فروشگاه تخصصی کالای دیجیتال سایمان',
      title: 'تکنولوژی امروز، با انتخاب دقیق و گارانتی معتبر',
      description: 'مقایسهٔ هوشمند مشخصات فنی گوشی، لپ‌تاپ و گجت‌های روز همراه با ارسال سریع.',
      action: 'مشاهده کاتالوگ',
      secondary: 'خرید چکی',
    },
    build: () => [
      createNewBlock('hero_slider'),
      createNewBlock('trust_badges'),
      createNewBlock('categories'),
      {
        ...createNewBlock('products'),
        title: 'پرفروش‌ترین‌های دیجیتال',
        limit: 8,
        productRule: { source: 'bestsellers', hideOutOfStock: true },
        style: { paddingY: 'md', background: 'default', layout: 'grid', cardStyle: 'tech_specs' },
      },
      createNewBlock('bento_banners'),
      createNewBlock('cheque'),
      createNewBlock('brands'),
      createNewBlock('faq_block'),
    ],
  },
  {
    id: 'campaign-flash',
    label: 'ویترین کمپین و فروش ویژه',
    description: 'تمرکز روی شمارش معکوس فروش ویژه، تخفیف‌های شاخص و بنرهای کمپین',
    announcement: 'فروش ویژهٔ محدود این هفته آغاز شد — تا ۲۵٪ تخفیف روی کالاهای منتخب',
    paletteId: 'autumn',
    designTemplate: 'warm',
    theme: 'light',
    heroPatch: {
      eyebrow: 'کمپین فروش ویژهٔ سایمان',
      title: 'پیشنهادهای شگفت‌انگیز امروز را از دست ندهید',
      description: 'تخفیف‌های واقعی با موجودی محدود و ارسال فوری به سراسر کشور.',
      action: 'مشاهده تخفیف‌ها',
      secondary: 'شرایط خرید چکی',
    },
    build: () => [
      {
        ...createNewBlock('flash_sale'),
        productRule: { source: 'discounted', hideOutOfStock: true },
      },
      createNewBlock('bento_banners'),
      createNewBlock('categories'),
      {
        ...createNewBlock('collection'),
        title: 'پیشنهادهای منتخب کمپین',
        limit: 8,
        productRule: { source: 'discounted', hideOutOfStock: true },
        style: {
          paddingY: 'md',
          background: 'surface',
          layout: 'grid',
          cardStyle: 'deal_spotlight',
        },
      },
      createNewBlock('rich_promo'),
      createNewBlock('trust_badges'),
    ],
  },
  {
    id: 'luxury-minimal',
    label: 'مینیمال و لوکس',
    description: 'چیدمان خلوت، کارت‌های مینیمال و معرفی دوتکه محصول شاخص',
    announcement: 'انتخاب‌های برگزیدهٔ سایمان — مشاورهٔ تخصصی پیش از خرید',
    paletteId: 'copper',
    designTemplate: 'luxury',
    theme: 'light',
    heroPatch: {
      eyebrow: 'کلکسیون برگزیده',
      title: 'سادگی، اصالت و کیفیت در یک نگاه',
      description: 'منتخب بهترین پرچمداران و لوازم جانبی پریمیوم با بسته‌بندی و خدمات ویژه.',
      action: 'کشف کلکسیون',
      secondary: 'راهنمای خرید',
    },
    build: () => [
      createNewBlock('categories'),
      createNewBlock('split_feature'),
      {
        ...createNewBlock('products'),
        title: 'منتخب‌های ویژه',
        limit: 4,
        productRule: { source: 'in_stock_only', hideOutOfStock: true },
        style: { paddingY: 'lg', background: 'default', layout: 'grid', cardStyle: 'minimal' },
      },
      createNewBlock('trust_badges'),
      createNewBlock('brands'),
    ],
  },
  {
    id: 'seasonal-yalda',
    label: 'کیت مناسبتی شب یلدا',
    description: 'کمپین بلندترین شب سال با شمارش معکوس، تخفیف‌دارها و خرید چکی',
    seasonal: true,
    announcement: '🍉 جشنوارهٔ شب یلدای سایمان — تخفیف‌های ویژه تا پایان امشب',
    paletteId: 'autumn',
    designTemplate: 'warm',
    theme: 'light',
    heroPatch: {
      eyebrow: 'جشنوارهٔ شب یلدا سایمان',
      title: 'تخفیف‌های یلدایی موبایل و لوازم جانبی',
      description: 'تا پایان بلندترین شب سال با تخفیف واقعی، گارانتی معتبر و امکان خرید چکی.',
      action: 'مشاهده پیشنهادهای یلدا',
    },
    build: () => [
      {
        ...createNewBlock('flash_sale'),
        eyebrow: 'فروش ویژه یلدا',
        title: 'پیشنهادهای شگفت‌انگیز شب یلدا',
        productRule: { source: 'discounted', hideOutOfStock: true },
      },
      createNewBlock('bento_banners'),
      {
        ...createNewBlock('products'),
        title: 'هدیه‌های دیجیتال یلدایی',
        limit: 8,
        productRule: { source: 'in_stock_only', hideOutOfStock: true },
        style: { paddingY: 'md', background: 'accent', layout: 'grid', cardStyle: 'tech_specs' },
      },
      createNewBlock('cheque'),
      createNewBlock('trust_badges'),
    ],
  },
  {
    id: 'seasonal-nowruz',
    label: 'کیت مناسبتی عید نوروز',
    description: 'ویترین بهاری عیدانه با جدیدترین محصولات و ارسال سریع سراسر ایران',
    seasonal: true,
    announcement: '🌸 نوروز مبارک! جشنوارهٔ بهاری سایمان با ارسال سریع و هدایای ویژه',
    paletteId: 'spring',
    designTemplate: 'signature',
    theme: 'light',
    heroPatch: {
      eyebrow: 'جشنوارهٔ بهاری نوروز سایمان',
      title: 'سال نو با گوشی و گجت نو',
      description: 'جدیدترین پرچمداران موجود در انبار با ارسال ایمن و ضمانت اصالت.',
      action: 'مشاهده کالاهای نوروزی',
    },
    build: () => [
      createNewBlock('hero_slider'),
      createNewBlock('trust_badges'),
      {
        ...createNewBlock('products'),
        title: 'جدیدترین‌های بهاری',
        limit: 8,
        productRule: { source: 'newest', hideOutOfStock: true },
        style: { paddingY: 'md', background: 'default', layout: 'grid', cardStyle: 'tech_specs' },
      },
      createNewBlock('split_feature'),
      createNewBlock('categories'),
      createNewBlock('cheque'),
    ],
  },
  {
    id: 'seasonal-black-friday',
    label: 'کیت مناسبتی بلک‌فرایدی (حراج بزرگ)',
    description: 'حداکثر تمرکز روی تخفیف‌های داغ، تایمر شمارش معکوس و پس‌زمینهٔ تیرهٔ شاخص',
    seasonal: true,
    announcement: '⚡ BLACK FRIDAY — بزرگ‌ترین حراج سال سایمان با تخفیف‌های لحظه‌ای',
    paletteId: 'midnight',
    designTemplate: 'technology',
    theme: 'dark',
    heroPatch: {
      eyebrow: 'حراج بزرگ بلک‌فرایدی',
      title: 'بزرگ‌ترین تخفیف‌های سال سایمان',
      description: 'موجودی محدود برای پرتقاضاترین گوشی‌ها، لپ‌تاپ‌ها و لوازم جانبی اصل.',
      action: 'شکار تخفیف‌ها',
    },
    build: () => [
      {
        ...createNewBlock('flash_sale'),
        eyebrow: 'BLACK FRIDAY',
        title: 'حراج لحظه‌ای با موجودی محدود',
        productRule: { source: 'discounted', hideOutOfStock: true },
        style: {
          paddingY: 'md',
          background: 'dark',
          layout: 'carousel',
          cardStyle: 'deal_spotlight',
        },
      },
      {
        ...createNewBlock('products'),
        title: 'بیشترین تخفیف‌های بلک‌فرایدی',
        limit: 8,
        productRule: { source: 'discounted', hideOutOfStock: true },
        style: {
          paddingY: 'md',
          background: 'surface',
          layout: 'grid',
          cardStyle: 'deal_spotlight',
        },
      },
      createNewBlock('bento_banners'),
      createNewBlock('rich_promo'),
      createNewBlock('faq_block'),
    ],
  },
];
