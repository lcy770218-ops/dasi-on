'use strict';
/* 회원·경력·제안 데이터. 메모리에 두고, 바뀌면 잠시 모았다가 저장 장소(storage)에 한 번에 쓴다.
   시연·소규모(수천 명 이하)용 구조다. */
const EMPTY = () => ({ members: {}, sessions: {}, codes: {}, talents: {}, offers: {}, locks: {}, demoJobs: {}, settings: {} });

function createStore(storage, log = console.log) {
  const db = EMPTY();
  let timer = null, writing = Promise.resolve(), dirty = false;
  async function init() {
    const saved = await storage.read('db');
    if (saved) Object.assign(db, EMPTY(), saved);
  }
  function flush() {
    timer = null;
    if (!dirty) return writing;
    dirty = false;
    const snapshot = JSON.parse(JSON.stringify(db));
    writing = writing.then(() => storage.write('db', snapshot)).catch(e => { dirty = true; log('저장 실패(다음 변경 때 다시 시도): ' + e.message); });
    return writing;
  }
  function save() { dirty = true; if (!timer) timer = setTimeout(flush, 300); }
  return { db, init, save, flush: () => { clearTimeout(timer); return flush(); } };
}

module.exports = { createStore };
