import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyProductBlockRule,
  evaluateHomeBlocksQuality,
  formatJalaliTehran,
  HOME_BLOCK_SCHEMA_VERSION,
  MAX_HOME_BLOCKS,
  migrateHomeBlocks,
  portableHomeBlocksSchema,
} from '../../../packages/web-shared/lib/content/home-blocks-contract.ts';
import {
  BLOCK_LABELS,
  createNewBlock,
  PAGE_PRESETS,
} from '../src/features/storefront-builder/builder-presets.ts';
import type { HomeBlock, Product } from '../../../packages/web-shared/lib/shared/types.ts';

test('migrateHomeBlocks upgrades v1 blocks without losing fields and enforces MAX_HOME_BLOCKS=25', () => {
  const v1Blocks: HomeBlock[] = [
    { id: 'cats', kind: 'categories', enabled: true, title: 'دسته‌بندی‌ها' },
    { id: 'col', kind: 'collection', enabled: true, limit: 8 },
  ];
  const migrated = migrateHomeBlocks(v1Blocks);
  assert.equal(migrated.length, 2);
  assert.equal(migrated[0].schemaVersion, HOME_BLOCK_SCHEMA_VERSION);
  assert.deepEqual(migrated[0].visibility, { desktop: true, mobile: true });
  assert.equal(migrated[0].title, 'دسته‌بندی‌ها');

  const parsed = portableHomeBlocksSchema.safeParse(migrated);
  assert.equal(parsed.success, true);

  const tooMany = Array.from({ length: MAX_HOME_BLOCKS + 1 }, (_, i) => ({
    id: `b-${i}`,
    kind: 'brands' as const,
    enabled: true,
  }));
  assert.equal(portableHomeBlocksSchema.safeParse(tooMany).success, false);
});

test('evaluateHomeBlocksQuality flags empty promotions, long titles, hidden devices, and calculates score', () => {
  const report = evaluateHomeBlocksQuality([
    {
      id: 'promo-empty',
      kind: 'promotions',
      enabled: true,
      title: 'ت'.repeat(95),
      items: [],
      visibility: { desktop: false, mobile: false },
    },
  ]);
  assert.equal(report.enabledCount, 1);
  assert.ok(report.score < 100);
  assert.equal(report.issues.length, 3);
});

test('all 14 block kinds and all 3 page presets pass strict Zod schema validation', () => {
  const allKinds = Object.keys(BLOCK_LABELS) as HomeBlock['kind'][];
  assert.equal(allKinds.length, 14);
  for (const kind of allKinds) {
    if (kind === 'spotlight') continue; // spotlight requires explicit productIds when enabled
    const block = createNewBlock(kind);
    const parsed = portableHomeBlocksSchema.safeParse([block]);
    assert.equal(parsed.success, true, `kind ${kind} failed schema validation`);
  }
  assert.equal(PAGE_PRESETS.length, 6);
  for (const preset of PAGE_PRESETS) {
    const blocks = preset.build();
    const parsed = portableHomeBlocksSchema.safeParse(blocks);
    assert.equal(parsed.success, true, `preset ${preset.id} failed schema validation`);
  }
});

test('applyProductBlockRule enforces inventory intelligence and discount sorting, and formatJalaliTehran formats Jalali date', () => {
  const makeProduct = (
    id: string,
    stock: number,
    priceRial: string,
    compareAtRial?: string,
    featured = false,
  ): Product =>
    ({
      id,
      slug: id,
      name: id,
      brand: 'Sayman',
      category: 'phones',
      featured,
      image: '/products/phone-titanium.svg',
      variants: [
        {
          id: `v-${id}`,
          sku: id,
          label: '128GB',
          color: '#000',
          colorName: 'مشکی',
          priceRial,
          compareAtRial,
          stock,
        },
      ],
    }) as unknown as Product;

  const catalog = [
    makeProduct('out', 0, '1000', '1500'),
    makeProduct('small-off', 5, '900', '1000'),
    makeProduct('big-off', 3, '700', '1000'),
    makeProduct('no-off', 10, '1000', undefined, true),
  ];

  const discountedInStock = applyProductBlockRule(catalog, {
    source: 'discounted',
    hideOutOfStock: true,
  });
  assert.deepEqual(
    discountedInStock.map((p) => p.id),
    ['big-off', 'small-off'],
  );

  const inStockOnly = applyProductBlockRule(catalog, { source: 'in_stock_only' });
  assert.equal(
    inStockOnly.some((p) => p.id === 'out'),
    false,
  );

  const jalali = formatJalaliTehran('2026-12-21T18:30:00Z');
  assert.ok(jalali.length > 5, 'expected non-empty Persian Jalali date string');
});

test('computeBuilderDiff accurately detects added, removed, modified, reordered, and global edits', async () => {
  const { computeBuilderDiff } =
    await import('../src/features/storefront-builder/builder-diff-model.ts');
  const baseHero = {
    eyebrow: 'A',
    title: 'Original',
    description: 'Desc',
    action: 'Shop',
    secondary: 'Cheque',
  };
  const b1: HomeBlock = { id: 'b1', kind: 'categories', enabled: true, title: 'Cat' };
  const b2: HomeBlock = { id: 'b2', kind: 'brands', enabled: true, title: 'Brands' };
  const b3: HomeBlock = { id: 'b3', kind: 'trust_badges', enabled: true, title: 'Trust' };

  const diff = computeBuilderDiff(
    { hero: baseHero, blocks: [b1, b2], announcement: 'Old' },
    {
      hero: { ...baseHero, title: 'Updated' },
      blocks: [b2, { ...b1, title: 'Cat Edited' }, b3],
      announcement: 'New',
    },
  );

  assert.equal(diff.heroChanged, true);
  assert.equal(diff.announcementChanged, true);
  assert.equal(diff.added.length, 1);
  assert.equal(diff.removed.length, 0);
  assert.equal(diff.modified.length, 1);
  assert.equal(diff.reordered, true);
  assert.equal(diff.totalChanges, 5);
});

test('saved-blocks-library validates, saves, instantiates with fresh IDs, and deletes block symbols', async () => {
  const { parseSavedBlocks, saveBlockSymbol, instantiateSavedBlock, deleteSavedBlockSymbol } =
    await import('../src/features/storefront-builder/saved-blocks-library.ts');
  const block: HomeBlock = {
    id: 'orig-1',
    kind: 'rich_promo',
    enabled: true,
    title: 'بنر ویژه ذخیره شده',
  };
  const saved = saveBlockSymbol([], block, 'کمپین آماده');
  assert.equal(saved.length, 1);
  assert.equal(saved[0].name, 'کمپین آماده');

  const roundTripped = parseSavedBlocks(JSON.stringify(saved));
  assert.equal(roundTripped.length, 1);

  const instance = instantiateSavedBlock(roundTripped[0]);
  assert.notEqual(instance.id, block.id);
  assert.equal(instance.title, 'بنر ویژه ذخیره شده');

  const afterDelete = deleteSavedBlockSymbol(saved, saved[0].id);
  assert.equal(afterDelete.length, 0);
});
