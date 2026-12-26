const test = require('node:test');
const assert = require('node:assert/strict');
const { taskTiming, taskWasMoved, overdueDays, changeTaskStatus, sortedDeadlines, localDate, formatDate, moveCalendarItem, canChangeTaskSchedule, calendarTargetAfterTaskSave, saveTask, writeState, calendarDropDate } = require('../script.js');

test('старая история сохраняет просрочку при смене статуса и повторном переносе', () => {
  const task={id:'t',name:'Тест',dueDate:'2027-02-10',status:'Запланировано',dateHistory:[{from:'2027-01-25',to:'2027-02-10',changedAt:'2027-01-20T12:00:00Z',wasOverdue:false}]};
  let state={tasks:[task],events:[]};
  state=changeTaskStatus(state,'t','В работе','','2027-01-27T12:00:00Z');
  assert.equal(taskTiming(state.tasks[0],'2027-01-27'),'Просрочено');
  state=moveCalendarItem(state,'task','t','2027-02-15','2027-01-27T12:00:00Z','2027-01-27');
  assert.equal(state.tasks[0].dateHistory[1].wasOverdue,true);
  assert.equal(state.tasks[0].overdueSince,'2027-01-25');
});

test('после первоначального срока считаются рабочие дни между сроками', () => {
  const task={id:'t',name:'Отчёт',dueDate:'2027-01-25',status:'В работе'};
  assert.equal(overdueDays(task,'2027-01-25'),0);
  assert.equal(overdueDays(task,'2027-01-26'),1);
  const moved=moveCalendarItem({tasks:[task],events:[]},'task','t','2027-02-10','now','2027-01-27');
  assert.equal(overdueDays(moved.tasks[0],'2027-02-01'),12);
  assert.equal(overdueDays({...moved.tasks[0],status:'Выполнено'},'2027-02-01'),0);
  assert.equal(overdueDays({status:'В работе',overdueBeforeMove:true,dueDate:'2027-02-10'},'2027-02-01'),null);
});

test('перенос с 25 на 30 учитывает только рабочие дни', () => {
  const task={id:'t',name:'Отчёт',dueDate:'2027-01-25',status:'В работе'};
  const state=moveCalendarItem({tasks:[task],events:[]},'task','t','2027-01-30','now','2027-01-20');
  assert.equal(taskTiming(state.tasks[0],'2027-01-25'),'В работе');
  assert.equal(taskTiming(state.tasks[0],'2027-01-26'),'Просрочено');
  assert.equal(overdueDays(state.tasks[0],'2027-01-26'),4);
  const again=moveCalendarItem(state,'task','t','2027-02-01','later','2027-01-27');
  assert.equal(overdueDays(again.tasks[0],'2027-01-27'),5);
});

test('признак переноса появляется только при наличии истории изменений срока', () => {
  assert.equal(taskWasMoved({}), false);
  assert.equal(taskWasMoved({dateHistory:[]}), false);
  assert.equal(taskWasMoved({dateHistory:[{from:'2027-01-25',to:'2027-01-26'}]}), true);
});

test('дата отображается в порядке день, месяц, год без изменения хранимого значения', () => {
  const stored = '2027-01-27';
  assert.equal(formatDate(stored), '27.01.2027');
  assert.equal(stored, '2027-01-27');
  assert.equal(formatDate(''), '');
});

test('при отпускании над днём определяется дата только из сетки календаря', () => {
  const cell = { dataset: { calendarDate:'2027-01-27' } };
  const child = { closest: () => cell };
  assert.equal(calendarDropDate({ contains: node => node === cell }, child), '2027-01-27');
  assert.equal(calendarDropDate({ contains: () => false }, child), '');
  assert.equal(calendarDropDate({ contains: () => true }, null), '');
});

