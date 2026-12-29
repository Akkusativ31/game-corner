// The phone held upright. The game says which buttons are open (src/touch_panel.c in the hack), they lie big on the table below the picture.
// Painted buttons (run menu, fight) are cut out of the picture, live. Everything that is only a word gets a card of our own, with the letters
// of the game. Those are read out of the patched ROM, the page itself brings none. A tap clicks at the place of the button in the picture.
'use strict';
const touch = (() => {
  const RUN = 1, ACTIONS = 2, MOVES = 3, MENU = 5, LIST = 6, PICK = 7, DRAG = 8, SIZE = 48, HEAD = 12, OFF = 1, MAIN = 2, SMALL = 3;
  const cv = $('deck'), c = cv.getContext('2d'), art = {};
  for (const n of ['key_menu', 'key_wheel', 'key_back', 'key_type', 'felt_logo']) { art[n] = new Image(); art[n].src = `img/${n}.png`; art[n].onload = () => { stale = true; }; }
  let panel = 0, stale = true, live = false, names = false, last = -1, kind = 0, columns = 1, items = [], plan = [], keys = [], edge = 160, wanted = 160, felt = null;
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
    return Math.min(56, Math.floor((free - 160 * u - 96 * s) / u), Math.floor((free - 124 * s) / u - 103));
  }

  // ------------------------------------------------------------ the letters of the game
  // data-fonts: where the widths and the pictures of each font are in the ROM (pack.py). 64 bytes a letter, 4 tiles, 2 bits a pixel: 1 ink, 2 shadow
  let fonts = []; const words = new Map();
  function letter(f, n, x, y) { const o = n * 64 + (y >> 3) * 32 + (x >> 3) * 16 + (y & 7) * 2; return (f.pics[o] | f.pics[o + 1] << 8) >> 14 - (x & 7) * 2 & 3; }
  function font(rom) {
    const at = (document.body.dataset.fonts || '').split(',').map(Number); fonts = []; words.clear(); stale = true; last = -1;
    for (let i = 0; i + 1 < at.length; i += 2) { const f = { wide: rom.slice(at[i], at[i] + 256), pics: rom.slice(at[i + 1], at[i + 1] + 0x4000), top: 16, low: 0 }; for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (letter(f, 0xBF, x, y) === 1) { f.top = Math.min(f.top, y); f.low = y; } if (f.top < f.low) fonts.push(f); }   // 0xBF: E, as high as all capitals
  }
  const long = (f, text) => text.reduce((n, a) => n + f.wide[a], -1);
  function word(f, text, ink, shade) {                                                      // {pic, from, w}: where the ink begins and how wide it is, so that the shadow doesn't push the word out of the middle
    const key = fonts.indexOf(f) + ink + shade + text; if (words.has(key)) return words.get(key); if (words.size > 99) words.clear();
    const pic = document.createElement('canvas'); pic.width = long(f, text) + 9; pic.height = 16; const q = pic.getContext('2d'); let at = 0, from = 999, to = 0;
    for (const a of text) { for (let y = 0; y < 16; y++) for (let x = 0; x < f.wide[a]; x++) { const v = letter(f, a, x, y); if (v !== 1 && (v !== 2 || !shade)) continue; q.fillStyle = v === 1 ? ink : shade; q.fillRect(at + x, y, 1, 1); if (v === 1) { from = Math.min(from, at + x); to = Math.max(to, at + x); } } at += f.wide[a]; }
    const o = { pic, from, w: to - from + 1 }; words.set(key, o); return o;
  }

  // ------------------------------------------------------------ which button goes where
  // A piece: {i: button, x, y, w, h: on the table, sx, sy, sw, sh: in the picture of the game, cut: stretched around the middle}
  // A card: {i, x, y, w, h, look: color, text, sub: on the right, sign: arrow, print: coins or a word out of the picture}
  const piece = (i, s, up = 0, more = {}) => { const t = items[i]; return { i, sx: t.x, sy: t.y - up, sw: t.w, sh: t.h + up, w: t.w * s, h: (t.h + up) * s, s, ...more }; };
  const card = (i, more = {}) => ({ i, look: items[i].style === OFF ? 'off' : 'paper', text: items[i].text, sub: items[i].sub, ...more });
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
      const cards = [], extra = []; items.forEach((t, i) => t.w > 80 ? cards.push(piece(i, s, 1)) : extra.push(card(i, { s, f: fonts[0], w: 40 * s, h: 17 * s, look: t.style === SMALL && t.extra ? 'lit' : 'paper' }))); extra.gap = 4 * s; if (!fonts.length) extra.length = 0; return [extra, ...cards.map(p => [p])].filter(r => r.length);
    },
  };
  // Rows of cards. In a menu only what is too small for a finger in the picture itself
  const CARDS = {
    [MENU]() { return items.flatMap((t, i) => t.text.length && t.h * unit < 34 ? [[card(i)]] : []); },
    [PICK]() {
      const signs = items.findIndex(t => t.style === SMALL); if (signs < 0) return items.map((t, i) => [card(i, items.length > 1 && t.h > 60 && t.style !== OFF ? { print: { x: t.x - 2, y: t.y - 6, w: t.w + 4, h: 14 } } : { sub: [] })]);   // the slot machine: the coins in front of its two headlines. The black one has none
      const arrow = up => { const i = items.findIndex(t => t.style === SMALL && (t.name === 'UP') === up); return i < 0 ? { i: null, look: 'off', text: [], sub: [], sign: up ? 'up' : 'down' } : card(i, { text: [], sign: up ? 'up' : 'down' }); };   // the gamble table: always both, so nothing jumps
      return [items.slice(0, signs).map((t, i) => card(i)), [arrow(true), arrow(false)]];
    },
    [DRAG]() {                                                                              // tabs of the shop, arrows and buttons of the boxes
      const list = [], tabs = items.some(t => t.style === MAIN);
      items.forEach((t, i) => { if (i % columns === 0) list.push([]); list.at(-1).push(card(i, t.text.length ? { look: tabs && t.style !== MAIN ? 'wood' : 'paper' } : t.w <= 16 ? { sign: t.x < 120 ? 'left' : 'right' } : { print: { x: t.x + 3, y: t.y + 2, w: t.w - 7, h: t.h - 3 } })); }); return list;
    },
  };
  CARDS[LIST] = CARDS[MENU];
  // All of them on the grid of the three keys below: 126 pixels from edge to edge, one, two or three in a row, all equally high
  function lay(list, top, end) {
    for (let s = S; s >= 1; s--) {
      const room = Math.floor((end - top) / s), low = Math.max(15, Math.ceil(44 * D / s)), fits = (n, h) => n * h + (n - 1) * 2 <= room; let r = list;
      if (!fits(r.length, low) && r.every(q => q.length === 1)) { const n = Math.ceil(r.length / 2); r = r.slice(0, n).map((q, i) => r[n + i] ? [q[0], r[n + i][0]] : q); r.pairs = true; }
      if (!fits(r.length, low) && s > 1) continue;
      const n = r.length, single = r.every(q => q.length === 1) && !r.pairs, h = clamp(Math.floor((room - (n - 1) * 3) / n), Math.min(low, Math.floor((room - (n - 1) * 2) / n)), 23), gap = n > 1 ? Math.min(Math.floor((room - n * h) / (n - 1)), 5) : 0;
      const all = r.flat(), wide = q => single ? 104 : r.pairs || q.length === 2 ? 61 : q.length === 3 ? 40 : 126, x0 = Math.floor((W0 - 126 * s) / 2), y0 = end - Math.ceil((room + n * h + (n - 1) * gap) / 2) * s;
      const fit = f => r.every(q => q.every(p => long(f, p.text) + (p.sub.length ? long(f, p.sub) + 8 : 0) <= wide(q) - 8)), f = fonts.find(fit) || fonts.at(-1);   // the same letters on all of them
      r.forEach((q, k) => { const w = wide(q), side = q.length === 2 ? 4 : 3; q.forEach((p, i) => plan.push(Object.assign(p, { s, f, x: x0 + ((single ? 11 : 0) + i * (w + side)) * s, y: y0 + k * (h + gap) * s, w: w * s, h: h * s }))); });
      return;
    }
  }
  const EDGE = { [RUN]: 103, [ACTIONS]: 128, [MOVES]: 113 };
  function arrange() {
    plan = []; wanted = EDGE[kind] ?? 160; stale = true;
    const make = PLACES[kind], cards = items.length && fonts.length ? CARDS[kind]?.() : null; if (!cards && (!make || !items.length)) { wanted = 160; live = false; return; }
    const top = Math.round((more.top + wanted) * unit * D) + (cards ? 8 : 5) * S, end = keysTop() - 3 * S;
    if (cards) { if (cards.length) lay(cards, top, end); live = plan.some(p => p.print); return; }
    for (let s = S; s >= 1; s--) {
      const list = make(s), high = list.reduce((n, r) => n + Math.max(...r.map(p => p.h)), 0) + (list.length - 1) * 3 * s, broad = Math.max(...list.map(r => r.reduce((n, p) => n + p.w, 0) + (r.length - 1) * 2 * s));
      if ((high > end - top || broad > W0 - 2) && s > 1) continue;
      rows(list, s, top, end); break;
    }
    live = true;
    for (const p of plan.filter(p => p.stack)) { plan.splice(plan.indexOf(p), 1); let y = p.y; const gap = p.h - p.stack.reduce((n, q) => n + q.h, 0); for (const q of p.stack) { q.x = p.x; q.y = y; y += q.h + gap / (p.stack.length - 1); plan.push(q); } }
  }

  // ------------------------------------------------------------ drawing
  // edge, paper, its darker rim, ink, shadow of the ink: the colors of the keys below, of the tabs in the shop, of what is marked and of what is switched off in the run menu
  const LOOK = { paper: ['#4a2118', '#fff7de', '#decead', '#392931', '#decead'], wood: ['#4a2118', '#7b4229', '#5a2921', '#fff7de', '#5a2921'], lit: ['#4a2118', '#ffde73', '#e7ad4a', '#392931', '#e7ad4a'], off: ['#185242', '#318463', '#318463', '#185242', ''] };
  function lie(p) {
    const s = p.s, down = p.i !== null && p.i === held, [edge, paper, rim, ink, shade] = LOOK[down && p.look !== 'off' ? 'lit' : p.look], w = p.w / s, h = p.h / s, y = p.y + (down ? s : 0), box = (color, a, b, n, m) => { c.fillStyle = color; c.fillRect(p.x + a * s, y + b * s, n * s, m * s); };
    if (!down && p.look !== 'off') box('#185242', 1, h - 1, w - 2, 1);
    box(edge, 1, 0, w - 2, h - 1); box(edge, 0, 1, w, h - 3); box(rim, 1, 1, w - 2, h - 3); box(paper, 1, 1, w - 3, h - 4);
    const mid = n => 1 + Math.floor((h - 4 - n) / 2);
    if (p.sign) {
      const flat = p.sign === 'up' || p.sign === 'down', far = p.sign === 'down' || p.sign === 'right', a = Math.floor((w - (flat ? 10 : 5)) / 2), b = mid(flat ? 5 : 10);   // like on the key between MENU and BACK
      for (let i = 0; i < 5; i++) { const k = far ? 4 - i : i; flat ? box(ink, a + 4 - k, b + i, 2 + 2 * k, 1) : box(ink, a + i, b + 4 - k, 1, 2 + 2 * k); } return;
    }
    if (p.print && !p.icon && !find(p)) return;
    const f = p.f, name = p.text.length ? word(f, p.text, ink, shade) : null, sub = p.sub.length ? word(f, p.sub, ink, shade) : null, icon = p.icon?.width ? p.icon : null, put = (o, a, b) => c.drawImage(o.pic, p.x + (a - o.from) * s, y + (b - f.top) * s, o.pic.width * s, 16 * s);
    let a = sub ? 5 : Math.floor((w - (name ? name.w : 0) - (icon ? icon.width + (name ? 5 : 0) : 0)) / 2);
    if (icon) { c.drawImage(icon, p.x + a * s, y + mid(icon.height) * s, icon.width * s, icon.height * s); a += icon.width + 5; }
    if (name) put(name, a, mid(f.low - f.top + 1)); if (sub) put(sub, w - 5 - sub.w, mid(f.low - f.top + 1));
  }
  // The coins of the slot machine and words the game doesn't tell us: everything in that place of the picture that isn't paper. Taken once, when it stands still
  function find(p) {
    const t = p.print, W1 = small.width, at = (M._gc_picture() >> 2) + (t.y + more.top) * W1 + t.x + more.x, dot = (x, y) => M.HEAPU32[at + y * W1 + x], paper = dot(0, 0); let l = t.w, r = -1, u = t.h, d = -1, sum = 0;
    for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (dot(x, y) !== paper) { l = Math.min(l, x); r = Math.max(r, x); u = Math.min(u, y); d = Math.max(d, y); sum = Math.imul(sum, 31) + dot(x, y) | 0; }
    t.same = sum === t.sum ? (t.same || 0) + 1 : 0; t.sum = sum; t.age = (t.age || 0) + 1; const good = r >= 0 && l > 0 && r < t.w - 1; if ((t.same < 5 || !good) && t.age < 60) return false;   // still black, or on the way
    const pic = document.createElement('canvas'); pic.width = 0; p.icon = pic; live = plan.some(o => o.print && !o.icon); if (!good) return true;   // nothing there, or the edge of something else: only the word
    if (p.text.length) { r -= long(fonts[0], p.text) + 1; while (r > l && ![...Array(t.h).keys()].some(y => dot(r, y) !== paper)) r--; if (r <= l) return true; u = t.h; d = -1; for (let y = 0; y < t.h; y++) for (let x = l; x <= r; x++) if (dot(x, y) !== paper) { u = Math.min(u, y); d = y; } }   // our own letters stand behind the coins
    pic.width = r - l + 1; pic.height = d - u + 1; const q = pic.getContext('2d');
    for (let y = u; y <= d; y++) for (let x = l; x <= r; x++) { const v = dot(x, y); if (v !== paper) { q.fillStyle = `rgb(${v & 255},${v >> 8 & 255},${v >> 16 & 255})`; q.fillRect(x - l, y - u, 1, 1); } }
    return true;
  }
  function paint(p) {
    if (p.look) return lie(p);
    const src = scale === 1 ? view : small, X = p.sx + more.x, Y = p.sy + more.top, s = p.s, down = p.i === held ? s : 0, x = p.x, y = p.y + down;
    const extraW = p.w - p.sw * s, extraH = p.h - p.sh * s;
    if (!p.cut || (!extraW && !extraH)) return c.drawImage(src, X, Y, p.sw, p.sh, x + (extraW >> 1), y + (extraH >> 1), p.sw * s, p.sh * s);
    const lines = (n, all, k) => { const e = all - n * s, a = Math.floor(e / 2 / s) * s, b = e - a; return e <= 0 ? [[0, n, 0, n * s]] : [[0, k, 0, k * s], [k, 1, k * s, a], [k, n - 2 * k, k * s + a, (n - 2 * k) * s], [n - k - 1, 1, (n - k) * s + a, b], [n - k, k, (n - k) * s + e, k * s]]; };
    for (const [sy, sh, dy, dh] of lines(p.sh, p.h, p.cut)) for (const [sx, sw, dx, dw] of lines(p.sw, p.w, p.cut)) if (dw > 0 && dh > 0) c.drawImage(src, X + sx, Y + sy, sw, sh, x + dx, y + dy, dw, dh);
  }
  function draw() {
    if (!upright) return;
    if (edge !== wanted) { edge += (wanted - edge) * .45; if (Math.abs(edge - wanted) < .6) edge = wanted; stale = true; }
    if (!live && !stale) return; stale = false;
    const top = Math.round((more.top + edge) * unit * D); cv.style.clipPath = `inset(${top / D}px 0 0)`; c.clearRect(0, 0, W0, H0); c.fillStyle = felt; c.fillRect(0, top, W0, H0 - top);
    let y = top; const own = kind === RUN || kind === ACTIONS;                              // under the bar of the game the table goes on, everywhere else it begins with a rail
    for (const [color, n] of own ? [['#185242', 1]] : [['#181018', 1], ['#7b4229', 3], ['#b57329', 1], ['#185242', 1]]) { c.fillStyle = color; c.fillRect(0, y, W0, n * S); y += n * S; }
    if (!plan.length && !names && art.felt_logo.complete) { const k = Math.max(1, Math.floor(W0 * .8 / 128)), h = 24 * k; if (keysTop() - y > h + 12 * S) c.drawImage(art.felt_logo, Math.round((W0 - 128 * k) / 2), Math.round(y + (keysTop() - y - h) / 2), 128 * k, h); }
    for (const p of plan) if (p.y > top) paint(p);
    typeKey = names ? { name: 'key_type', x: Math.round((W0 - 78 * S) / 2), y: Math.round(y + (keysTop() - y - 24 * S) / 2), w: 78 * S, h: 24 * S } : null;
    for (const k of typeKey ? [...keys, typeKey] : keys) { const down = k.name === pressed ? S : 0; if (art[k.name].complete) c.drawImage(art[k.name], 0, 0, k.w / S, 24 - (down ? 1 : 0), k.x, k.y + down, k.w, 24 * S - down); }
  }

  // The rows above the picture show more of the room. In a menu or a fight there is no room, only what was left of it, so there the wood of the table begins.
  // struct WideView (src/wide_view.c in the hack) says which one it is: 1 room, 2 title, 0 anything else. Before the first menu 0 is the black intro.
  let wide = 0, wait = 0, calm = 0, begun = false;
  const isWide = a => { const h = M.HEAPU8, k = 'GCWIDE01'; for (let i = 0; i < 8; i++) if (h[a + i] !== k.charCodeAt(i)) return false; return true; };
  function strip(q, w) {
    if (!upright) return;
    if (panel && !(wide && isWide(wide)) && wait-- <= 0) { wait = 30; wide = 0; for (let d = 0; d < 0x40000 && !wide; d += 4) wide = isWide(panel + d) ? panel + d : isWide(panel - d) ? panel - d : 0; }
    const mode = wide ? M.HEAPU8[wide + 8] : 0; if (mode === 2) begun = false; else if (mode === 1 || kind) begun = true;
    const from = M._gc_picture() >> 2, dots = M.HEAPU32; let empty = true; for (let i = 0; i < more.top * w && empty; i += 7) empty = !(dots[from + i] & 0xFFFFFF);   // or the room ends right above the picture
    calm = clamp(calm + (begun && (mode === 0 || empty) ? 1 : -1) / 8, 0, 1); if (!calm) return;       // blends over, like the room does
    q.globalAlpha = calm; q.fillStyle = WOOD; q.fillRect(0, 0, w, more.top); q.globalAlpha = 1;
  }

  // ------------------------------------------------------------ after every frame
  const line = (h, a) => { const t = []; for (let k = 0; k < 20 && h[a + k] !== 0xFF; k++) t.push(h[a + k]); while (t.at(-1) === 0) t.pop(); while (t[0] === 0) t.shift(); return t; };   // one line in the letters of the game
  function look() {
    const p = panel = M._gc_panel(upright ? 1 : 0); if (!upright) return;
    const h = M.HEAPU8;
    const now = p ? h[p + 8] | h[p + 9] << 8 | h[p + 10] << 16 : -1, typing = !!M._gc_typing();
    if (typing !== names) { names = typing; stale = true; if (!typing) $('letters').blur(); }
    if (p && now !== last) {
      last = now; kind = h[p + 9]; columns = h[p + 11] || 1; items = [];
      for (let i = 0; i < h[p + 10]; i++) { const q = p + HEAD + i * SIZE; items.push({ x: h[q], y: h[q + 1], w: h[q + 2], h: h[q + 3], style: h[q + 4], extra: h[q + 5], text: line(h, q + 6), sub: line(h, q + 27) }); items[i].name = items[i].text.map(letters).join(''); }
      if (held !== null && !items[held]) held = null; arrange();
    }
    draw();
  }

  // ------------------------------------------------------------ fingers
  let typeKey = null, held = null, pressed = null, from = 0, scrolled = false, dragging = false;
  const at = e => { const x = e.clientX * D, y = e.clientY * D, near = 2 * S; for (const k of typeKey ? [...keys, typeKey] : keys) if (x >= k.x - near && x < k.x + k.w + near && y >= k.y - near && (k !== typeKey || y < k.y + k.h + near)) return k.name; for (const p of plan) if (p.i !== null && x >= p.x - near && x < p.x + p.w + near && y >= p.y - near && y < p.y + p.h + near) return p.i; return null; };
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
  const field = $('letters');
  field.addEventListener('beforeinput', e => { e.preventDefault(); if (e.inputType === 'deleteContentBackward') M._gc_type(8); else if (e.inputType === 'insertLineBreak') M._gc_type(13); else for (const x of e.data || '') if (x.charCodeAt(0) < 256) M._gc_type(x.charCodeAt(0)); });
  field.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); M._gc_type(13); field.blur(); } });
  field.addEventListener('blur', () => setTimeout(() => { if (started) window.fit(); }, 300));   // the phone may have been turned meanwhile
  cv.addEventListener('pointerup', e => up(e, true)); cv.addEventListener('pointercancel', e => up(e, false));
  const spot = i => { const p = typeof i === "string" ? keys.find(k => k.name === i) : plan.find(p => p.i === i); return p && [(p.x + p.w / 2) / D, (p.y + p.h / 2) / D]; };
  // A tap in the picture that just missed a small button
  function snap(x, y) {
    let best = null, far = 14 / unit; if (!upright || kind === DRAG) return null;
    for (const t of items) { const dx = Math.max(t.x - x, 0, x - t.x - t.w + 1), dy = Math.max(t.y - y, 0, y - t.y - t.h + 1), d = Math.hypot(dx, dy); if (d === 0) return null; if (d < far) { far = d; best = t; } }
    return best && [best.x + (best.w >> 1), best.y + (best.h >> 1)];
  }
  return { fit, font, look, strip, above, spot, snap, isMenu: () => kind === MENU && plan.length > 0, drags: () => kind === DRAG };            // a page where things in the picture are dragged
})();
