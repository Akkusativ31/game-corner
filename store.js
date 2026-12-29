// Where the ROM, the save and the snapshot live: in the browser (IndexedDB), nowhere else.
'use strict';
const store = (() => {
  const memory = new Map();                                              // if the browser keeps nothing, the game still runs
  let d = null, wanted;                                                  // the connection. A phone may cut it while the page is in the background, then it is opened again
  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open('game-corner-playtest', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onerror = () => no(r.error);
    r.onsuccess = () => { d = r.result; d.onclose = () => d = null; ok(d); };
  });
  const first = (async () => open())().then(() => true, () => false);    // blocked from the start: it stays with the memory, or a later write could go over a save that nobody has read
  const run = async (mode, job) => {                                     // { value } if it worked, null if not
    if (!await first) return null;
    for (let i = 0; i < 2; i++) try {
      if (!d) await (wanted ??= open().finally(() => wanted = undefined));
      return await new Promise((ok, no) => { const t = d.transaction('files', mode), q = job(t.objectStore('files')); t.oncomplete = () => ok({ value: q.result }); t.onerror = t.onabort = () => no(t.error); });
    } catch (e) { console.warn('store', e); try { d?.close(); } catch {} d = null; }
    return null;
  };
  return {
    async get(name) {                                                    // throws if there may be something that could not be read
      const r = await run('readonly', s => s.get(name)); if (!r && await first && !memory.has(name)) throw 'store'; return r?.value ?? memory.get(name) ?? null;
    },
    async put(name, bytes) { memory.set(name, bytes); return !!await run('readwrite', s => s.put(bytes, name)); },   // true: it is kept
    async putAll(files) { return !!await run('readwrite', s => { let q; for (const n in files) { memory.set(n, files[n]); q = s.put(files[n], n); } return q; }); },   // all of them or none
    async drop(name) { memory.delete(name); await run('readwrite', s => s.delete(name)); },
  };
})();
