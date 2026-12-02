import type { SiteDesign } from '../content/site-design.ts';
import type { CategoryReturnGuidance } from '../content/category-return-guidance.ts';
import type { UsedCondition } from '../catalog/used-condition-contract';
import type { StoreIdentity } from '../content/store-identity';
import type { SitePalette } from '../content/site-palette';

export interface SiteAppearance {
  surface?: 'glass' | 'solid';
  density?: 'comfortable' | 'compact';
  corners?: 'soft' | 'rounded';
  motion?: 'subtle' | 'full' | 'none';
  motionPreset?: 'ripple' | 'glow' | 'lift';
  motionBanners?: boolean;
  motionCards?: boolean;
  motionSidebar?: boolean;
  cards?: 'classic' | 'outline' | 'editorial' | 'compact' | 'minimal';
  categoryCardStyles?: Record<string, 'classic' | 'outline' | 'editorial' | 'compact' | 'minimal'>;
  navigation?: 'links' | 'pills';
  heroLayout?: 'split' | 'compact';
  stickyHeader?: boolean;
  showUsedProducts?: boolean;
}
export type CategoryKey = string;
export type MoneyRial = `${bigint}`;
export interface Variant {
  usedCondition?: UsedCondition;
  id: string;
  sku: string;
  label: string;
  color: string;
  colorName: string;
  priceRial: MoneyRial;
  compareAtRial?: MoneyRial;
  stock: number;
  warranty: string;
  insurance?: string;
  attributes?: Record<string, string>;
  purchaseMethodIds?: string[];
}
export interface Product {
  id: string;
  slug: string;
  name: string;
  englishName: string;
  category: CategoryKey;
  brand: string;
  description: string;
  image: string;
  images?: string[];
  videos?: { url: string; variantId?: string | null }[];
  badge?: string;
  isDigital?: boolean;
  featured?: boolean;
  attributes: Record<string, string>;
  variants: Variant[];
  purchaseMethodIds: string[];
  chequePlanIds?: string[];
  returnPolicy?: string;
  brandReturnPolicy?: string;
  insurance?: string;
}
export interface Category {
  key: CategoryKey;
  name: string;
  description: string;
  image: string;
  icon?: string;
  parentId?: string | null;
  filters: { key: string; label: string }[];
  attributeRules?: {
    key: string;
    comparable: boolean;
    showInSpecs: boolean;
    variantAxis: boolean;
    groupName?: string;
  }[];
}
export interface CartLine {
  variantId: string;
  quantity: number;
}
export interface ChequePlan {
  roundingUnitRial?: '1' | '10';
  id: string;
  months: number;
  markupPercent: number;
  downPaymentPercent: number;
  intervalMonths: number;
  enabled?: boolean;
  name?: string;
  categoryIds?: string[];
  minAmountRial?: MoneyRial;
  maxAmountRial?: MoneyRial;
}
export type Locale = 'fa' | 'en';
export interface PurchaseMethod {
  id: string;
  kind: 'online' | 'cheque' | 'installment';
  name: string;
  description: string;
  enabled: boolean;
  requiresApproval: boolean;
  categoryIds?: string[];
  minAmountRial?: MoneyRial;
  maxAmountRial?: MoneyRial;
}
export interface AuthSettings {
  mobileOtp: boolean;
  emailPassword: boolean;
  usernamePassword: boolean;
  registration: boolean;
  passwordReset: boolean;
}
export interface AttributeDefinition {
  key: string;
  name: string;
  dataType: 'text' | 'number' | 'bool' | 'select' | 'multiSelect';
  unit?: string;
  comparable: boolean;
  filterable: boolean;
  showInSpecs?: boolean;
}
export interface MenuItem {
  purchaseMethodKind?: PurchaseMethod['kind'];
  label: string;
  href: string;
  children?: MenuItem[];
}
export interface PromoContent {
  purchaseMethodKind?: PurchaseMethod['kind'];
  eyebrow: string;
  title: string;
  action: string;
  href: string;
  image: string;
  watermark?: string;
}
export interface HomeBlockStyle {
  paddingY?: 'none' | 'sm' | 'md' | 'lg';
  background?: 'default' | 'surface' | 'accent' | 'dark';
  columnsDesktop?: 2 | 3 | 4 | 5 | 6;
  columnsMobile?: 1 | 2;
  layout?: 'grid' | 'carousel';
  cardStyle?:
    'classic' | 'outline' | 'editorial' | 'compact' | 'minimal' | 'tech_specs' | 'deal_spotlight';
  textAlign?: 'start' | 'center';
  height?: 'sm' | 'md' | 'lg';
  overlayOpacity?: number;
}
export interface HomeBlockVisibility {
  desktop: boolean;
  mobile: boolean;
}
export interface HomeBlockProductRule {
  source: 'manual' | 'newest' | 'discounted' | 'bestsellers' | 'in_stock_only';
  hideOutOfStock?: boolean;
}
export interface HeroSlideItem {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: string;
  href?: string;
  image?: string;
}
export interface TrustBadgeItem {
  icon: 'shield' | 'truck' | 'credit' | 'headset' | 'sparkles' | 'award';
  title: string;
  description?: string;
}
export interface FaqItem {
  question: string;
  answer: string;
}
export interface HomeBlock {
  schemaVersion?: number;
  purchaseMethodKind?: PurchaseMethod['kind'];
  id: string;
  kind:
    | 'categories'
    | 'collection'
    | 'promotions'
    | 'products'
    | 'spotlight'
    | 'brands'
    | 'cheque'
    | 'hero_slider'
    | 'flash_sale'
    | 'bento_banners'
    | 'trust_badges'
    | 'split_feature'
    | 'faq_block'
    | 'rich_promo';
  enabled: boolean;
  eyebrow?: string;
  title?: string;
  description?: string;
  action?: string;
  href?: string;
  image?: string;
  imageSide?: 'start' | 'end';
  categoryId?: string;
  limit?: number;
  productIds?: string[];
  items?: PromoContent[];
  slides?: HeroSlideItem[];
  badges?: TrustBadgeItem[];
  faqs?: FaqItem[];
  startsAt?: string;
  endsAt?: string;
  style?: HomeBlockStyle;
  visibility?: HomeBlockVisibility;
  productRule?: HomeBlockProductRule;
}
export interface SiteContent {
  name: string;
  latinName: string;
  tagline: string;
  announcement: string;
  seo?: { title?: string; description?: string; shareImage?: string; allowIndexing?: boolean };
  hero: {
    purchaseMethodKind?: PurchaseMethod['kind'];
    eyebrow: string;
    title: string;
    description: string;
    action: string;
    secondary: string;
    image?: string;
    actionHref?: string;
    secondaryHref?: string;
    visualTitle?: string;
    floatingTitle?: string;
    floatingDescription?: string;
    footnote?: string;
  };
  nav: MenuItem[];
  homeBlocks?: HomeBlock[];
  chequeDisclaimer: string;
  about: string;
  logoUrl?: string;
  font?: 'vazirmatn' | 'noto-arabic' | 'system';
  appearance?: SiteAppearance;
  design?: SiteDesign;
  palette?: SitePalette;
  contact?: { phone?: string; email?: string; address?: string; hours?: string };
  storeIdentity?: StoreIdentity;
  categoryReturnGuidance?: CategoryReturnGuidance;
  defaultReturnGuidance?: string;
}
export interface StorefrontSnapshot {
  version: number;
  isPreview: boolean;
  dataSource?: 'api' | 'fixture';
  locale?: Locale;
  site: SiteContent;
  products: Product[];
  categories: Category[];
  chequePlans: ChequePlan[];
  purchaseMethods: PurchaseMethod[];
  authSettings: AuthSettings;
  attributeDefinitions: AttributeDefinition[];
  attributeLabels: Record<string, string>;
}
