// The game is only a patch. Here it meets the ROM of the player: check the ROM, apply the patch (BPS format), check the result.
'use strict';
const patch = (() => {
  const table = new Uint32Array(256).map((_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? i >>> 1 ^ 0xEDB88320 : i >>> 1; return i; });
  const crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = c >>> 8 ^ table[(c ^ b[i]) & 255]; return ~c >>> 0; };
  const u32 = (b, i) => (b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24) >>> 0, u16 = (b, i) => b[i] | b[i + 1] << 8;
  const inflate = async (b, how) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream(how))).arrayBuffer());

  function apply(p, from) {
    let at = 4; const end = p.length - 12;
    const number = () => { let n = 0, f = 1; for (;;) { const x = p[at++]; n += (x & 127) * f; if (x & 128) return n; f *= 128; n += f; } };
    const step = () => { const n = number(), v = Math.floor(n / 2); return n & 1 ? -v : v; };
    if (String.fromCharCode(...p.subarray(0, 4)) !== 'BPS1') throw 'patch';
    const size = number(), to = new Uint8Array(number()), extra = number(); at += extra; if (size !== from.length) throw 'rom';
    let out = 0, a = 0, b = 0;
    while (at < end) {
      const n = number(), kind = n & 3, long = (n >>> 2) + 1;
      if (kind === 0) to.set(from.subarray(out, out + long), out);
      else if (kind === 1) { to.set(p.subarray(at, at + long), out); at += long; }
      else if (kind === 2) { a += step(); to.set(from.subarray(a, a + long), out); a += long; }
      else { b += step(); for (let i = 0; i < long; i++) to[out + i] = to[b + i]; b += long; }  // may overlap: byte by byte
      out += long;
    }
    if (out !== to.length || crc(to) !== u32(p, end + 4)) throw 'result';
    return to;
  }

  // The first .gba in a .zip
  async function unzip(z) {
    let e = z.length - 22; while (e >= 0 && u32(z, e) !== 0x06054B50) e--;
    if (e < 0) return null;
    for (let i = u16(z, e + 10), q = u32(z, e + 16); i > 0; i--) {
      const name = String.fromCharCode(...z.subarray(q + 46, q + 46 + u16(z, q + 28)));
      if (/\.gba$/i.test(name)) { const h = u32(z, q + 42), from = h + 30 + u16(z, h + 26) + u16(z, h + 28), b = z.subarray(from, from + u32(z, q + 20)); return u16(z, q + 10) ? inflate(b, 'deflate-raw') : b; }
      q += 46 + u16(z, q + 28) + u16(z, q + 30) + u16(z, q + 32);
    }
    return null;
  }

  const SIZE = 0x1000000, EMERALD = 0x1F1C08FB;
  // Gives back the clean ROM, or throws a sentence for the player.
  async function check(b) {
    if (b[0] === 0x50 && b[1] === 0x4B) { b = await unzip(b).catch(() => null); if (!b) throw 'There is no .gba file in that .zip.'; }
    if (b[0] === 0x37 && b[1] === 0x7A || b[0] === 0x52 && b[1] === 0x61) throw 'Please unpack that archive first and pick the .gba file inside.';
    if (b[0] === 0x4D && b[1] === 0x5A) throw 'That is a program. This page needs the .gba file of Pokémon Emerald.';
    if (b.length < 0x200 || b[0xB2] !== 0x96) throw 'That is not a GBA ROM. Pick the .gba file of Pokémon Emerald.';
    const code = String.fromCharCode(...b.subarray(0xAC, 0xB0));
    if (code !== 'BPEE') throw code.startsWith('BPE') ? 'That is Emerald in another language. The game needs the English version.' : `That is another game (${String.fromCharCode(...b.subarray(0xA0, 0xAC)).replace(/\0+/g, '').trim()}). The game needs Pokémon Emerald.`;
    if (b.length !== SIZE) { const full = new Uint8Array(SIZE).fill(255); full.set(b.subarray(0, SIZE)); b = full; }   // cut or stretched copies
    if (crc(b) !== EMERALD) throw 'That Emerald ROM has been changed, by another hack or a bad copy. The game needs a clean one.';
    return b;
  }

  // The patch itself. From a website: GameCorner.bps. Opened by a double click there are only scripts: game.js is the same patch as text.
  let data, done = 0;
  const local = location.protocol === 'file:', build = document.body.dataset.build;
  async function download() {
    const r = await fetch('GameCorner.bps?' + build); if (!r.ok) throw r.status;
    const all = +r.headers.get('content-length') || 17e6, parts = []; let n = 0;
    for (const q = r.body.getReader(); ;) { const { done: end, value } = await q.read(); if (end) break; parts.push(value); n += value.length; done = Math.min(n / all, 1); }
    const b = new Uint8Array(n); let at = 0; for (const x of parts) { b.set(x, at); at += x.length; } return b;
  }
  const script = () => new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'game.js'; s.onload = ok; s.onerror = no; document.body.append(s); })
    .then(() => { const t = atob(window.GAME), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); window.GAME = ''; return inflate(b, 'gzip'); });
  const load = () => data ??= (local ? script() : download()).catch(e => { data = null; done = 0; throw e; });
  return { check, load, progress: () => done, async game(rom) { return apply(await load(), rom); } };
})();
