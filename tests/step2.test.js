const test = require('node:test');
const assert = require('node:assert/strict');
const { saveTask, writeState, managerForDepartment, departmentFromEmployee, addInitialDepartments, addInitialManagers, managerForForm, calculateDue25, addInitialEmployees, employeeForForm, updateFormDetails, saveDirectoryEntry, formsForEmployee } = require('../script.js');

test('руководитель добавляет и переименовывает справочник, связь задачи сохраняется', () => {
  const original={ employees:[], managers:[], forms:[], tasks:[{id:'t',employeeId:'e1'}] };
  const created=saveDirectoryEntry(original,'manager','employees','e1','Сотрудник А',{},'now');
  const renamed=saveDirectoryEntry(created,'manager','employees','e1','Сотрудник Б',{},'later');
  assert.equal(renamed.employees.length,1);
  assert.equal(renamed.employees.find(x=>x.id===renamed.tasks[0].employeeId).name,'Сотрудник Б');
  assert.throws(()=>saveDirectoryEntry(renamed,'employee','employees','e2','Сотрудник В',{},'now'));
  assert.throws(()=>saveDirectoryEntry(renamed,'manager','employees','e2','  ',{},'now'));
  assert.equal(original.employees.length,0);
  for (const kind of ['managers','forms']) {
    const next=saveDirectoryEntry(original,'manager',kind,'id','Название',{code:'К',period:'',frequency:''},'now');
    assert.equal(next[kind][0].name,'Название');
    assert.throws(()=>saveDirectoryEntry(next,'employee',kind,'id','Изменение',{},'now'));
  }
});

test('переименование формы сохраняет изменённые вручную названия и назначение исполнителя', () => {
  const state={forms:[{id:'f',name:'Форма',code:'',period:'',employee:'',manager:''}],employees:[{id:'e',name:'Исполнитель'}],tasks:[{id:'a',formId:'f',name:'Форма'},{id:'b',formId:'f',name:'Мой вариант'}],formEmployeeIds:{}};
  const next=saveDirectoryEntry(state,'manager','forms','f','Новое',{code:'',period:'',frequency:'',employeeId:'e'},'now');
  assert.deepEqual(next.tasks.map(x=>x.name),['Новое','Мой вариант']);
  assert.equal(employeeForForm(next,next.forms[0]),'e');
  assert.deepEqual(formsForEmployee(next,'e').map(x=>x.id),['f']);
  const cleared=saveDirectoryEntry(next,'manager','forms','f','Новое',{code:'',period:'',frequency:'',employeeId:''},'later');
  assert.deepEqual(formsForEmployee(cleared,'e'),[]);
  assert.throws(()=>saveDirectoryEntry(state,'manager','forms','f','Форма',{code:'',period:'',frequency:'',employeeId:'missing'},'now'));
});

test('по исполнителю доступны его формы, включая совместные', () => {
  const forms = [{id:'f1', employee:'Специалист ⟦TEST-PERSON-1⟧'}, {id:'f2', employee:'⟦TEST-PERSON-1⟧, ⟦TEST-PERSON-2⟧'}, {id:'f3', employee:'Специалист ⟦TEST-PERSON-2⟧'}];
  const state = { forms, formEmployeeIds: {f1:'e1', f3:'e2'} };
  assert.deepEqual(formsForEmployee(state, 'e1').map(x=>x.id), ['f1', 'f2']);
  assert.deepEqual(formsForEmployee(state, 'e2').map(x=>x.id), ['f2', 'f3']);
  assert.deepEqual(formsForEmployee(state, ''), forms);
  assert.deepEqual(formsForEmployee(state, 'unknown'), []);
});

test('выбор периодичности сохраняет исходное описание и ответственных', () => {
  const item = { id: 'f1', employee: 'Исполнитель', manager: 'Руководитель' };
  for (const frequency of ['Ежемесячно', 'Ежеквартально']) {
    const updated = updateFormDetails(item, { code: 'А', period: 'До 25 числа', frequency });
    assert.equal(updated.frequency, frequency);
    assert.equal(updated.period, 'До 25 числа');
    assert.equal(updated.employee, item.employee);
    assert.equal(updated.manager, item.manager);
  }
});

test('исполнитель формы подставляется, неоднозначный остаётся пустым', () => {
  const state = addInitialEmployees({ employees: [{ id: 'e1', name: 'Специалист ⟦ПРИМЕР⟧' }] }, [
    { id: 'f1', employee: 'Специалист ⟦ПРИМЕР⟧' },
    { id: 'f2', employee: 'Специалист ⟦ПРИМЕР⟧, специалист ⟦ПРИМЕР-2⟧' },
    { id: 'f3', employee: '' },
  ]);
  assert.equal(employeeForForm(state, { id: 'f1' }), 'e1');
  assert.equal(employeeForForm(state, { id: 'f2' }), '');
  assert.equal(employeeForForm(state, { id: 'f3' }), '');
  assert.equal(employeeForForm({ ...state, employees: [{ id: 'e1', name: 'Другое название' }] }, { id: 'f1' }), 'e1');
  assert.deepEqual(addInitialEmployees(state, []), state);
});

