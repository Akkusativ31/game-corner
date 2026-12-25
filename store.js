// Where the ROM, the save and the snapshot live: in the browser (IndexedDB), nowhere else.
'use strict';
const store = (() => {
  const memory = new Map();                                              // if the browser keeps nothing, the game still runs
  const db = new Promise((ok, no) => {
    const r = indexedDB.open('game-corner-playtest', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }).catch(() => null);
  const run = async (mode, job) => {
    const d = await db; if (!d) return undefined;
    return new Promise(ok => { const t = d.transaction('files', mode), q = job(t.objectStore('files')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => ok(undefined); });
  };
  return {
    async get(name) { return (await run('readonly', s => s.get(name))) ?? memory.get(name) ?? null; },
    async put(name, bytes) { memory.set(name, bytes); await run('readwrite', s => s.put(bytes, name)); },
    async putAll(files) { await run('readwrite', s => { let q; for (const n in files) { memory.set(n, files[n]); q = s.put(files[n], n); } return q; }); },   // all of them or none
    async drop(name) { memory.delete(name); await run('readwrite', s => s.delete(name)); },
  };
})();
