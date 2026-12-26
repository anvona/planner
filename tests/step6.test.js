const test=require('node:test');
const assert=require('node:assert/strict');
const {createBackup,mergeBackup}=require('../script.js');
const empty=()=>({tasks:[],events:[],forms:[],employees:[],managers:[],departments:[],formEmployeeIds:{},formManagerIds:{}});
test('копия объединяется без дублей и сохраняет локальную запись при конфликте',()=>{
 const source=empty(); source.tasks=[{id:'t',name:'Тест',dueDate:'2027-01-01',status:'В работе',updatedAt:'2027-01-01T00:00:00.000Z'}]; source.events=[{id:'e',date:'2027-01-02',time:'10:00',description:'Встреча',updatedAt:'2027-01-01T00:00:00.000Z'}];
 const first=mergeBackup(empty(),createBackup(source)); assert.equal(first.added,2); assert.equal(first.state.events[0].time,'10:00');
 const again=mergeBackup(first.state,createBackup(source));assert.equal(again.added,0);assert.equal(again.skipped,2);
 const other=empty();other.tasks=[{...source.tasks[0],name:'Другое'}];const conflict=mergeBackup(first.state,createBackup(other));assert.equal(conflict.conflicts.length,1);assert.equal(conflict.state.tasks[0].name,'Тест');
});
test('повреждённая копия и отсутствующие ссылки отклоняются без изменения данных',()=>{
 const local=empty(), bad=empty();bad.tasks=[{id:'t',name:'Тест',dueDate:'2027-01-01',status:'В работе',employeeId:'missing',updatedAt:'2027-01-01T00:00:00.000Z'}];
 assert.throws(()=>mergeBackup(local,createBackup(bad)));assert.deepEqual(local,empty());
 assert.throws(()=>mergeBackup(local,{version:99,data:bad}));
 bad.tasks.push({...bad.tasks[0]});assert.throws(()=>mergeBackup(local,createBackup(bad)));
 const broken=empty();broken.tasks=[{id:'t',name:'Тест',dueDate:'2027-01-01',status:'Выполнено'}];assert.throws(()=>mergeBackup(local,createBackup(broken)));
});
test('копия переносит справочники, ссылки, серию и историю задачи',()=>{
 const source=empty();source.employees=[{id:'p',name:'Исполнитель',updatedAt:'2027-01-01T00:00:00.000Z'}];source.managers=[{id:'m',name:'Руководитель',updatedAt:'2027-01-01T00:00:00.000Z'}];source.forms=[{id:'f',name:'Форма',code:'',period:'',employee:'',manager:'',updatedAt:'2027-01-01T00:00:00.000Z'}];source.formEmployeeIds={f:'p'};source.formManagerIds={f:'m'};
 source.tasks=[{id:'t',name:'Задача',dueDate:'2027-01-30',status:'В работе',employeeId:'p',managerId:'m',formId:'f',seriesId:'s',seriesDate:'2027-01-25',updatedAt:'2027-01-01T00:00:00.000Z',dateHistory:[{from:'2027-01-25',to:'2027-01-30',changedAt:'2027-01-26T10:00:00Z'}]}];
 const copy=JSON.parse(JSON.stringify(createBackup(source)));const imported=mergeBackup(empty(),copy).state;
 assert.equal(imported.tasks[0].seriesId,'s');assert.deepEqual(imported.tasks[0].dateHistory,source.tasks[0].dateHistory);assert.equal(imported.formEmployeeIds.f,'p');assert.equal(imported.formManagerIds.f,'m');
});
test('импорт отклоняет записи без даты изменения и принимает неизменённую начальную форму',()=>{
 const source=empty();source.tasks=[{id:'t',name:'Тест',dueDate:'2027-01-01',status:'В работе'}];
 assert.throws(()=>mergeBackup(empty(),createBackup(source)),/дата изменения/);
 const initial=require('../script.js').INITIAL_FORMS[0];const base=empty();base.forms=[initial];
 assert.equal(mergeBackup(empty(),createBackup(base)).state.forms.length,1);
});

test('импорт отклоняет слишком большой файл до чтения',()=>{
 const {validateBackupSize}=require('../script.js');
 assert.doesNotThrow(()=>validateBackupSize(10*1024*1024));
 assert.throws(()=>validateBackupSize(10*1024*1024+1));
 assert.throws(()=>validateBackupSize(-1));
});
