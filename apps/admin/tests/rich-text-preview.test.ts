import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cmsPagePreview } from '../src/features/content/cms-image-model.ts';
import { extractRichTextImageUrls } from '@sayman/web-shared/lib/content/rich-text-contract.ts';
import { resolveEditorFeatures } from '../src/components/rich-text/rich-text-types.ts';

test('cmsPagePreview proxies local catalog images inside RichText blocks while keeping external URLs and persisted content intact', () => {
  const localImg = '/media/catalog/' + 'a'.repeat(32) + '/card.webp';
  const localSticker = '/media/catalog/' + 'b'.repeat(32) + '/card.webp';
  const externalImg = 'https://cdn.example.com/hero.webp';

  const content = {
    title: 'صفحهٔ غنی',
    description: '',
    blocks: [
      {
        id: 'c'.repeat(32),
        kind: 'RichText' as const,
        visibility: 'All' as const,
        heading: '',
        richDoc: {
          type: 'doc' as const,
          content: [
            { type: 'image', attrs: { src: localImg, alt: 'local' } },
            { type: 'image', attrs: { src: externalImg, alt: 'external' } },
            { type: 'sticker', attrs: { src: localSticker, label: 'sticker' } },
          ],
        },
      },
    ],
  };

  const preview = cmsPagePreview(content);
  const previewBlock = preview.blocks[0];
  assert.equal(previewBlock.kind, 'RichText');
  if (previewBlock.kind === 'RichText') {
    assert.deepEqual(extractRichTextImageUrls(previewBlock.richDoc), [
      '/api' + localImg,
      externalImg,
      '/api' + localSticker,
    ]);
  }
  // Persisted input remains untouched
  assert.deepEqual(extractRichTextImageUrls(content.blocks[0].richDoc), [
    localImg,
    externalImg,
    localSticker,
  ]);
});

test('resolveEditorFeatures merges preset defaults with custom feature overrides cleanly', () => {
  const full = resolveEditorFeatures('full');
  assert.equal(full.fonts, true);
  assert.equal(full.stickers, true);
  assert.equal(full.emojis, true);
  assert.equal(full.tables, true);

  const compact = resolveEditorFeatures('compact', { tables: true, externalImages: false });
  assert.equal(compact.tables, true);
  assert.equal(compact.externalImages, false);
  assert.equal(compact.codeBlocks, false);
  assert.equal(compact.stickers, true);
});

test('standalone RichTextEditor core has zero hard coupling to CMS features or app API clients', () => {
  const root = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../src/components/rich-text',
  );
  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'adapters') return [];
        return walk(full);
      }
      return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
    });

  const coreFiles = walk(root).filter((f) => path.basename(f) !== 'index.ts');
  assert.ok(coreFiles.length >= 10, 'Expected standalone rich-text core files');
  for (const file of coreFiles) {
    const src = fs.readFileSync(file, 'utf8');
    assert.equal(
      /from\s+['"][^'"]*\/(?:api|features)\//.test(src),
      false,
      `Core editor file ${path.relative(root, file)} must stay decoupled from app api/features`,
    );
  }
});