test('изменённый срок сохраняется и календарь переходит к нему для просмотра', () => {
  const previous = { id:'t', name:'Отчёт', dueDate:'2027-01-25', status:'Запланировано' };
  const state = saveTask({ tasks:[previous] }, { name:'Отчёт', dueDate:'2027-02-27' }, 't', 'now');
  const memory = { setItem(key,value) { this[key]=value; } };
  writeState(memory, 'test', state);
  const managerView = JSON.parse(memory.test);
  assert.equal(managerView.tasks[0].dueDate, '2027-02-27');
  assert.equal(calendarTargetAfterTaskSave(previous, managerView.tasks[0]), '2027-02-27');
  assert.equal(calendarTargetAfterTaskSave(previous, previous), '');
  assert.equal(canChangeTaskSchedule('manager'), false);
});

test('сроки и статусы задач меняются только в режиме сотрудника', () => {
  assert.equal(canChangeTaskSchedule('employee'), true);
  assert.equal(canChangeTaskSchedule('manager'), false);
  assert.equal(canChangeTaskSchedule('unknown'), false);
});

test('перенос изменяет дату только выбранной записи и сохраняет остальные данные', () => {
  const state={tasks:[{id:'t',name:'Отчёт',dueDate:'2027-05-25',status:'В работе'}],events:[{id:'e',date:'2027-05-25',time:'10:30',description:'Встреча'}]};
  const moved=moveCalendarItem(state,'task','t','2027-06-01','now');
  assert.equal(moved.tasks[0].dueDate,'2027-06-01');
  assert.equal(moved.tasks[0].status,'В работе');
  assert.deepEqual(moved.events,state.events);
  const event=moveCalendarItem(moved,'event','e','2027-06-02','later');
  assert.equal(event.events[0].time,'10:30');
  assert.equal(event.events[0].date,'2027-06-02');
  assert.equal(moveCalendarItem(event,'event','e','2027-06-02','later'),event);
  assert.throws(()=>moveCalendarItem(state,'task','t','2027-02-30','now'));
  assert.equal(moveCalendarItem({ ...state, tasks:[{...state.tasks[0],seriesId:'series'}] },'task','t','2027-06-01','now').tasks[0].seriesException,true);
});

test('срок сегодня не просрочен, а на следующий день задача просрочена', () => {
  const task = { name:'Отчёт', dueDate:'2027-05-25', status:'В работе' };
  assert.equal(taskTiming(task, '2027-05-25'), 'В работе');
  assert.equal(taskTiming(task, '2027-05-26'), 'Просрочено');
});

test('история сохраняет переносы, а просрочка не исчезает при переносе на будущее', () => {
  const original = { id:'t', name:'Отчёт', dueDate:'2027-01-25', status:'В работе' };
  const moved = moveCalendarItem({tasks:[original],events:[]},'task','t','2027-02-10','2027-01-27T10:00:00Z','2027-01-27');
  assert.equal(taskTiming(moved.tasks[0], '2027-01-27'), 'Просрочено');
  assert.equal(sortedDeadlines(moved.tasks,'2027-01-27','2027-01-31').overdue.length, 1);
  assert.deepEqual(moved.tasks[0].dateHistory[0], {from:'2027-01-25',to:'2027-02-10',changedAt:'2027-01-27T10:00:00Z',wasOverdue:true});
  const edited = saveTask(moved,{ name:'Отчёт',dueDate:'2027-02-11' },'t','2027-01-28T10:00:00Z','2027-01-28');
  assert.equal(edited.tasks[0].dateHistory.length, 2);
  assert.equal(taskTiming(edited.tasks[0], '2027-01-28'), 'Просрочено');
  const completed=changeTaskStatus(edited,'t','Выполнено','2027-01-28','now');
  assert.equal(completed.tasks[0].overdueBeforeMove, false);
  assert.equal(completed.tasks[0].dateHistory.length, 2);
});

