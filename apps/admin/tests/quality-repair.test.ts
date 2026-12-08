import test from 'node:test';
import assert from 'node:assert/strict';
import { updateAppearance } from '../src/features/content/cms-design-draft.ts';
import { resolveSiteDesign } from '@sayman/web-shared/lib/content/site-design.ts';
import { upsertCategoryTemplate } from '../src/features/catalog/template-library.ts';
import { productInput, draftOfProduct } from '../src/features/catalog/product-editor-model.ts';
import {
  saveProductHelp,
  type ProductHelpContent,
  type ProductHelpDraft,
} from '../src/features/catalog/product-help-command.ts';

test('a new template is appended and moving a default preserves other templates and input snapshots', () => {
  const old = [{ id: 'old', defaultCategoryIds: ['phones', 'laptops'] }];
  const next = upsertCategoryTemplate(old, { id: 'new', defaultCategoryIds: ['phones'] });
  assert.deepEqual(next, [
    { id: 'old', defaultCategoryIds: ['laptops'] },
    { id: 'new', defaultCategoryIds: ['phones'] },
  ]);
  assert.deepEqual(old[0].defaultCategoryIds, ['phones', 'laptops']);
  assert.equal(upsertCategoryTemplate([], next[1]).length, 1);
});
test('compact cards and category appearance survive the actual CMS resolution path', () => {
  const draft = { design: { schemaVersion: 1 as const, template: 'technology' as const } };
  const updated = {
    ...draft,
    ...updateAppearance(draft, { cards: 'compact', categoryCardStyles: { phones: 'minimal' } }),
  };
  assert.equal(resolveSiteDesign(updated).appearance.cards, 'compact');
  assert.equal(resolveSiteDesign(updated).appearance.categoryCardStyles.phones, 'minimal');
});
test('return and insurance descriptions are serialized and a missing image uses a generic placeholder only for publication', () => {
  const value = draftOfProduct(undefined, 'unique', []);
  value.returnPolicyFa = ' شرایط کالا ';
  value.insuranceEn = ' Coverage ';
  assert.deepEqual(productInput(value).imageUrls, []);
  assert.equal(productInput(value).returnPolicyFa, 'شرایط کالا');
  assert.equal(productInput(value).insuranceEn, 'Coverage');
  value.status = 'Published';
  assert.deepEqual(productInput(value).imageUrls, ['/products/placeholder.svg']);
});
test('supplemental saves use the version returned after PUT, can clear all content and reject competing drafts', async () => {
  const empty: ProductHelpContent = {
    accessoriesEnabled: false,
    accessoryIds: [],
    questions: [],
    isDemo: false,
  };
  let document = {
    draftJson: JSON.stringify({ ...empty, accessoryIds: ['other'] }),
    version: 'one',
  };
  const source: ProductHelpDraft = { document: { ...document } };
  let published: unknown;
  const transport = async <T>(path: string, init?: RequestInit): Promise<T> => {
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (!init) return { document: { ...document } } as T;
    if (init.method === 'PUT') {
      assert.equal(body.version, 'one');
      document = { draftJson: JSON.stringify(body.content), version: 'two' };
    }
    if (path.endsWith('/publish')) published = body;
    return undefined as T;
  };
  await saveProductHelp(transport, 'product', source, empty);
  assert.deepEqual(published, { version: 'two' });
  assert.deepEqual(JSON.parse(document.draftJson), empty);
  document = {
    draftJson: JSON.stringify({
      ...empty,
      questions: [{ question: 'edited', answer: 'elsewhere' }],
    }),
    version: 'three',
  };
  await assert.rejects(saveProductHelp(transport, 'product', source, empty), /تغییر کرده/);
});
