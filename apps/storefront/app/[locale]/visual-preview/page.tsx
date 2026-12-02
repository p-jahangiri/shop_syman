import { getCatalogPage } from '@/lib/catalog/catalog-server';
import { serverI18n } from '@/lib/navigation/server-locale';
import { defaultHomeBlocks } from '@/lib/content/home-blocks';
import { VisualPreviewCanvas } from '@/components/visual-builder/visual-preview-canvas';

export const dynamic = 'force-dynamic';

export default async function VisualPreviewPage() {
  const { locale, t, site, categories } = await serverI18n();
  const blocks = site.homeBlocks ?? defaultHomeBlocks(t('دنیای دیجیتال تو'));
  const catalog = await getCatalogPage(locale, { condition: 'new', pageSize: 8 }).catch(() => ({
    products: [],
  }));

  return (
    <VisualPreviewCanvas
      initialHero={site.hero}
      initialBlocks={blocks}
      categories={categories}
      products={catalog.products}
      locale={locale}
    />
  );
}
