const test=require('node:test');
const assert=require('node:assert/strict');
const {calendarDayKind}=require('../script.js');

test('федеральные праздники и переносы 2026–2027 годов определяются для пятидневки',()=>{
  assert.equal(calendarDayKind('2026-01-07'),'holiday');
  assert.equal(calendarDayKind('2026-01-09'),'weekend');
  assert.equal(calendarDayKind('2026-03-09'),'weekend');
  assert.equal(calendarDayKind('2026-05-11'),'weekend');
  assert.equal(calendarDayKind('2026-12-31'),'weekend');
  assert.equal(calendarDayKind('2027-02-20'),'working');
  for(const date of ['2027-02-22','2027-05-03','2027-05-10','2027-06-14','2027-11-05','2027-12-31']) assert.equal(calendarDayKind(date),'weekend');
  assert.equal(calendarDayKind('2027-02-23'),'holiday');
  assert.equal(calendarDayKind('2028-01-01'),'');
  assert.equal(calendarDayKind('2027-02-29'),'');
});

test('число рабочих дней в 2026 и 2027 годах соответствует календарю пятидневки',()=>{
  for(const year of [2026,2027]) {
    let working=0;
    for(let date=new Date(Date.UTC(year,0,1));date.getUTCFullYear()===year;date.setUTCDate(date.getUTCDate()+1)) {
      const kind=calendarDayKind(date.toISOString().slice(0,10));
      if(kind!=='holiday' && kind!=='weekend') working++;
    }
    assert.equal(working,247);
  }
});
