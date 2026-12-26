const test = require('node:test');
const assert = require('node:assert/strict');
const { recurrenceDates, createRecurringTasks, archiveTask, editSeriesTasks } = require('../script.js');

test('повторения учитывают последний день месяца и високосный год', () => {
  assert.deepEqual(recurrenceDates('2028-01-31','2028-04-30','monthly'),['2028-01-31','2028-02-29','2028-03-31','2028-04-30']);
  assert.deepEqual(recurrenceDates('2028-02-29','2032-02-29','yearly'),['2028-02-29','2029-02-28','2030-02-28','2031-02-28','2032-02-29']);
  assert.deepEqual(recurrenceDates('2027-01-31','2027-07-31','quarterly'),['2027-01-31','2027-04-30','2027-07-31']);
  assert.deepEqual(recurrenceDates('2027-01-01','2027-01-15','weekly'),['2027-01-01','2027-01-08','2027-01-15']);
});

test('изменение серии не затрагивает исключения, архив и выполненные задачи', () => {
  const base={seriesId:'s',name:'Старое',status:'Запланировано'};
  const state={tasks:[{...base,id:'a',seriesDate:'2027-01-01',dueDate:'2027-01-01'},{...base,id:'b',seriesDate:'2027-02-01',dueDate:'2027-02-01'},{...base,id:'c',seriesDate:'2027-03-01',dueDate:'2027-03-01',seriesException:true},{...base,id:'d',seriesDate:'2027-04-01',dueDate:'2027-04-01',status:'Выполнено'}]};
  const result=editSeriesTasks(state,'a',{name:'Новое',dueDate:'2027-01-01'},'future','now');
  assert.deepEqual(result.tasks.map(t=>t.name),['Новое','Новое','Старое','Старое']);
  assert.throws(()=>editSeriesTasks(state,'a',{name:'Новое',dueDate:'2027-01-02'},'future','now'));
  assert.equal(editSeriesTasks(state,'a',{name:'Новое',dueDate:'2027-01-02'},'one','now','2026-12-01').tasks[0].seriesException,true);
});

test('серия ограничена 500 задачами и архивирование не удаляет данные', () => {
  assert.throws(()=>recurrenceDates('2020-01-01','2040-01-01','weekly'));
  assert.equal(recurrenceDates('2020-01-01','2029-07-25','weekly').length,500);
  assert.throws(()=>recurrenceDates('2020-01-01','2029-08-01','weekly'));
  let n=0; const state=createRecurringTasks({tasks:[]},{name:'Отчёт',dueDate:'2027-01-01'},'2027-01-08','weekly',()=>String(++n),'now');
  assert.equal(state.tasks.length,2);
  const archived=archiveTask(state,state.tasks[0].id,true,'later');
  assert.equal(archived.tasks[0].name,'Отчёт');
  assert.equal(archiveTask(archived,state.tasks[0].id,false,'later').tasks[0].archived,false);
});
