import type { HomeBlock, HomeBlockProductRule, Product } from '../shared/types.ts';
import { z } from '../config/schema-runtime.ts';
import { publicImageUrlSchema } from '../media/public-image-url.ts';

const internalPath = z
  .string()
  .startsWith('/')
  // eslint-disable-next-line no-control-regex -- Reject forbidden control characters at the trust boundary.
  .refine((v) => !v.startsWith('//') && !v.includes('\\') && !/[\x00-\x1f]/.test(v));
const imagePath = publicImageUrlSchema;
const promotionSchema = z.object({
  eyebrow: z.string().max(4000),
  purchaseMethodKind: z.enum(['online', 'cheque', 'installment']).optional(),
  title: z.string().max(4000),
  action: z.string().max(4000),
  href: internalPath,
  image: imagePath,
  watermark: z.string().optional(),
});
export const MAX_HOME_BLOCKS = 25;
export const HOME_BLOCK_SCHEMA_VERSION = 2;

const homeBlockStyleSchema = z.object({
  paddingY: z.enum(['none', 'sm', 'md', 'lg']).optional(),
  background: z.enum(['default', 'surface', 'accent', 'dark']).optional(),
  columnsDesktop: z
    .union([z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)])
    .optional(),
  columnsMobile: z.union([z.literal(1), z.literal(2)]).optional(),
  layout: z.enum(['grid', 'carousel']).optional(),
  cardStyle: z
    .enum(['classic', 'outline', 'editorial', 'compact', 'minimal', 'tech_specs', 'deal_spotlight'])
    .optional(),
  textAlign: z.enum(['start', 'center']).optional(),
  height: z.enum(['sm', 'md', 'lg']).optional(),
  overlayOpacity: z.number().min(0).max(0.85).optional(),
});

const homeBlockVisibilitySchema = z.object({
  desktop: z.boolean(),
  mobile: z.boolean(),
});

const homeBlockProductRuleSchema = z.object({
  source: z.enum(['manual', 'newest', 'discounted', 'bestsellers', 'in_stock_only']),
  hideOutOfStock: z.boolean().optional(),
});

const heroSlideSchema = z.object({
  eyebrow: z.string().max(4000).optional(),
  title: z.string().max(4000),
  description: z.string().max(4000).optional(),
  action: z.string().max(4000).optional(),
  href: internalPath.optional(),
  image: imagePath.optional(),
});

const trustBadgeSchema = z.object({
  icon: z.enum(['shield', 'truck', 'credit', 'headset', 'sparkles', 'award']),
  title: z.string().max(500),
  description: z.string().max(500).optional(),
});

const faqItemSchema = z.object({
  question: z.string().max(4000),
  answer: z.string().max(4000),
});

const blockShape = {
  schemaVersion: z.number().int().min(1).max(HOME_BLOCK_SCHEMA_VERSION).optional(),
  id: z.string().min(1).max(64),
  kind: z.enum([
    'categories',
    'collection',
    'promotions',
    'products',
    'spotlight',
    'brands',
    'cheque',
    'hero_slider',
    'flash_sale',
    'bento_banners',
    'trust_badges',
    'split_feature',
    'faq_block',
    'rich_promo',
  ]),
  enabled: z.boolean(),
  purchaseMethodKind: z.enum(['online', 'cheque', 'installment']).optional(),
  eyebrow: z.string().max(4000).optional(),
  title: z.string().max(4000).optional(),
  description: z.string().max(4000).optional(),
  action: z.string().max(4000).optional(),
  href: internalPath.optional(),
  image: imagePath.optional(),
  imageSide: z.enum(['start', 'end']).optional(),
  categoryId: z.string().max(4000).optional(),
  limit: z.number().int().min(1).max(24).optional(),
  productIds: z.array(z.string().min(1).max(64)).max(24).optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  items: z.array(promotionSchema).max(6).optional(),
  slides: z.array(heroSlideSchema).max(8).optional(),
  badges: z.array(trustBadgeSchema).max(6).optional(),
  faqs: z.array(faqItemSchema).max(12).optional(),
  style: homeBlockStyleSchema.optional(),
  visibility: homeBlockVisibilitySchema.optional(),
  productRule: homeBlockProductRuleSchema.optional(),
};

const rules = (schema: z.ZodObject<typeof blockShape>) =>
  schema
    .refine((b) => new Set(b.productIds).size === (b.productIds?.length ?? 0))
    .refine((b) => !b.startsAt || !b.endsAt || Date.parse(b.startsAt) < Date.parse(b.endsAt))
    .refine(
      (b) =>
        b.kind !== 'spotlight' || !b.enabled || Boolean(b.title?.trim() && b.productIds?.length),
    );
export const homeBlockSchema = rules(z.object(blockShape));
export const portableHomeBlocksSchema = z
  .array(
    rules(
      z.strictObject({
        ...blockShape,
        items: z.array(promotionSchema.strict()).max(6).optional(),
        slides: z.array(heroSlideSchema.strict()).max(8).optional(),
        badges: z.array(trustBadgeSchema.strict()).max(6).optional(),
        faqs: z.array(faqItemSchema.strict()).max(12).optional(),
        style: homeBlockStyleSchema.strict().optional(),
        visibility: homeBlockVisibilitySchema.strict().optional(),
        productRule: homeBlockProductRuleSchema.strict().optional(),
      }),
    ),
  )
  .max(MAX_HOME_BLOCKS)
  .refine((blocks) => new Set(blocks.map((block) => block.id)).size === blocks.length);

