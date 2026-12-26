const test=require('node:test');
const assert=require('node:assert/strict');
const {saveTask,buildReport,createBackup,mergeBackup,sortedDeadlines}=require('../script.js');
const empty=()=>({tasks:[],events:[],forms:[],employees:[],managers:[],departments:[],formEmployeeIds:{},formManagerIds:{}});

test('100 вымышленных задач, длинные названия и резервная копия сохраняют все данные',()=>{
  let state=empty();
  for(let i=0;i<100;i++) {
    const name=i===0 ? 'ТестовоеНазвание'.repeat(100) : `Учебная задача ${i}`;
    state=saveTask(state,{name,dueDate:`2027-01-${String(i%28+1).padStart(2,'0')}`},`task-${i}`,'2027-01-01T12:00:00.000Z','2027-01-01');
  }
  const report=buildReport(state.tasks,{from:'2027-01-01',to:'2027-01-31'},'2027-01-15');
  assert.equal(report.counts.total,100);
  assert.equal(report.list.length,100);
  const restored=mergeBackup(empty(),JSON.parse(JSON.stringify(createBackup(state))));
  assert.equal(restored.state.tasks.length,100);
  assert.equal(restored.state.tasks[0].name,state.tasks[0].name);
  assert.equal(mergeBackup(restored.state,createBackup(state)).added,0);
});

test('пустые задачи и справочники дают пустые списки и корректную копию',()=>{
  const state=empty();
  assert.equal(buildReport(state.tasks,{},'2027-01-01').counts.total,0);
  assert.deepEqual(sortedDeadlines(state.tasks,'2027-01-01','2027-01-31'),{upcoming:[],overdue:[]});
  assert.equal(mergeBackup(empty(),createBackup(state)).added,0);
});
