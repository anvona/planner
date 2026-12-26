const test=require('node:test');
const assert=require('node:assert/strict');
const {encrypt,decrypt}=require('../security.js');

test('защищённая копия открывается только с правильным паролем и обнаруживает повреждение',async()=>{
 const password='синтетический пароль 2027';
 const value={tasks:[{name:'Учебная задача'}]};
 const copy=await encrypt(value,password);
 assert.equal(JSON.stringify(copy).includes('Учебная задача'),false);
 assert.deepEqual(await decrypt(copy,password),value);
 await assert.rejects(()=>decrypt(copy,'неверный учебный пароль'));
 const data=Uint8Array.from(atob(copy.data),c=>c.charCodeAt(0)); data[0]^=1;
 const changed={...copy,data:btoa(String.fromCharCode(...data))};
 await assert.rejects(()=>decrypt(changed,password));
 await assert.rejects(()=>encrypt(value,'короткий'));
});

test('перенос удаляет старые данные только после проверки сохранённой копии',async()=>{
 const {migrate}=require('../security.js'); const password='учебный безопасный пароль';
 const source=JSON.stringify({tasks:[{name:'Учебная'}]});
 const makeStorage=()=>({data:{old:source},getItem(k){return this.data[k]??null;},setItem(k,v){this.data[k]=v;},removeItem(k){delete this.data[k];}});
 const broken=makeStorage();broken.setItem=()=>{throw new Error('нет места');};
 await assert.rejects(()=>migrate(broken,'old','new',password)); assert.equal(broken.data.old,source);
 const storage=makeStorage();await migrate(storage,'old','new',password);
 assert.equal(storage.data.old,undefined);assert.equal(storage.data.new.includes('Учебная'),false);
 assert.deepEqual(await decrypt(JSON.parse(storage.data.new),password),JSON.parse(source));
});