test('перенос до окончания срока не создаёт ложную просрочку', () => {
  const state={tasks:[{id:'t',name:'Отчёт',dueDate:'2027-01-25',status:'Запланировано'}],events:[]};
  const moved=moveCalendarItem(state,'task','t','2027-02-10','now','2027-01-25');
  assert.equal(taskTiming(moved.tasks[0],'2027-01-25'),'Запланировано');
  assert.equal(moved.tasks[0].dateHistory[0].wasOverdue,false);
});

test('исполнение сравнивается со сроком, при возврате дата очищается', () => {
  const state={tasks:[{id:'x',name:'Отчёт',dueDate:'2027-05-25',status:'В работе',comment:'сохранить'}]};
  const completed=changeTaskStatus(state,'x','Выполнено','2027-05-26','now');
  assert.equal(taskTiming(completed.tasks[0],'2027-05-26'),'Выполнено с опозданием');
  assert.equal(taskTiming({...completed.tasks[0],completedDate:'2027-05-25'},'2027-05-26'),'Выполнено в срок');
  const reopened=changeTaskStatus(completed,'x','В работе','','later');
  assert.equal(reopened.tasks[0].completedDate,'');
  assert.equal(reopened.tasks[0].comment,'сохранить');
  assert.throws(()=>changeTaskStatus(state,'x','Выполнено','2027-02-29','now'));
});

test('ближайшие и просроченные разделяются по датам и исключают выполненные и архив', () => {
  const tasks=[{name:'Б',dueDate:'2027-05-25',status:'В работе'},{name:'А',dueDate:'2027-05-25',status:'Запланировано'},{name:'Старая',dueDate:'2027-05-24',status:'В работе'},{name:'Июнь',dueDate:'2027-06-01',status:'В работе'},{name:'Готово',dueDate:'2027-05-24',status:'Выполнено'},{name:'Архив',dueDate:'2027-05-23',status:'В работе',archived:true}];
  const lists=sortedDeadlines(tasks,'2027-05-25','2027-05-31');
  assert.deepEqual(lists.upcoming.map(x=>x.name),['А','Б']);
  assert.deepEqual(lists.overdue.map(x=>x.name),['Старая']);
  assert.equal(localDate(new Date(2028,1,29)),'2028-02-29');
});

test('архивирование и восстановление сохраняют историю переноса', () => {
  const { archiveTask } = require('../script.js');
  const state = {tasks:[{id:'t', name:'Тест', dueDate:'2027-01-25', status:'В работе'}], events:[]};
  const moved = moveCalendarItem(state, 'task', 't', '2027-01-30', '2027-01-26T12:00:00Z', '2027-01-26');
  const archived = archiveTask(moved, 't', true, '2027-01-27T12:00:00Z');
  const restored = archiveTask(archived, 't', false, '2027-01-28T12:00:00Z');
  assert.deepEqual(archived.tasks[0].dateHistory, moved.tasks[0].dateHistory);
  assert.deepEqual(restored.tasks[0].dateHistory, moved.tasks[0].dateHistory);
});

test('срок в выходные переносится на предыдущий рабочий день, а выходные не увеличивают просрочку', () => {
  const task={name:'Отчёт',dueDate:'2026-06-13',status:'В работе'};
  assert.equal(taskTiming(task,'2026-06-11'),'В работе');
  assert.equal(taskTiming(task,'2026-06-12'),'Просрочено');
  assert.equal(overdueDays(task,'2026-06-14'),0);
  assert.equal(overdueDays(task,'2026-06-15'),1);
});

test('без календаря праздников точный срок и число дней не вычисляются', () => {
  const task={name:'Отчёт',dueDate:'2028-01-10',status:'В работе'};
  assert.equal(taskTiming(task,'2028-01-11'),'Расчёт срока недоступен');
  assert.equal(overdueDays(task,'2028-01-11'),null);
  assert.equal(taskTiming({name:'Отчёт',dueDate:'2026-01-01',status:'В работе'},'2026-01-02'),'Расчёт срока недоступен');
});