test('расчёт срока на 25-е число учитывает выбор месяца и переход года', () => {
  assert.equal(calculateDue25(new Date(2026, 11, 30), 'current'), '2026-12-25');
  assert.equal(calculateDue25(new Date(2026, 11, 30), 'next'), '2027-01-25');
  assert.equal(calculateDue25(new Date(2026, 0, 1), ''), '');
});

test('руководители форм добавляются без дублей и подставляются по форме', () => {
  const initial = { managers: [{ id: 'manual', name: 'Руководитель ⟦ПРИМЕР⟧' }] };
  const next = addInitialManagers(initial, [{ id: 'form-1', manager: 'Руководитель ⟦ПРИМЕР⟧' }, { id: 'form-2', manager: 'Руководитель ⟦ПРИМЕР⟧' }]);
  assert.equal(managerForForm(next, { manager: '  Руководитель ⟦ПРИМЕР⟧ ' }), 'manual');
  assert.equal(managerForForm(next, { manager: '' }), '');
  assert.equal(next.managers.filter(x => x.name.includes('⟦ПРИМЕР⟧')).length, 1);
  const renamed = { ...next, managers: next.managers.map(x => x.id === 'manual' ? { ...x, name: 'Новое название' } : x) };
  assert.equal(managerForForm(renamed, { id: 'form-1', manager: 'Руководитель ⟦ПРИМЕР⟧' }), 'manual');
  assert.deepEqual(addInitialManagers(next), next);
});

test('отдел определяется только по однозначной должности, ручные записи сохраняются', () => {
  assert.equal(departmentFromEmployee('Начальник финансового отдела ⟦СИНТЕТИЧЕСКИЙ⟧'), 'Финансовый отдел');
  assert.equal(departmentFromEmployee('Начальник финансового отдела, начальник другого отдела'), '');
  assert.equal(departmentFromEmployee('Главный специалист'), '');
  const old = { departments: [{ id: 'custom', name: 'Финансовый отдел' }], forms: [{ employee: 'Начальник финансового отдела' }] };
  const next = addInitialDepartments(old);
  assert.deepEqual(next.departments, old.departments);
  assert.deepEqual(addInitialDepartments(next), next);
});

test('выбор отдела подставляет связанного руководителя', () => {
  const state = { departments: [{ id: 'd1', managerId: 'm1' }, { id: 'd2' }], managers: [{ id: 'm1', name: 'Руководитель' }] };
  assert.equal(managerForDepartment(state, 'd1'), 'm1');
  assert.equal(managerForDepartment(state, 'd2'), '');
  assert.equal(managerForDepartment(state, 'missing'), '');
  assert.equal(managerForDepartment({ ...state, managers: [] }, 'd1'), '');
});

test('создание и изменение задачи сохраняют идентификатор и статус', () => {
  const task = { name: 'Отчёт', departmentId: 'department-1', dueDate: '2028-02-29' };
  const first = saveTask({ tasks: [] }, task, 'task-1', '2028-01-01');
  const updated = saveTask(first, { ...task, name: 'Новый отчёт' }, 'task-1', '2028-01-02');
  assert.equal(updated.tasks.length, 1);
  assert.equal(updated.tasks[0].name, 'Новый отчёт');
  assert.equal(updated.tasks[0].status, 'Запланировано');
  assert.equal(updated.tasks[0].id, 'task-1');
});

test('данные сохраняются и ошибка хранилища передаётся вызывающему коду', () => {
  const storage = { setItem(key, value) { this[key] = value; } };
  const state = { tasks: [{ id: 'task-1' }], events: [{ id: 'event-1' }] };
  writeState(storage, 'test', state);
  assert.deepEqual(JSON.parse(storage.test), state);
  assert.throws(() => writeState({ setItem() { throw new Error('нет места'); } }, 'test', state));
});

test('нельзя сохранить задачу без обязательных полей или с неверной датой', () => {
  for (const task of [
    { name: ' ', departmentId: 'x', dueDate: '2026-02-01' },
    { name: 'А', departmentId: 'x', dueDate: '2026-02-29' },
  ]) assert.throws(() => saveTask({ tasks: [] }, task, 'id', 'now'));
});

test('задача сохраняется без отдела, а ранее сохранённое значение не теряется при правке', () => {
  const task = { name: 'Отчёт', dueDate: '2026-02-01' };
  const created = saveTask({ tasks: [] }, task, 'new', 'now');
  assert.equal(created.tasks[0].name, 'Отчёт');
  const old = { tasks: [{ id: 'old', ...task, departmentId: 'legacy', status: 'В работе' }] };
  assert.equal(saveTask(old, { ...task, name: 'Новое название' }, 'old', 'later').tasks[0].departmentId, 'legacy');
});
