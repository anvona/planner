const test = require('node:test');
const assert = require('node:assert/strict');
const { INITIAL_FORMS, searchForms } = require('../script.js');

test('начальные формы доступны и имеют уникальные постоянные идентификаторы', () => {
  assert.equal(INITIAL_FORMS.length, 302);
  assert.equal(new Set(INITIAL_FORMS.map(form => form.id)).size, INITIAL_FORMS.length);
  assert.ok(INITIAL_FORMS.every(form => /^form-2026-\d{3}$/.test(form.id) && form.name));
});

test('поиск находит форму по названию и коду без учёта регистра', () => {
  const forms = [{ name: 'Отчёт по закупкам', code: 'АБ-12', employee: 'Специалист отдела снабжения' }, { name: 'План работ', code: 'ВГ-3', employee: '' }];
  assert.deepEqual(searchForms(forms, ' ЗАКУПКАМ '), [forms[0]]);
  assert.deepEqual(searchForms(forms, 'аб-12'), [forms[0]]);
  assert.deepEqual(searchForms(forms, ' СНАБЖЕНИЯ '), [forms[0]]);
  assert.deepEqual(searchForms(forms, 'несуществующая форма'), []);
  assert.deepEqual(searchForms(forms, ''), forms);
});