export function migrateHomeBlock(block: HomeBlock): HomeBlock {
  return {
    ...block,
    schemaVersion: HOME_BLOCK_SCHEMA_VERSION,
    visibility: block.visibility ?? { desktop: true, mobile: true },
    style: block.style ?? {},
  };
}

export function migrateHomeBlocks(blocks: readonly HomeBlock[]): HomeBlock[] {
  return blocks.slice(0, MAX_HOME_BLOCKS).map(migrateHomeBlock);
}

export type HomeBlockQualityIssue = {
  blockId: string | null;
  severity: 'warning' | 'error';
  message: string;
};

export type HomePageQualityReport = {
  score: number;
  enabledCount: number;
  issues: HomeBlockQualityIssue[];
};

export function evaluateHomeBlocksQuality(blocks: readonly HomeBlock[]): HomePageQualityReport {
  const issues: HomeBlockQualityIssue[] = [];
  const enabled = blocks.filter((b) => b.enabled);
  let penalty = 0;

  if (blocks.length > MAX_HOME_BLOCKS) {
    issues.push({
      blockId: null,
      severity: 'error',
      message: `تعداد بخش‌ها از سقف مجاز (${MAX_HOME_BLOCKS}) بیشتر است.`,
    });
    penalty += 25;
  } else if (enabled.length > 14) {
    issues.push({
      blockId: null,
      severity: 'warning',
      message: `تعداد بخش‌های فعال (${enabled.length}) زیاد است و ممکن است سرعت بارگذاری موبایل را کاهش دهد.`,
    });
    penalty += Math.min(20, (enabled.length - 14) * 3);
  }

  for (const block of enabled) {
    if (block.title && block.title.trim().length > 90) {
      issues.push({
        blockId: block.id,
        severity: 'warning',
        message: 'تیتر بخش بیش از ۹۰ کاراکتر است و ممکن است در موبایل چندخطی شود.',
      });
      penalty += 4;
    }
    if (block.kind === 'promotions' && (!block.items || block.items.length === 0)) {
      issues.push({
        blockId: block.id,
        severity: 'warning',
        message: 'بلوک بنرهای تبلیغاتی فعال است اما هیچ بنری ندارد.',
      });
      penalty += 6;
    }
    if (block.kind === 'spotlight' && (!block.title?.trim() || !block.productIds?.length)) {
      issues.push({
        blockId: block.id,
        severity: 'error',
        message: 'بلوک «لحظهٔ سایمان» نیاز به عنوان و حداقل یک کالای منتخب دارد.',
      });
      penalty += 10;
    }
    if (block.visibility && !block.visibility.desktop && !block.visibility.mobile) {
      issues.push({
        blockId: block.id,
        severity: 'warning',
        message: 'نمایش این بخش هم در دسکتاپ و هم در موبایل خاموش شده است.',
      });
      penalty += 4;
    }
    if (block.startsAt && block.endsAt && Date.parse(block.startsAt) >= Date.parse(block.endsAt)) {
      issues.push({
        blockId: block.id,
        severity: 'error',
        message: 'تاریخ پایان زمان‌بندی باید بعد از تاریخ شروع باشد.',
      });
      penalty += 10;
    }
  }

  return {
    score: Math.max(0, Math.min(100, 100 - penalty)),
    enabledCount: enabled.length,
    issues,
  };
}

export function defaultHomeBlocks(categoryTitle: string): HomeBlock[] {
  return [
    { id: 'categories', kind: 'categories', enabled: true, title: categoryTitle },
    { id: 'collection', kind: 'collection', enabled: true },
  ];
}

function productHasStock(product: Product): boolean {
  return product.variants.some((v) => v.stock > 0);
}

function productMaxDiscountPercent(product: Product): number {
  let max = 0;
  for (const v of product.variants) {
    if (!v.compareAtRial) continue;
    try {
      const compare = BigInt(v.compareAtRial);
      const price = BigInt(v.priceRial);
      if (compare > 0n && compare > price) {
        const pct = Number(((compare - price) * 100n + compare / 2n) / compare);
        if (pct > max) max = pct;
      }
    } catch {
      // Ignore malformed rial strings
    }
  }
  return max;
}

export function applyProductBlockRule(
  products: readonly Product[],
  rule?: HomeBlockProductRule,
): Product[] {
  let list = [...products];
  if (!rule) return list;

  if (rule.hideOutOfStock || rule.source === 'in_stock_only') {
    list = list.filter(productHasStock);
  }

  if (rule.source === 'discounted') {
    const discounted = list
      .filter((p) => productMaxDiscountPercent(p) > 0)
      .sort((a, b) => productMaxDiscountPercent(b) - productMaxDiscountPercent(a));
    return discounted.length > 0 ? discounted : list;
  }

  if (rule.source === 'bestsellers') {
    list.sort((a, b) => {
      const stockDiff = Number(productHasStock(b)) - Number(productHasStock(a));
      if (stockDiff !== 0) return stockDiff;
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    });
  }

  return list;
}

export function formatJalaliTehran(iso: string | undefined): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone: 'Asia/Tehran',
    }).format(new Date(ts));
  } catch {
    return iso;
  }
}
