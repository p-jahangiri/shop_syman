import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DYNAMIC_ENTITY_LABELS,
  DYNAMIC_FIELD_TYPE_LABELS,
  parseFieldOptions,
  parseFieldValidation,
  type DynamicFieldDefinition,
} from '../src/api/contracts/dynamic-workspace-model.ts';
import {
  DYNAMIC_FIELD_PRESETS,
  suggestFieldKey,
} from '../src/features/dynamic-studio/dynamic-field-templates.ts';
import { buildCsvContent } from '../src/utils/dynamic-csv.ts';
import {
  countActiveDynamicFilters,
  matchesDynamicFilters,
  normalizeFilterText,
} from '../src/utils/dynamic-filter.ts';

test('dynamic workspace exposes all 9 entities and 18 field types with Persian labels', () => {
  const entities = Object.keys(DYNAMIC_ENTITY_LABELS);
  const fieldTypes = Object.keys(DYNAMIC_FIELD_TYPE_LABELS);
  assert.equal(entities.length, 9);
  assert.equal(fieldTypes.length, 18);
  assert.ok(entities.includes('inventory'));
  assert.ok(entities.includes('serial_inventory'));
  assert.ok(entities.includes('ticket'));
  for (const requiredType of [
    'datetime',
    'phone',
    'email',
    'percent',
    'rating',
    'tags',
    'national_code',
    'json',
  ]) {
    assert.ok(fieldTypes.includes(requiredType), `missing field type ${requiredType}`);
  }
});

test('parseFieldOptions and parseFieldValidation fail safe on invalid or empty JSON', () => {
  assert.deepEqual(parseFieldOptions(null), []);
  assert.deepEqual(parseFieldOptions(''), []);
  assert.deepEqual(parseFieldOptions('{not-json'), []);
  assert.deepEqual(parseFieldOptions('{"not":"array"}'), []);
  assert.deepEqual(parseFieldOptions('[{"value":"a","labelFa":"الف","labelEn":"A"}]'), [
    { value: 'a', labelFa: 'الف', labelEn: 'A' },
  ]);

  assert.deepEqual(parseFieldValidation(null), {});
  assert.deepEqual(parseFieldValidation('{broken'), {});
  assert.deepEqual(parseFieldValidation('{"required":true,"min":0,"max":100}'), {
    required: true,
    min: 0,
    max: 100,
  });
});

test('buildCsvContent emits UTF-8 BOM, escapes quotes, and neutralizes formula injection', () => {
  const csv = buildCsvContent(
    ['کد', 'توضیح', 'مبلغ'],
    [
      ['=SUM(A1:A2)', 'متن با "کوتیشن"', 1250000],
      ['+1234', '-drop', '@cmd'],
      [null, undefined, 'عادی'],
    ],
  );
  assert.ok(csv.startsWith('\uFEFF'), 'CSV should begin with UTF-8 BOM for Persian Excel support');
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 4);
  assert.equal(lines[0], '"کد","توضیح","مبلغ"');
  assert.equal(lines[1], `"'=SUM(A1:A2)","متن با ""کوتیشن""","1250000"`);
  assert.equal(lines[2], `"'${'+1234'}","'-drop","'@cmd"`);
  assert.equal(lines[3], '"","","عادی"');
});

test('suggestFieldKey produces valid snake_case JSON keys from Persian and English labels', () => {
  const validKey = /^[a-z][a-z0-9_]{1,63}$/;
  for (const sample of ['کد قفسه انبار', 'Shelf Code #1', 'شماره گارانتی', 'VIP Level']) {
    const key = suggestFieldKey(sample);
    assert.match(key, validKey, `suggested key "${key}" for "${sample}" must be valid snake_case`);
  }
});

test('all built-in dynamic field presets have valid keys and supported field types', () => {
  const validKey = /^[a-z][a-z0-9_]{1,63}$/;
  const supportedTypes = new Set(Object.keys(DYNAMIC_FIELD_TYPE_LABELS));
  const seen = new Set<string>();
  assert.ok(DYNAMIC_FIELD_PRESETS.length > 0, 'expected built-in dynamic field presets');
  for (const preset of DYNAMIC_FIELD_PRESETS) {
    assert.match(
      preset.fieldKey,
      validKey,
      `invalid preset key ${preset.fieldKey} in ${preset.entityKey}`,
    );
    assert.ok(
      supportedTypes.has(preset.fieldType),
      `unsupported preset type ${preset.fieldType} in ${preset.entityKey}`,
    );
    const pair = `${preset.entityKey}:${preset.fieldKey}`;
    assert.ok(!seen.has(pair), `duplicate preset key ${pair}`);
    seen.add(pair);
  }
});

test('matchesDynamicFilters filters boolean, select, tags, rating, and Persian digits accurately', () => {
  const makeField = (
    fieldKey: string,
    fieldType: DynamicFieldDefinition['fieldType'],
  ): DynamicFieldDefinition => ({
    id: fieldKey,
    entityKey: 'inventory',
    fieldKey,
    labelFa: fieldKey,
    labelEn: fieldKey,
    descriptionFa: '',
    fieldType,
    optionsJson: '[]',
    validationJson: '{}',
    defaultValueJson: null,
    sectionKey: 'general',
    showInTable: true,
    showInForm: true,
    filterable: true,
    sortable: false,
    readOnly: false,
    requiredPermission: null,
    sortOrder: 10,
    isActive: true,
    updatedBy: 'test',
    updatedAt: '2026-12-02T00:00:00Z',
    version: '1',
  });

  const fields = [
    makeField('shelf', 'text'),
    makeField('fragile', 'boolean'),
    makeField('grade', 'select'),
    makeField('tags', 'tags'),
    makeField('score', 'rating'),
  ];

  const rowValues = {
    shelf: 'قفسه A-12',
    fragile: true,
    grade: 'vip',
    tags: ['فوری', 'تهران'],
    score: 5,
  };

  assert.equal(normalizeFilterText('۱۲۳ ي ك'), '123 ی ک');
  assert.equal(countActiveDynamicFilters({ shelf: '۱۲', fragile: '' }), 1);
  assert.equal(matchesDynamicFilters(fields, rowValues, { shelf: '۱۲' }), true);
  assert.equal(matchesDynamicFilters(fields, rowValues, { fragile: 'true' }), true);
  assert.equal(matchesDynamicFilters(fields, rowValues, { fragile: 'false' }), false);
  assert.equal(matchesDynamicFilters(fields, rowValues, { grade: 'vip' }), true);
  assert.equal(matchesDynamicFilters(fields, rowValues, { grade: 'normal' }), false);
  assert.equal(matchesDynamicFilters(fields, rowValues, { tags: 'تهر' }), true);
  assert.equal(matchesDynamicFilters(fields, rowValues, { score: '5' }), true);
  assert.equal(matchesDynamicFilters(fields, rowValues, { score: '4' }), false);
  assert.equal(matchesDynamicFilters(fields, undefined, { shelf: 'A' }), false);
});
