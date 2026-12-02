import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseFieldOptions,
  parseFieldValidation,
} from '../src/api/contracts/dynamic-workspace-model.ts';
import { suggestFieldKey } from '../src/features/dynamic-studio/dynamic-field-templates.ts';
import { buildCsvContent } from '../src/utils/dynamic-csv.ts';
import { filteredNavigationGroups } from '../src/layout/admin-navigation.ts';

test('parseFieldOptions and parseFieldValidation fail safe on invalid JSON', () => {
  assert.deepEqual(parseFieldOptions(''), []);
  assert.deepEqual(parseFieldOptions('{broken'), []);
  assert.deepEqual(parseFieldOptions('{"not":"array"}'), []);
  assert.deepEqual(parseFieldOptions('[{"value":"a","labelFa":"الف","labelEn":"A"}]'), [
    { value: 'a', labelFa: 'الف', labelEn: 'A' },
  ]);

  assert.deepEqual(parseFieldValidation(''), {});
  assert.deepEqual(parseFieldValidation('{broken'), {});
  assert.deepEqual(parseFieldValidation('{"required":true,"min":0}'), {
    required: true,
    min: 0,
  });
});

test('filteredNavigationGroups applies dynamic menu overrides while preserving permissions and dynamic-studio', () => {
  const permissions = ['cms.write', 'catalog.read', 'inventory.read'];
  const groups = filteredNavigationGroups(permissions, '', {
    groups: [
      {
        id: 'custom-top',
        label: 'بخش‌های پرکاربرد',
        pages: [
          { id: 'inventory', label: 'انبار مرکزی', hidden: false },
          { id: 'products', label: 'کالاها', hidden: true },
          { id: 'staff', label: 'کارکنان', hidden: false },
          { id: 'dynamic-studio', label: 'طراح پویا', hidden: true },
        ],
      },
    ],
  });

  const top = groups.find((g) => g.id === 'custom-top');
  assert.ok(top, 'custom group should be rendered');
  assert.equal(top.label, 'بخش‌های پرکاربرد');
  // inventory renamed
  assert.equal(top.items.find((i) => i.id === 'inventory')?.label, 'انبار مرکزی');
  // products hidden
  assert.equal(
    top.items.find((i) => i.id === 'products'),
    undefined,
  );
  // staff excluded by permission check even though hidden=false
  assert.equal(
    top.items.find((i) => i.id === 'staff'),
    undefined,
  );
  // dynamic-studio can never be hidden so admin never locks themselves out
  assert.equal(top.items.find((i) => i.id === 'dynamic-studio')?.label, 'طراح پویا');
});

test('suggestFieldKey produces valid lowercase snake_case keys from Persian and Latin text', () => {
  assert.equal(suggestFieldKey('کد قفسه'), 'kd_qfsh');
  assert.equal(suggestFieldKey('Shelf Code 2'), 'shelf_code_2');
  assert.equal(suggestFieldKey('123'), 'f_123');
  assert.equal(suggestFieldKey('   '), 'custom_field');
});

test('buildCsvContent emits UTF-8 BOM, escapes quotes, and neutralizes spreadsheet formula injection', () => {
  const csv = buildCsvContent(['کد', 'نام', 'یادداشت'], [['=CMD()', 'گوشی "پرو"', '+1234']]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"\'=CMD()"'));
  assert.ok(csv.includes('"گوشی ""پرو"""'));
  assert.ok(csv.includes('"\'+1234"'));
});
