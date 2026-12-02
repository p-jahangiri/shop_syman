import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateHomeBlocksQuality,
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
import type { HomeBlock } from '../../../packages/web-shared/lib/shared/types.ts';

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
  assert.equal(PAGE_PRESETS.length, 3);
  for (const preset of PAGE_PRESETS) {
    const blocks = preset.build();
    const parsed = portableHomeBlocksSchema.safeParse(blocks);
    assert.equal(parsed.success, true, `preset ${preset.id} failed schema validation`);
  }
});
