const test=require('node:test');
const assert=require('node:assert/strict');
const {buildReport}=require('../script.js');
test('фильтры отчёта и показатели используют один список задач',()=>{
 const tasks=[{name:'А',dueDate:'2027-01-02',employeeId:'e',managerId:'m',status:'В работе'}, {name:'Б',dueDate:'2027-01-03',employeeId:'e',managerId:'m',status:'Выполнено',completedDate:'2027-01-04'}, {name:'В',dueDate:'2027-01-04',employeeId:'x',status:'Запланировано'}, {name:'Архив',dueDate:'2027-01-03',employeeId:'e',managerId:'m',status:'Запланировано',archived:true}];
 const f={from:'2027-01-02',to:'2027-01-03',employeeId:'e',managerId:'m'};
 const r=buildReport(tasks,f,'2027-01-05');assert.deepEqual(r.list.map(x=>x.name),['А','Б']);assert.equal(r.counts.total,2);assert.equal(r.counts.overdue,1);assert.equal(r.counts.late,1);
 assert.deepEqual(buildReport(tasks,{...f,late:'other'},'2027-01-05').list.map(x=>x.name),['Б']);
 assert.deepEqual(buildReport(tasks,{...f,late:'late'},'2027-01-05').list.map(x=>x.name),['Б']);
 assert.equal(buildReport(tasks,{...f,includeArchive:true},'2027-01-05').counts.total,3);
 assert.equal(buildReport(tasks,{...f,status:'В работе'},'2027-01-05').counts.total,1);
});
