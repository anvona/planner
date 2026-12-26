const test = require('node:test');
const assert = require('node:assert/strict');
const { saveTask, moveCalendarItem, changeTaskStatus, archiveTask, buildReport, createBackup, mergeBackup, createRecurringTasks, editSeriesTasks } = require('../script.js');
const empty = () => ({tasks:[],events:[],forms:[],employees:[],managers:[],departments:[],formEmployeeIds:{},formManagerIds:{}});

test('задача проходит перенос, выполнение, отчёт, архив и повторный импорт копии', () => {
  let state=saveTask(empty(),{name:'Учебная задача',dueDate:'2027-01-25'},'t','2027-01-01T12:00:00Z','2027-01-01');
  state=moveCalendarItem(state,'task','t','2027-01-30','2027-01-27T12:00:00Z','2027-01-27');
  state=changeTaskStatus(state,'t','Выполнено','2027-01-31','2027-01-31T12:00:00Z');
  let report=buildReport(state.tasks,{from:'2027-01-01',to:'2027-01-31'},'2027-01-31');
  assert.equal(report.counts.late,1); assert.equal(report.list[0].dateHistory.length,1);
  state=archiveTask(state,'t',true,'2027-02-01T12:00:00Z');
  assert.equal(buildReport(state.tasks,{},'2027-02-01').counts.total,0);
  assert.equal(buildReport(state.tasks,{includeArchive:true},'2027-02-01').counts.total,1);
  state=archiveTask(state,'t',false,'2027-02-01T13:00:00Z');
  const file=JSON.stringify(createBackup(state)); const imported=mergeBackup(empty(),JSON.parse(file));
  assert.equal(imported.state.tasks[0].dateHistory.length,1);
  const repeated=mergeBackup(imported.state,JSON.parse(file));
  assert.equal(repeated.added,0); assert.equal(repeated.state.tasks.length,1);
});

test('изменение одной задачи серии не мешает последующему изменению остальных', () => {
  let counter=0; let state=createRecurringTasks(empty(),{name:'Серия',dueDate:'2027-01-31'},'2027-03-31','monthly',()=>`id-${++counter}`,'2027-01-01T12:00:00Z');
  const [first,second]=state.tasks;
  state=editSeriesTasks(state,second.id,{name:'Исключение',dueDate:second.dueDate},'one','2027-01-02T12:00:00Z','2027-01-02');
  state=editSeriesTasks(state,first.id,{name:'Обновлённая серия',dueDate:first.dueDate},'future','2027-01-03T12:00:00Z','2027-01-03');
  assert.deepEqual(state.tasks.map(t=>t.name),['Обновлённая серия','Исключение','Обновлённая серия']);
  assert.deepEqual(state.tasks.map(t=>t.dueDate),['2027-01-31','2027-02-28','2027-03-31']);
});
