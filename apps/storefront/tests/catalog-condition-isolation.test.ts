import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogBrowseCondition } from '../lib/catalog/catalog-contract.ts';

test('catalogBrowseCondition isolates used products exclusively to the dedicated used section', () => {
  // General catalog & search always show new products only
  assert.equal(catalogBrowseCondition({}), 'new');
  assert.equal(catalogBrowseCondition({ query: 'iphone' }), 'new');

  // Any category always shows new products only, even if condition=used is passed
  assert.equal(catalogBrowseCondition({ categoryId: 'phones' }), 'new');
  assert.equal(catalogBrowseCondition({ categoryId: 'phones', condition: 'used' }), 'new');
  assert.equal(
    catalogBrowseCondition({ categoryId: 'laptops', query: 'macbook', condition: 'used' }),
    'new',
  );

  // Dedicated Used Products section (condition=used, no category) shows used products
  assert.equal(catalogBrowseCondition({ condition: 'used' }), 'used');
  assert.equal(catalogBrowseCondition({ condition: 'used', query: 'iphone' }), 'used');
});
