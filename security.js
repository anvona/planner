'use strict';
const PlannerSecurity = (() => {
  const iterations = 600000;
  const toBase64 = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
  const fromBase64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  async function keyFor(password, salt) {
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations,hash:'SHA-256'}, material, {name:'AES-GCM',length:256}, false, ['encrypt','decrypt']);
  }
  async function encrypt(value, password) {
    if (typeof password !== 'string' || password.length < 12) throw new Error('Пароль должен содержать не менее 12 символов.');
    const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
    const key=await keyFor(password,salt);
    const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(value)));
    return {format:'planner-encrypted-v1',salt:toBase64(salt),iv:toBase64(iv),data:toBase64(new Uint8Array(data))};
  }
  async function decrypt(envelope,password) {
    if (!envelope || envelope.format!=='planner-encrypted-v1' || typeof envelope.salt!=='string' || typeof envelope.iv!=='string' || typeof envelope.data!=='string') throw new Error('Неизвестный формат защищённых данных.');
    const salt=fromBase64(envelope.salt), iv=fromBase64(envelope.iv), data=fromBase64(envelope.data);
    if(salt.length!==16 || iv.length!==12 || data.length<16) throw new Error('Повреждённый файл защищённых данных.');
    const key=await keyFor(password,salt);
    const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,data);
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plaintext));
  }
  async function migrate(storage, oldKey, newKey, password) {
    const original=storage.getItem(oldKey);
    if(original===null) return null;
    const initial=JSON.parse(original), sealed=await encrypt(initial,password);
    const verified=await decrypt(sealed,password);
    if(JSON.stringify(verified)!==JSON.stringify(initial)) throw new Error('Проверка переноса не прошла.');
    storage.setItem(newKey,JSON.stringify(sealed));
    const saved=storage.getItem(newKey);
    if(saved===null || JSON.stringify(await decrypt(JSON.parse(saved),password))!==JSON.stringify(initial)) throw new Error('Проверка сохранения не прошла; старые данные сохранены.');
    storage.removeItem(oldKey);
    return initial;
  }
  return {encrypt,decrypt,migrate};
})();
if (typeof module !== 'undefined') module.exports=PlannerSecurity;
