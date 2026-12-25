// The phone held upright. The game says which buttons are open (src/touch_panel.c in the hack). They are cut out of its picture, live,
// and lie big on the table below: same letters, same colors, same animations. A tap clicks at their place in the picture.
'use strict';
const touch = (() => {
  const RUN = 1, ACTIONS = 2, MOVES = 3, MENU = 5, LIST = 6, PICK = 7, DRAG = 8, SIZE = 48, HEAD = 12;
  const cv = $('deck'), c = cv.getContext('2d'), art = {};
  for (const n of ['key_menu', 'key_wheel', 'key_back', 'key_type', 'felt_logo']) { art[n] = new Image(); art[n].src = `img/${n}.png`; art[n].onload = () => { stale = true; }; }
  let stale = true, names = false, last = -1, kind = 0, columns = 1, items = [], plan = [], keys = [], edge = 160, wanted = 160, felt = null;
  let D = 1, S = 9, W0 = 0, H0 = 0, bottom = 0, upright = false;                            // in real pixels: one pixel of the buttons is S wide

  // ------------------------------------------------------------ size
  function fit() {
    upright = isTouch() && innerHeight > innerWidth; if (!upright) { kind = 0; last = -1; return; }
    D = window.devicePixelRatio || 1; W0 = Math.round(innerWidth * D); H0 = Math.round(innerHeight * D); S = Math.max(1, Math.floor(W0 / 126)); bottom = Math.round(($('notch').offsetWidth + 10) * D);
    if (cv.width !== W0 || cv.height !== H0) { cv.width = W0; cv.height = H0; } cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; c.imageSmoothingEnabled = false;
    const t = document.createElement('canvas'); t.width = t.height = 6 * S; const q = t.getContext('2d'); q.fillStyle = '#29735a'; q.fillRect(0, 0, 6 * S, 6 * S); q.fillStyle = '#318463'; q.fillRect(3 * S, S, S, S); q.fillRect(0, 4 * S, S, S); felt = c.createPattern(t, 'repeat');
    const y = H0 - bottom - 24 * S; let x = Math.floor((W0 - 126 * S) / 2); keys = [];
    for (const [name, w] of [['key_menu', 28], ['key_wheel', 32], ['key_back', 58]]) { keys.push({ name, x, y, w: w * S, h: 24 * S }); x += (w + 4) * S; }
    stale = true; last = -1;
  }
  const keysTop = () => H0 - bottom - 24 * S;
  // How many rows of the room fit above the picture, so that the buttons still have their place
  function above(u) {
    const d = window.devicePixelRatio || 1, s = Math.floor(innerWidth * d / 126) / d, free = innerHeight - ($('notch').offsetWidth + 10) - 24 * s;
    return Math.min(56, Math.floor((free - 160 * u - 150) / u), Math.floor((free - 124 * s) / u - 103));
  }

  // ------------------------------------------------------------ which button goes where
  // A piece: {i: button, x, y, w, h: on the table, sx, sy, sw, sh: in the picture of the game, cut: stretched around the middle, frame: paper around it}
  const piece = (i, s, up = 0, more = {}) => { const t = items[i]; return { i, sx: t.x, sy: t.y - up, sw: t.w, sh: t.h + up, w: t.w * s, h: (t.h + up) * s, s, ...more }; };
  const inner = (i, s) => { const t = items[i]; return { i, sx: t.x + 2, sy: t.y + 2, sw: t.w - 4, sh: t.h - 3, w: (t.w - 4) * s, h: (t.h - 3) * s, s, frame: true }; };   // without its own edge
  function rows(list, s, top, end) {                                                        // rows of pieces, the free room is shared between them
    const g = 4 * s, high = list.reduce((n, r) => n + Math.max(...r.map(p => p.h)), 0), room = end - top - high, gap = Math.min(Math.max(room / (list.length + 1), 0), g * 2.2);
    let y = Math.round(top + (end - top - high - gap * (list.length - 1)) / 2);
    for (const r of list) {
      const h = Math.max(...r.map(p => p.h)), side = r.gap ?? 2 * s; let x = Math.round((W0 - r.reduce((n, p) => n + p.w, 0) - side * (r.length - 1)) / 2);
      for (const p of r) { p.x = x; p.y = y + h - p.h; x += p.w + side; plan.push(p); } y += Math.round(h + gap);
    }
  }
  const PLACES = {
    [RUN](s) {
      const small = Math.max(1, Math.min(Math.floor(W0 * .97 / 167), s)), wide = i => piece(i, s, 1, { w: 40 * s, cut: 2 }), left = 62 * s, tall = 53 * s;
      return [[piece(3, small, 2)], [wide(7), wide(4), wide(6)], [{ stack: [piece(1, s), piece(0, s)], w: left, h: tall }, piece(2, s, 0, { w: 60 * s, h: tall, cut: 4 })]];
    },
    [ACTIONS](s) { return [[piece(3, s, 1), { stack: [piece(1, s, 1), piece(2, s, 1)], w: 40 * s, h: 31 * s }, piece(4, s, 1)], [piece(0, s, 1, { w: 133 * s, h: 44 * s, cut: 4 })]]; },
    [MOVES](s) {
      const cards = [], extra = []; items.forEach((t, i) => t.w > 80 ? cards.push(piece(i, s, 1)) : extra.push(inner(i, s))); extra.gap = 4 * s; return [extra, ...cards.map(p => [p])].filter(r => r.length);
    },
    [MENU](s) { return items.map((t, i) => [piece(i, s, 0, { frame: true, w: Math.min(Math.max(t.w, 84) * s, W0 - 16 * s), cut: 1 })]); },
  };
  PLACES[LIST] = PLACES[MENU];
  PLACES[PICK] = s => items.length < 2 ? [] : items.map((t, i) => { const w = i ? 63 : 50; return [{ i, sx: t.x + (i ? 0 : -2), sy: t.y - 6, sw: w, sh: 13, w: 104 * s, h: 21 * s, s, frame: true, cut: 1 }]; });   // the slot machine: its two headlines
  PLACES[DRAG] = s => {                                                                     // tabs of the shop, arrows and buttons of the boxes
    const list = [], g = 6, w = Math.floor((W0 / s - 14 - (columns - 1) * g) / columns);
    items.forEach((t, i) => { if (i % columns === 0) { list.push([]); list.at(-1).gap = g * s; } list.at(-1).push({ i, sx: t.x + 2, sy: t.y + 3, sw: t.w - 4, sh: t.h - 4, w: Math.max(w, t.w) * s, h: 20 * s, s, frame: true, flat: true }); }); return list;
  };
  const EDGE = { [RUN]: 103, [ACTIONS]: 128, [MOVES]: 113 };
  function arrange() {
    plan = []; wanted = EDGE[kind] ?? 160; stale = true;
    const make = PLACES[kind]; if (!make || !items.length) { wanted = 160; return; }
    if ((kind === MENU || kind === LIST) && items.every(t => t.h * unit >= 34)) return;      // big enough for a finger in the picture itself
    const top = Math.round((more.top + wanted) * unit * D) + 5 * S, end = keysTop() - 3 * S;
    for (let s = S; s >= 1; s--) {
      const list = make(s), high = list.reduce((n, r) => n + Math.max(...r.map(p => p.h + (p.frame ? 4 * s : 0))), 0) + (list.length - 1) * 2 * s, broad = Math.max(...list.map(r => r.reduce((n, p) => n + p.w, 0) + (r.length - 1) * 2 * s));
      if ((high > end - top || broad > W0 - 2) && s > 1) continue;
      if (kind !== RUN && kind !== ACTIONS && kind !== MOVES) for (const r of list) for (const p of r) p.h += 2 * s;
      rows(list, s, top, end); break;
    }
    for (const p of plan.filter(p => p.stack)) { plan.splice(plan.indexOf(p), 1); let y = p.y; const gap = p.h - p.stack.reduce((n, q) => n + q.h, 0); for (const q of p.stack) { q.x = p.x; q.y = y; y += q.h + gap / (p.stack.length - 1); plan.push(q); } }
  }

  // ------------------------------------------------------------ drawing
  function paint(p) {
    const src = scale === 1 ? view : small, X = p.sx + more.x, Y = p.sy + more.top, s = p.s, down = p.i === held ? s : 0, x = p.x, y = p.y + down;
    if (p.frame) {
      const o = 2 * s; c.fillStyle = '#4a2118'; c.fillRect(x - o, y - o, p.w + 2 * o, p.h + 2 * o); if (!down) { c.fillStyle = '#185242'; c.fillRect(x - o, y + p.h + o, p.w + 2 * o, s); }
      c.drawImage(src, X, Y, 1, 1, x - s, y - s, p.w + 2 * s, p.h + 2 * s);
    }
    const extraW = p.w - p.sw * s, extraH = p.h - p.sh * s;
    if (p.flat) c.drawImage(src, X, Y, 1, 1, x, y, p.w, p.h);                                   // the letters in the middle of one color
    if (!p.cut || (!extraW && !extraH)) return c.drawImage(src, X, Y, p.sw, p.sh, x + (extraW >> 1), y + (extraH >> 1), p.sw * s, p.sh * s);
    const lines = (n, all, k) => { const e = all - n * s, a = Math.floor(e / 2 / s) * s, b = e - a; return e <= 0 ? [[0, n, 0, n * s]] : [[0, k, 0, k * s], [k, 1, k * s, a], [k, n - 2 * k, k * s + a, (n - 2 * k) * s], [n - k - 1, 1, (n - k) * s + a, b], [n - k, k, (n - k) * s + e, k * s]]; };
    for (const [sy, sh, dy, dh] of lines(p.sh, p.h, p.cut)) for (const [sx, sw, dx, dw] of lines(p.sw, p.w, p.cut)) if (dw > 0 && dh > 0) c.drawImage(src, X + sx, Y + sy, sw, sh, x + dx, y + dy, dw, dh);
  }
  function draw() {
    if (!upright) return;
    if (edge !== wanted) { edge += (wanted - edge) * .45; if (Math.abs(edge - wanted) < .6) edge = wanted; stale = true; }
    if (!plan.length && !stale) return; stale = false;
    const top = Math.round((more.top + edge) * unit * D); cv.style.clipPath = `inset(${top / D}px 0 0)`; c.clearRect(0, 0, W0, H0); c.fillStyle = felt; c.fillRect(0, top, W0, H0 - top);
    let y = top; const own = kind === RUN || kind === ACTIONS;                              // under the bar of the game the table goes on, everywhere else it begins with a rail
    for (const [color, n] of own ? [['#185242', 1]] : [['#181018', 1], ['#7b4229', 3], ['#b57329', 1], ['#185242', 1]]) { c.fillStyle = color; c.fillRect(0, y, W0, n * S); y += n * S; }
    if (!plan.length && !names && art.felt_logo.complete) { const k = Math.max(1, Math.floor(W0 * .8 / 128)), h = 24 * k; if (keysTop() - y > h + 12 * S) c.drawImage(art.felt_logo, Math.round((W0 - 128 * k) / 2), Math.round(y + (keysTop() - y - h) / 2), 128 * k, h); }
    for (const p of plan) if (p.y > top) paint(p);
    typeKey = names ? { name: 'key_type', x: Math.round((W0 - 78 * S) / 2), y: Math.round(y + (keysTop() - y - 24 * S) / 2), w: 78 * S, h: 24 * S } : null;
    for (const k of typeKey ? [...keys, typeKey] : keys) { const down = k.name === pressed ? S : 0; if (art[k.name].complete) c.drawImage(art[k.name], 0, 0, k.w / S, 24 - (down ? 1 : 0), k.x, k.y + down, k.w, 24 * S - down); }
  }

  // ------------------------------------------------------------ after every frame
  function look() {
    const p = M._gc_panel(upright ? 1 : 0); if (!upright) return; 
    const h = M.HEAPU8;
    const now = p ? h[p + 8] | h[p + 9] << 8 | h[p + 10] << 16 : -1, typing = !!M._gc_typing();
    if (typing !== names) { names = typing; stale = true; if (!typing) $('letters').blur(); }
    if (p && now !== last) {
      last = now; kind = h[p + 9]; columns = h[p + 11] || 1; items = [];
      for (let i = 0; i < h[p + 10]; i++) { const q = p + HEAD + i * SIZE; items.push({ x: h[q], y: h[q + 1], w: h[q + 2], h: h[q + 3], style: h[q + 4], text: h[q + 6] !== 0xFF && h[q + 6] !== 0 }); }
      if (kind === MENU || kind === LIST) items = items.filter(t => t.text);
      if (held !== null && !items[held]) held = null; arrange();
    }
    draw();
  }

  // ------------------------------------------------------------ fingers
  let typeKey = null, held = null, pressed = null, from = 0, scrolled = false, dragging = false;
  const at = e => { const x = e.clientX * D, y = e.clientY * D, near = 2 * S; for (const k of typeKey ? [...keys, typeKey] : keys) if (x >= k.x - near && x < k.x + k.w + near && y >= k.y - near && (k !== typeKey || y < k.y + k.h + near)) return k.name; for (const p of plan) if (x >= p.x - near && x < p.x + p.w + near && y >= p.y - near && y < p.y + p.h + near) return p.i; return null; };
  const aim = i => { const t = items[i]; if (!t) return; mouse.x = t.x + (t.w >> 1); mouse.y = t.y + (t.h >> 1); mouse.inside = true; };   // the game lights it up while the finger is still down
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') device(false);
    e.preventDefault(); soundStart(); arrow.on = false; const w = at(e); from = e.clientY; scrolled = false; stale = true;
    if (typeof w === 'string') { cv.setPointerCapture?.(e.pointerId); pressed = w; if (w === 'key_back') back(); return; }
    if (w !== null) { cv.setPointerCapture?.(e.pointerId); held = w; dragging = true; aim(w); return; }
    held = null; dragging = false; thumbs.down(e);
  });
  cv.addEventListener('pointermove', e => {
    if (pressed === 'key_wheel') { const n = Math.trunc((e.clientY - from) / 14); if (n) { from += n * 14; scrolled = true; scroll(-n); } return; }
    if (pressed) return; if (!dragging) return thumbs.move(e);
    if (kind === LIST) { const n = Math.trunc((from - e.clientY) / 44); if (n) { from -= n * 44; scrolled = true; held = null; scroll(n); } if (scrolled) return; }
    const i = at(e); if (i !== held && typeof i !== 'string') { held = i; aim(i); }
  });
  const up = (e, ok) => {
    stale = true;
    if (pressed) { const k = pressed; pressed = null; if (ok && k === 'key_menu' && at(e) === k) options(true); if (ok && k === 'key_type') $('letters').focus(); if (ok && k === 'key_wheel' && !scrolled) scroll(e.clientY * D < keys[1].y + keys[1].h / 2 ? -1 : 1); return; }
    if (!dragging) return thumbs.up(e, ok);
    if (ok && held !== null && !scrolled && items[held]) { aim(held); click(); } held = null; dragging = false;
  };
  // The keyboard of the phone, for names. The field is never seen, the letters go straight to the game.
  const letters = $('letters');
  letters.addEventListener('beforeinput', e => { e.preventDefault(); if (e.inputType === 'deleteContentBackward') M._gc_type(8); else if (e.inputType === 'insertLineBreak') M._gc_type(13); else for (const x of e.data || '') if (x.charCodeAt(0) < 256) M._gc_type(x.charCodeAt(0)); });
  letters.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); M._gc_type(13); letters.blur(); } });
  cv.addEventListener('pointerup', e => up(e, true)); cv.addEventListener('pointercancel', e => up(e, false));
  const spot = i => { const p = typeof i === "string" ? keys.find(k => k.name === i) : plan.find(p => p.i === i); return p && [(p.x + p.w / 2) / D, (p.y + p.h / 2) / D]; };
  // A tap in the picture that just missed a small button
  function snap(x, y) {
    let best = null, far = 9 / unit; if (!upright || kind === DRAG) return null;
    for (const t of items) { const dx = Math.max(t.x - x, 0, x - t.x - t.w + 1), dy = Math.max(t.y - y, 0, y - t.y - t.h + 1), d = Math.hypot(dx, dy); if (d === 0) return null; if (d < far) { far = d; best = t; } }
    return best && [best.x + (best.w >> 1), best.y + (best.h >> 1)];
  }
  return { fit, look, above, spot, snap, isMenu: () => kind === MENU && plan.length > 0, drags: () => kind === DRAG };            // a page where things in the picture are dragged
})();
