// Game Corner in the browser: picture, sound, mouse, keys and fingers around the emulator in player.js (mGBA core, mgba.io, MPL 2.0).
'use strict';
// The address of the relay for the logs of playtesters (relay/README.md). Empty: the page asks nothing, shows nothing and sends nothing.
const RELAY = 'https://game-log.akkusativ31.workers.dev/';
const $ = id => document.getElementById(id), W = 240, H = 160, FPS = 16777216 / 280896;
const view = $('view'), ctx = view.getContext('2d', { alpha: false }), small = document.createElement('canvas'); small.width = W; small.height = H;
const sctx = small.getContext('2d', { alpha: false });
let M, playing = false, started = false, gone = false, romId = '';                          // gone: another tab has the game now
const say = (text, ms = 2600) => { $('said').textContent = text; $('said').hidden = false; clearTimeout(say.t); say.t = setTimeout(() => $('said').hidden = true, ms); };

// ---------------------------------------------------------------- PC or phone: whatever was used last
const isTouch = () => document.body.classList.contains('touch');
function device(touching) { if (touching === isTouch()) return; document.body.className = touching ? 'touch' : 'pc'; mouse.held = false; if (started) fit(); }
// Safari colors its two bars like the page behind them. While the game runs on a phone that is the wood around the table. Newer versions look at
// what is fixed to the edges, older ones at the page or at theme-color, so all of them get it. The start page leaves its carpet color behind otherwise.
const WOOD = '#4a2118';
function bars() { const color = isTouch() ? WOOD : ''; for (const el of [document.documentElement, document.body, $('all'), $('cover')]) el.style.backgroundColor = color; document.querySelector('meta[name=theme-color]').content = color || '#181018'; }

// ---------------------------------------------------------------- mouse of the game
const mouse = { x: 120, y: 60, inside: false, held: false, cx: 0, cy: 0, lefts: 0, rights: 0, ups: 0, downs: 0 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function click() { mouse.cx = mouse.x | 0; mouse.cy = mouse.y | 0; mouse.inside = true; mouse.lefts = mouse.lefts + 1 & 255; }
function beside() { mouse.cx = 120; mouse.cy = 0; mouse.lefts = mouse.lefts + 1 & 255; }    // next to the picture: only goes on with the text
function back() { if (isTouch() && touch.isMenu()) { mouse.x = 120; mouse.y = 0; }            // away from what the menu belongs to, or the next BACK opens it again (boxes)
  mouse.rights = mouse.rights + 1 & 255; }
function scroll(n) { for (; n > 0; n--) mouse.downs = mouse.downs + 1 & 255; for (; n < 0; n++) mouse.ups = mouse.ups + 1 & 255; }

// ---------------------------------------------------------------- picture
// The game makes 240x160. Where there is more room, more of the game's world is drawn around that: more.x pixels left and right, more.top above, more.below below.
let scale = 0, unit = 1;
const more = { x: 0, top: 0, below: 0 };
function fit() {
  if (document.activeElement === $('letters')) return;                                      // the keyboard of the phone covers the table for a moment, nothing moves
  bars();
  if (!isTouch()) return fitPC();
  const box = $('screen'); let w, u;
  if (innerHeight > innerWidth) {                                                           // upright: the picture on top, the table with the big buttons below (touch.js)
    w = innerWidth; u = w / W; more.x = more.below = 0; more.top = clamp(Math.max(Math.ceil($('notch').offsetHeight / u), touch.above(u)), 0, 80);
    box.style.height = (H + more.top) * u + 'px';
  } else {
    box.style.height = ''; w = box.clientWidth; const h = box.clientHeight, rows = w * 180 >= W * h ? 180 : H;
    u = Math.min(w / W, h / rows); more.top = more.below = rows === 180 ? 10 : 0; more.x = clamp(Math.floor((w / u - W) / 2), 0, 112);
  }
  unit = u; view.style.left = view.style.top = ''; view.style.width = (W + 2 * more.x) * u + 'px'; view.style.height = (H + more.top + more.below) * u + 'px';
  size(clamp(Math.ceil(u * (window.devicePixelRatio || 1)), 1, 6));                          // whole multiples, the last bit is left to the browser
  touch.fit();
}
// As big as it fits in whole multiples of real pixels, so every pixel of the game has the same size. The rest of the window shows more of the room.
function fitPC() {
  const d = window.devicePixelRatio || 1, w = Math.round(innerWidth * d), h = Math.round(innerHeight * d), k = Math.max(1, Math.floor(Math.min(w / W, h / H)));
  const left = Math.floor((w - W * k) / 2), top = Math.floor((h - H * k) / 2);
  more.x = left > 0 ? clamp(Math.ceil((w - W * k - left) / k), 0, 112) : 0; more.top = more.below = top > 0 ? clamp(Math.ceil((h - H * k - top) / k), 0, 48) : 0;
  unit = k / d; $('screen').style.height = ''; size(1);
  view.style.left = (left - more.x * k) / d + 'px'; view.style.top = (top - more.top * k) / d + 'px';
  view.style.width = (W + 2 * more.x) * unit + 'px'; view.style.height = (H + more.top + more.below) * unit + 'px';
  $('corner').classList.toggle('away', left / d < 60 && top / d < 56);                      // never on top of the game itself, there is still Esc
}
function size(k) {
  if (M) M._gc_wide(more.x, more.top, more.below);
  const w = W + 2 * more.x, h = H + more.top + more.below;
  if (k !== scale || small.width !== w || small.height !== h) { scale = k; small.width = w; small.height = h; view.width = w * k; view.height = h * k; ctx.imageSmoothingEnabled = false; }
}
function draw() {
  const p = M._gc_picture(), w = small.width, h = small.height, c = scale === 1 ? ctx : sctx; c.putImageData(new ImageData(new Uint8ClampedArray(M.HEAPU8.buffer, p, w * h * 4), w, h), 0, 0);
  if (more.top && isTouch()) touch.strip(c, w);
  if (scale > 1) ctx.drawImage(small, 0, 0, w * scale, h * scale);
  const hand = M._gc_hand(); $('screen').classList.toggle('hand', !!(hand || pad.used) && mouse.inside);   // the game draws its own hand in the boxes
  const show = arrow.on && !hand; $('arrow').toggleAttribute('hidden', !show);
  if (show) $('arrow').style.transform = `translate(${view.offsetLeft + (mouse.x + more.x) * unit}px,${view.offsetTop + (mouse.y + more.top) * unit}px)`;
}

// ---------------------------------------------------------------- sound: small pieces, one behind the other
const sound = { ctx: null, out: null, next: 0, volume: 0, quiet: false, behind: !document.hasFocus(), past: [], again: null, away: false, clock: 0, since: 0 };
// 'ambient': the music of another app on the phone goes on, whatever the volume is ('playback' stopped it). The price: an iPhone on silent has no game sound.
// Volume 0: the page has no sound at all.
function soundStart() {
  sound.used = true;
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}
  if (!sound.volume) { if (sound.ctx?.state === 'running') sound.ctx.suspend().catch(() => {}); return; }
  if (!sound.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { sound.ctx = new A({ latencyHint: 'interactive' }); } catch { return; }
    sound.out = sound.ctx.createGain(); sound.out.gain.value = soundGain(); sound.out.connect(sound.ctx.destination); sound.next = 0; sound.since = performance.now(); }
  if (sound.ctx.state !== 'running') sound.ctx.resume().catch(() => {});
}
// An iPhone takes the sound away when you leave the page (another app, another tab, a call) and often gives a dead one back: it says it runs, but nothing is heard,
// or it never starts again. So the first tap after that builds it new. Only a lifted finger, a click or a key may do that, a finger that just went down not.
function soundDead() {
  const a = sound.ctx, now = performance.now(); if (!a) return false;
  if (a.state === 'running' && a.currentTime !== sound.clock) { sound.clock = a.currentTime; sound.since = now; }
  return now - sound.since > 700;
}
function soundWake() {
  if (!started || !playing) return;
  if (sound.ctx && sound.volume && (sound.away && isTouch() || soundDead())) {
    const old = sound.ctx, out = sound.out; sound.ctx = sound.out = sound.again = null; sound.past = [];
    try { out.gain.setTargetAtTime(0, old.currentTime, .004); } catch {} setTimeout(() => old.close?.().catch(() => {}), 60);
  }
  sound.away = false; soundStart();
}
for (const t of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(t, soundWake, true);
function soundRate() {
  const a = sound.ctx; if (!a || a.state !== 'running') return 0;
  const ahead = sound.next - a.currentTime;                                                // keep about 60 ms in the pipe
  return a.sampleRate * (1 - clamp((ahead - .06) * .1, -.006, .006));
}
function soundPiece(n) {
  if (!n) return;
  const a = sound.ctx, now = a.currentTime;
  if (sound.next < now + .005) sound.next = now + .05;                                     // ran dry
  if (sound.next > now + .2) return;                                                       // too much delay: skip a bit
  const b = a.createBuffer(2, n, a.sampleRate), l = b.getChannelData(0), r = b.getChannelData(1), p = M._gc_sound() >> 1, s = M.HEAP16;
  for (let i = 0; i < n; i++) { l[i] = s[p + i * 2] / 32768; r[i] = s[p + i * 2 + 1] / 32768; }
  const q = a.createBufferSource(); q.buffer = b; q.connect(sound.out); q.start(sound.next); sound.next += n / a.sampleRate;
  if (sound.past.push(b) > 120) sound.past.shift();
}
// Volume is 0 to 1, squared, so that every step of the slider sounds the same size. quiet: the option "Mute in background", behind: another window has the focus.
const soundGain = () => sound.quiet && sound.behind ? 0 : sound.volume ** 2;
function soundLevel() { if (sound.ctx) sound.out.gain.setTargetAtTime(soundGain(), sound.ctx.currentTime, .007); }   // there within 20 ms, no click
function soundVolume(v) { const was = sound.volume; sound.volume = v; if (sound.used && !v !== !was) soundStart(); soundLevel(); }
// The game stands still behind the options. Its last two seconds play again while the slider moves, so you hear how loud it will be.
function soundAgain() {
  const a = sound.ctx; if (!a || !sound.past.length) return;
  if (!sound.again) {
    const n = sound.past.reduce((s, p) => s + p.length, 0), b = a.createBuffer(2, n, a.sampleRate), soft = Math.min(n >> 1, a.sampleRate * .02 | 0);
    for (const c of [0, 1]) { const d = b.getChannelData(c); let o = 0; for (const p of sound.past) { d.set(p.getChannelData(c), o); o += p.length; } for (let i = 0; i < soft; i++) { d[i] *= i / soft; d[n - 1 - i] *= i / soft; } }
    const q = a.createBufferSource(), g = a.createGain(); q.buffer = b; q.loop = true; q.connect(g); g.connect(sound.out); q.start(); sound.again = { q, g };
  }
  clearTimeout(soundAgain.t); soundAgain.t = setTimeout(soundHush, 900);
}
function soundHush() { const s = sound.again; if (!s || !sound.ctx) return; const t = sound.ctx.currentTime; s.g.gain.setTargetAtTime(0, t, .007); s.q.stop(t + .05); sound.again = null; }

// ---------------------------------------------------------------- the clock
let last = 0, debt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!playing) { last = 0; return; }
  if (!last) last = now;
  debt = Math.min(debt + (now - last) * FPS / 1000, 4); last = now;
  if (Math.abs(debt - 1) < .12) debt = 1;                                                  // 60 Hz against 59.73: don't stutter over a rounding error
  let any = false; const held = keys.held | pad.read();
  while (debt >= 1) {
    debt--; any = true;
    soundPiece(M._gc_frame(mouse.x | 0, mouse.y | 0, (mouse.held ? 1 : 0) | (mouse.inside ? 0 : 2), mouse.cx, mouse.cy, mouse.lefts, mouse.rights, mouse.ups, mouse.downs, held, soundRate()));
  }
  if (any) { draw(); touch.look(); } soundDead();
}

// ---------------------------------------------------------------- the mouse of the PC
const spot = e => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) / unit - more.x, (e.clientY - r.top) / unit - more.top]; };
const isMouse = e => e.pointerType === 'mouse' || e.pointerType === 'pen';
function aimAt(e) { const [x, y] = spot(e); mouse.inside = x >= 0 && y >= 0 && x < W && y < H; mouse.x = clamp(x, 0, W - 1); mouse.y = clamp(y, 0, H - 1); return mouse.inside; }
{ const s = $('screen');
  s.addEventListener('pointermove', e => { if (!isMouse(e)) return; device(false); pad.used = false; aimAt(e); });
  s.addEventListener('pointerdown', e => {
    if (!isMouse(e)) return; e.preventDefault(); device(false); soundStart(); pad.used = false; const inside = aimAt(e);
    if (e.button === 2) return back();
    if (e.button !== 0) return;
    s.setPointerCapture?.(e.pointerId); if (inside) { mouse.held = true; click(); } else if (M && M._gc_beside()) beside();
  });
  for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, e => { if (isMouse(e) && e.button <= 0) mouse.held = false; });
  s.addEventListener('pointerleave', e => { if (isMouse(e) && !mouse.held) mouse.inside = false; });
  let turned = 0;
  s.addEventListener('wheel', e => {                                                        // a mouse wheel comes in big steps, a touchpad in many small ones
    e.preventDefault(); const d = e.deltaMode === 1 ? e.deltaY * 34 : e.deltaMode === 2 ? e.deltaY * 100 : e.deltaY;
    if (Math.abs(d) >= 50) { turned = 0; return scroll(Math.sign(d) * Math.max(1, Math.round(Math.abs(d) / 120))); }
    turned += d; const n = Math.trunc(turned / 36); if (n) { turned -= n * 36; scroll(n); }
  }, { passive: false }); }

// ---------------------------------------------------------------- keys, letters for names, controller
const keys = { held: 0, bits: { x: 0, y: 1, z: 1, backspace: 2, enter: 3, arrowright: 4, arrowleft: 5, arrowup: 6, arrowdown: 7, s: 8, a: 9 } };
addEventListener('keydown', e => {
  if (!started || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) options($('sheet').hidden); return; }
  if (!playing) return;
  if (M._gc_typing()) {
    const c = e.key === 'Backspace' ? 8 : e.key === 'Enter' ? 13 : e.key.length === 1 ? e.key.charCodeAt(0) : 0;
    if (c && c < 256) { e.preventDefault(); M._gc_type(c); } keys.held = 0; return;
  }
  const b = keys.bits[e.key.toLowerCase()]; if (b === undefined) return; e.preventDefault(); keys.held |= 1 << b;
});
addEventListener('keyup', e => { const b = keys.bits[e.key.toLowerCase()]; if (b !== undefined) keys.held &= ~(1 << b); });
addEventListener('blur', () => { keys.held = 0; mouse.held = false; });
const pad = { used: false, map: [[0, 0], [1, 1], [2, 2], [8, 2], [3, 3], [9, 3], [12, 6], [13, 7], [14, 5], [15, 4], [5, 8], [4, 9]], read() {
  if (!navigator.getGamepads) return 0; let k = 0;
  for (const g of navigator.getGamepads()) { if (!g || !g.connected) continue;
    for (const [from, to] of pad.map) if (g.buttons[from]?.pressed) k |= 1 << to;
    const [x = 0, y = 0] = g.axes; if (x > .5) k |= 16; if (x < -.5) k |= 32; if (y < -.5) k |= 64; if (y > .5) k |= 128; }
  if (k) pad.used = true; return k; } };

// ---------------------------------------------------------------- fingers
// On the picture: the finger is the mouse, lifting it clicks, so you can still slide to the right row. In the boxes the finger drags.
const arrow = { on: false };
const inPicture = (x, y) => x >= -6 && y >= -6 && x < W + 6 && y < H + 6;
function twoFingers(el, one) {                                                             // shared: two fingers scroll, a tap with two goes back
  const down = new Map(); let two = null;
  const mid = () => [...down.values()].reduce((s, v) => s + v, 0) / down.size;
  const end = e => {
    if (!down.delete(e.pointerId)) return;
    if (two) { if (!down.size) { if (!two.moved && e.type === 'pointerup' && e.timeStamp - two.t < 350) back(); two = null; } return; }
    one.up(e, e.type === 'pointerup');
  };
  el.addEventListener('pointerdown', e => {
    if (isMouse(e)) return; device(true);
    e.preventDefault(); soundStart(); el.setPointerCapture?.(e.pointerId); down.set(e.pointerId, e.clientY);
    if (down.size === 1) one.down(e); else if (!two) { one.cancel(); two = { y: mid(), t: e.timeStamp, moved: false }; }
  });
  el.addEventListener('pointermove', e => {
    if (!down.has(e.pointerId)) return; down.set(e.pointerId, e.clientY);
    if (!two) return one.move(e);
    if (down.size < 2) return;
    const d = mid() - two.y, n = Math.trunc(d / 18); if (n) { two.y += n * 18; two.moved = true; scroll(-n); }
  });
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
let drag = false;
twoFingers($('screen'), {
  down(e) { const [x, y] = spot(e); arrow.on = false; if (!inPicture(x, y)) return; mouse.x = clamp(x, 0, W - 1); mouse.y = clamp(y, 0, H - 1); mouse.inside = true; if (M && (M._gc_hand() || touch.drags())) { drag = true; mouse.held = true; click(); } },
  move(e) { const [x, y] = spot(e); mouse.x = clamp(x, 0, W - 1); mouse.y = clamp(y, 0, H - 1); },
  up(e, ok) { const [x, y] = spot(e); if (drag) { drag = false; mouse.held = false; } else if (ok && inPicture(x, y)) { const s = touch.snap(x, y); if (s) [mouse.x, mouse.y] = s; click(); } else if (ok && M && M._gc_beside()) { mouse.x = 120; mouse.y = 0; click(); } },
  cancel() { drag = false; mouse.held = false; },
});
// The empty table under the picture works like the pad of a laptop. One thumb is enough.
let thumb = null;
const thumbs = {
  down(e) { thumb = { x: e.clientX, y: e.clientY, far: 0, hold: setTimeout(() => { if (thumb && thumb.far < 7) { mouse.held = true; thumb.held = true; click(); } }, 380) }; mouse.inside = true; },
  move(e) {
    if (!thumb) return; const dx = e.clientX - thumb.x, dy = e.clientY - thumb.y, v = Math.hypot(dx, dy); thumb.x = e.clientX; thumb.y = e.clientY; thumb.far += v;
    if (thumb.far < 7 && !thumb.held) return; arrow.on = true;
    const f = .55 + Math.min(v, 24) * .05; mouse.x = clamp(mouse.x + dx * f, 0, W - 1); mouse.y = clamp(mouse.y + dy * f, 0, H - 1);
  },
  up(e, ok) { if (!thumb) return; clearTimeout(thumb.hold); if (thumb.held) mouse.held = false; else if (ok && thumb.far < 7) click(); thumb = null; },
};
const key = (el, job) => { el.addEventListener('pointerdown', e => { e.preventDefault(); soundStart(); el.classList.add('on'); el.setPointerCapture?.(e.pointerId); job(); }); for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => el.classList.remove('on')); };
key($('back'), back);
{ let y = null, moved = false; const w = $('wheel');
  w.addEventListener('pointerdown', e => { e.preventDefault(); soundStart(); y = e.clientY; moved = false; w.setPointerCapture?.(e.pointerId); });
  w.addEventListener('pointermove', e => { if (y === null) return; const n = Math.trunc((e.clientY - y) / 14); if (n) { y += n * 14; moved = true; scroll(-n); } });
  w.addEventListener('pointerup', e => { if (y !== null && !moved) { const r = w.getBoundingClientRect(); scroll(e.clientY < r.top + r.height / 2 ? -1 : 1); } y = null; });
  w.addEventListener('pointercancel', () => y = null); }
$('all').addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (!e.target.closest('#cover,#sheet')) e.preventDefault(); }, { passive: false });

// ---------------------------------------------------------------- save and snapshot
const bytes = p => M.HEAPU8.slice(p, p + M._gc_size());
const toHeap = u8 => { const p = M._gc_alloc(u8.length); M.HEAPU8.set(u8, p); return p; };
let savedSum = 0, seenSum = 0;
// A snapshot of the running game, so a closed tab goes on where it was. It always goes into the browser together with the save, and knows which save it belongs to:
// an older one would throw you back to before you saved.
const mark = sum => romId.slice(0, 8).padEnd(8) + (sum >>> 0).toString(16).padStart(8, '0');
async function snapshot() {
  if (!started) return; const sum = savedSum = seenSum = M._gc_saveSum(), files = { 'GameCorner.sav': bytes(M._gc_save()) }, p = M._gc_state();
  if (p) { const s = bytes(p), out = new Uint8Array(s.length + 16); out.set(new TextEncoder().encode(mark(sum))); out.set(s, 16); files.snapshot = out; }
  keeps(await store.putAll(files));
}
// The browser may have no room, or keep nothing at all: then the player has to know, but not every ten seconds
function keeps(ok) { if (ok) keeps.told = false; else if (!keeps.told && !gone) { keeps.told = true; say('This browser is not keeping your save. Use "Download save" in the options before you close the page.', 15000); } }
// Two tabs with the game would write over each other's save. The one that was started last has it, the other one stops.
function alone() {
  return new Promise(ok => { if (!navigator.locks) return ok();
    navigator.locks.request('game-corner', { steal: true }, () => { ok(); return new Promise(() => {}); }).catch(e => { ok(); if (e?.name === 'AbortError') handOver(); }); });
}
function handOver() {
  gone = true; playing = started = false; soundHush(); writing(false); $('sheet').hidden = true; $('cover').hidden = false;
  status('The game is open in another tab. Your save is there.'); $('open').disabled = false; $('open').textContent = 'Play here instead'; $('open').onclick = () => location.reload();
}
function keepSave() { const s = M._gc_saveSum(); if (s !== savedSum && s === seenSum) snapshot(); seenSum = s; }   // the game has saved: 0.2 seconds later it is in the browser

// ---------------------------------------------------------------- from the ROM to the game
let rom = null;
const status = (text, wrong) => { $('coverText').textContent = text; $('coverText').classList.toggle('wrong', !!wrong); };
const ready = () => { $('open').disabled = false; $('open').textContent = rom ? 'Continue' : 'Choose your Emerald ROM'; if (rom) status('Your ROM and your save are still here, in this browser.'); };
async function start() {
  soundStart(); $('open').disabled = true; $('open').textContent = 'One moment'; let game;
  const wait = setInterval(() => { const p = patch.progress(); if (p && p < 1) $('open').textContent = `Loading ${Math.floor(p * 100)} %`; }, 200);
  try { game = await patch.game(rom); }
  catch (e) { console.error(e); status(e === 'result' || e === 'rom' || e === 'patch' ? 'The patch did not fit. Reload the page and try again.' : 'The game could not be loaded. Check your connection and try again.', true); $('open').disabled = false; $('open').textContent = 'Try again'; return; }
  finally { clearInterval(wait); }
  const size = M._gc_unpack(toHeap(game), game.length); romId = document.body.dataset.build; touch.font(game);
  await alone(); if (gone) return; let save, snap;                                           // from here on no other tab writes
  try { save = await store.get('GameCorner.sav'); snap = await store.get('snapshot'); } catch { return status('Your save could not be read. Reload the page and try again.', true); }
  if (gone) return;
  if (!size || !M._gc_start(size, save ? toHeap(save) : 0, save ? save.length : 0)) return status('The game could not be started. Reload the page and try again.', true);
  savedSum = seenSum = M._gc_saveSum();
  // never across two versions of the game, never older than the save
  if (snap && new TextDecoder().decode(snap.subarray(0, 16)) === mark(savedSum)) { const p = toHeap(snap.subarray(16)); M._gc_restore(p, snap.length - 16); M._gc_free(p); }
  started = playing = true; $('cover').hidden = true; document.title = 'Game Corner'; fit(); if (RELAY && send.on === undefined) question();
  if (!isTouch()) say('Esc: volume, full screen, save file', 4000);
  setInterval(() => { if (playing) keepSave(); }, 100); setInterval(() => { if (playing) snapshot(); }, 10000);
  navigator.storage?.persist?.().catch(() => {});
}
async function openRom(file) {
  status('Checking the ROM.'); $('open').disabled = true;
  try { rom = await patch.check(new Uint8Array(await file.arrayBuffer())); } catch (e) { rom = null; ready(); return status(typeof e === 'string' ? e : 'That file could not be read.', true); }
  status(''); await store.put('rom', rom); start();
}
async function openSave(file) {
  const b = new Uint8Array(await file.arrayBuffer());
  const isSave = b.length >= 0x20000 && b.length <= 0x20100 && [...Array(32).keys()].some(i => [0x25, 0x20, 1, 8].every((x, k) => b[i * 0x1000 + 0xFF8 + k] === x));   // the mark of a written part
  if (!isSave) return say('That is not a save of this game.');
  if (!confirm('Replace the save in this browser with that file?')) return;
  if (RELAY) try { delete localStorage.gcOver; } catch {}                                    // other runs
  const was = playing; playing = false; started = false; await store.drop('snapshot');
  if (await store.put('GameCorner.sav', b)) return location.reload();
  started = true; playing = was; say('This browser is not keeping saves, so it cannot load one.', 6000);
}
let wanted = 'rom';
const pick = what => { wanted = what; $('file').value = ''; $('file').accept = isTouch() ? '' : what === 'rom' ? '.gba,.zip' : '.sav,.srm'; $('file').click(); };
$('file').addEventListener('change', () => { const f = $('file').files[0]; if (f) wanted === 'rom' ? openRom(f) : openSave(f); });
$('open').onclick = () => rom ? start() : pick('rom');
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (!f || gone) return; if (!started) openRom(f); else if (/\.(sav|srm)$/i.test(f.name)) openSave(f); });

// ---------------------------------------------------------------- options
function options(open) { $('sheet').hidden = !open; $('sendBox').hidden = true; if (open) writing(false); playing = !open; keys.held = 0; mouse.held = false; if (open) snapshot(); else { soundHush(); soundStart(); } }
$('menu').onclick = $('corner').onclick = () => options(true); $('close').onclick = () => options(false);
$('sheet').onclick = e => { if (e.target === $('sheet') && $('sendBox').hidden) options(false); };
const showVolume = () => { const el = $('volume'), v = +el.value; soundVolume(v / 100); el.style.setProperty('--v', v / 100); el.nextElementSibling.textContent = v || 'Off'; el.setAttribute('aria-valuetext', v ? v + ' %' : 'Off'); };
$('volume').oninput = () => { showVolume(); soundAgain(); try { localStorage.gcVolume = $('volume').value; } catch {} };
try { const v = localStorage.gcVolume ?? (localStorage.gcSound === '0' ? 0 : NaN); if (v >= 0) $('volume').value = v; } catch {}   // gcSound: the on/off button of Playtest 1
showVolume();
// A hidden tab stops the game anyway. This is for the page that is still in sight, next to or under another window.
$('quiet').onchange = () => { sound.quiet = $('quiet').checked; soundLevel(); try { localStorage.gcQuiet = sound.quiet ? '1' : '0'; } catch {} };
try { sound.quiet = $('quiet').checked = localStorage.gcQuiet === '1'; } catch {}
for (const t of ['blur', 'focus']) addEventListener(t, () => { sound.behind = t === 'blur'; soundLevel(); });
if (!document.fullscreenEnabled) $('full').hidden = true;
$('full').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); options(false); };
document.addEventListener('fullscreenchange', () => $('full').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen');
$('saveIn').onclick = () => pick('save');
$('restart').onclick = async () => {   // to the start page of the game, that is where NEW GAME is. Without the snapshot it begins from the last save
  if (!confirm('Go back to the start screen? You continue from your last save, or pick NEW GAME there.')) return;
  started = playing = false; await store.drop('snapshot'); location.reload();
};
// Text from the game, in its own letters: the last runs for a chat (src/run_text.c in the hack) and the log of a playtester (src/play_log.c). Notes go the other way.
const ASK = { RUNS: 0, LOG: 1, NEXT: 2, NOTE: 255 };
const SIGNS = { 0: ' ', 0x1B: 'é', 0x06: 'É', 0x15: 'ß', 0x2D: '&', 0x2E: '+', 0x35: '=', 0x5B: '%', 0x5C: '(', 0x5D: ')', 0xAB: '!', 0xAC: '?', 0xAD: '.', 0xAE: '-', 0xB4: "'", 0xB3: "'", 0xB1: '"', 0xB2: '"', 0xB5: '♂', 0xB6: '♀', 0xB8: ',', 0xB9: '×', 0xBA: '/', 0xF0: ':', 0xF1: 'Ä', 0xF2: 'Ö', 0xF3: 'Ü', 0xF4: 'ä', 0xF5: 'ö', 0xF6: 'ü', 0xFE: '\n' };
const letters = c => c >= 0xA1 && c <= 0xAA ? String.fromCharCode(c - 0xA1 + 48) : c >= 0xBB && c <= 0xD4 ? String.fromCharCode(c - 0xBB + 65) : c >= 0xD5 && c <= 0xEE ? String.fromCharCode(c - 0xD5 + 97) : SIGNS[c] || '';
const toLetter = w => /[0-9]/.test(w) ? w.charCodeAt(0) - 48 + 0xA1 : /[A-Z]/.test(w) ? w.charCodeAt(0) - 65 + 0xBB : /[a-z]/.test(w) ? w.charCodeAt(0) - 97 + 0xD5 : +(Object.keys(SIGNS).find(k => SIGNS[k] === w) ?? 0xAC);
function read(p) { let text = ''; for (; M.HEAPU8[p] !== 0xFF && text.length < 4000; p++) text += letters(M.HEAPU8[p]); return text; }
function ask(what) {                                                                       // null: no answer
  if (RELAY) between(what);
  M._gc_ask(what); let p = 0;
  for (let i = 0; i < 90 && !p; i++) { M._gc_frame(mouse.x | 0, mouse.y | 0, 2, mouse.cx, mouse.cy, mouse.lefts, mouse.rights, mouse.ups, mouse.downs, 0, 0); p = M._gc_answer(); }
  return p ? read(p) : null;
}
$('copyRun').onclick = async () => {
  const text = ask(ASK.RUNS)?.trim(); if (!text) return say('There is no run to copy yet.');
  try { await navigator.clipboard.writeText(text); }
  catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) return say('This browser does not let the page copy text.'); }
  options(false); say('Copied. Paste it into the chat.');
};
// The log: everything the game wrote down, with what the page knows on top. Here it only becomes a file, nothing is sent.
const troubles = []; addEventListener('error', e => troubles.length < 20 && troubles.push(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`)); addEventListener('unhandledrejection', e => troubles.length < 20 && troubles.push(String(e.reason)));
const two = n => String(n).padStart(2, '0'), day = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
function logText(now) {
  let text = ask(ASK.RUNS), page = ask(ASK.LOG); if (text === null || page === null) return '';
  text += '\n'; for (let i = 0; page && i < 60; i++) { text += page; page = ask(ASK.NEXT); }
  return logHead('Saved', now, [`Played in: web page, ${isTouch() ? 'phone buttons' : 'mouse'}, ${innerWidth}x${innerHeight}`], troubles.map(t => 'Page error: ' + t)) + text;
}
const logHead = (how, now, before = [], after = []) => ['GAME CORNER, PLAYTEST LOG', `Version: ${document.body.dataset.version} (${romId || document.body.dataset.build})`, `${how}: ${day(now)} ${two(now.getHours())}:${two(now.getMinutes())}`,
  ...before, `Browser: ${navigator.userAgent}`, ...after, '', ''].join('\n');
$('saveLog').onclick = async () => {
  const now = new Date(), text = logText(now); if (!text) return say('There is no log yet.');
  const file = new File(['\uFEFF' + text], `GameCorner log ${document.body.dataset.version.split(',')[0]} ${day(now)}.txt`, { type: 'text/plain' });
  if (isTouch() && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); options(false); } catch (e) { if (e.name !== 'AbortError') download(file); } return; }
  download(file); options(false); say('Saved. Send me the file.');
};
function download(file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const writing = on => { $('noteBox').hidden = !on; $('sheetMain').hidden = on; if (on) { $('note').value = ''; $('note').focus(); } };
$('addNote').onclick = () => writing(true); $('noteBack').onclick = () => writing(false);
$('noteAdd').onclick = () => {
  const text = $('note').value.replace(/\s+/g, ' ').trim().slice(0, 180); if (!text) return $('note').focus();
  const p = M._gc_text(); if (!p) return say('Start the game first.');
  [...text].forEach((w, i) => M.HEAPU8[p + i] = toLetter(w)); M.HEAPU8[p + [...text].length] = 0xFF;
  if (ask(ASK.NOTE) === null) return say('That did not work. Try again in the menu of the run.');
  options(false); say('It is in your log.');
};
// ---------------------------------------------------------------- the log sends itself: only with a RELAY, and only after a yes
// Asked once, right after the game started for the first time, before anything was played. The question has a link to an example of such a log.
// Twice a second the page takes what is new in the log (ASK.NEXT goes on where it stopped), in the frames that run anyway: the game
// never stands still for it. A run is over when the log says "is over". A won one gets that line only when the next run begins, so there it is the list of the runs that
// counts ("beat them all"), as soon as the game has saved. What goes out has no window size and no page errors: only what the question says.
const kept = (name, value) => { try { if (value === undefined) return localStorage[name]; localStorage[name] = value; } catch {} };
// on: '1', '0' or not asked yet, over: the last run that ended, sent: the last fight that went out. log and runs: texts of the game, null: ask for it again. whole: the log
// was read to its end, more: there may be more right now. what, wait: the open question and how long. sum: the save that was seen last, since: the one before a fight ended
const send = { on: kept('gcSend'), over: kept('gcOver'), sent: kept('gcSent') || '', text: '', log: null, runs: null, whole: false, more: false, news: false, what: null, wait: 0, sum: 0, since: 0, first: true, asked: 0 };
function take() {                                                                          // the answer, if it is there
  const p = send.what === null ? 0 : M._gc_answer(); if (!p) return;
  const text = read(p), what = send.what; send.what = null;
  if (what === ASK.RUNS) { send.runs = text; send.news = true; return; }
  if (what === ASK.LOG) { send.log = ''; send.whole = false; }
  if (send.whole && /^== /m.test(text)) { send.log = null; return; }                       // the game was started again and reads from the beginning
  send.log += text; send.more = !!text; if (!text) send.whole = true; if (!text && send.log.length > 2e5) send.log = null;   // a very long evening: only what the game still knows
  if (/^(WON|LOST|Left) after|^==== Run \d+ is over/m.test(text)) { send.runs = null; if (send.whole) send.since = savedSum; }
}
function between(what) { take(); if (send.what !== null || what === ASK.LOG) send.log = null; send.what = null; }   // Save playtest log, Copy my run or a note asks now
function watch() {
  if (!playing || document.hidden || send.on === '0') return;
  take(); if (send.what !== null && ++send.wait < 6) return;
  if (savedSum !== send.sum) { send.sum = savedSum; send.runs = null; }
  const idle = send.log && send.whole && !send.more;
  if (idle && send.runs) { send.text = send.runs + '\n' + send.log; if (send.news) { send.news = false; look(); if (!playing) return; } }
  send.what ??= send.log === null ? ASK.LOG : idle && !send.runs ? ASK.RUNS : ASK.NEXT; send.wait = 0; M._gc_ask(send.what);
}
const lastFight = () => { const f = send.text.match(/^-- .*$[^]*?^(WON|LOST|Left) after .*$/gm)?.pop().split('\n'); return f ? f[0] + ' ' + f.pop() : ''; };
function look() {                                                                          // is a run over that wasn't before?
  const run = /^Run .*/m.exec(send.runs)?.[0] || '', won = run.includes('beat them all'); if (won && savedSum === send.since) return;
  const over = won ? run.split(',')[0] + ' won' : (send.log.match(/^==== Run \d+ is over.*/gm)?.pop() || '').slice(5), old = send.over;
  if (over || old === undefined) kept('gcOver', send.over = over);
  if (old === undefined) { kept('gcSent', send.sent = lastFight()); send.first = false; return; }   // just switched on, or another save: what is there already is not news
  if (over && over !== old && over.split(' is ')[0] + ' won' !== old) {
    send.text = send.text.replace(/^Run .*, next: (.*?),[^]*?(?=^Run .*, ended at \1,)/m, '');   // the new run still has the old team for a moment
    snapshot(); post();
  } else if (send.first && send.on && lastFight() && lastFight() !== send.sent) post();    // too big or no connection the last time
  send.first = false;
}
function post(leaving) {
  const fight = lastFight(), old = send.sent, body = new Blob([logHead('Sent by itself', new Date()) + send.text], { type: 'text/plain' }), fits = body.size < 60000;
  if (leaving && !fits) return;                                                            // a page that closes may only send 64 KB. The next start does it
  kept('gcSent', send.sent = fight);
  fetch(RELAY, { method: 'POST', body, keepalive: fits, credentials: 'omit' }).then(r => r.ok || Promise.reject()).catch(() => { if (send.sent === fight) kept('gcSent', send.sent = old); });
}
function decide(on) {
  kept('gcSend', send.on = on ? '1' : '0'); $('sendLog').textContent = `Send my logs: ${on ? 'On' : 'Off'}`;
  $('logWords').textContent = 'Playtesting? Write a note whenever something is off' + (on ? '. Your log is sent to me by itself: after every run, and when you leave after a new fight. It has your runs, every fight, your notes and your browser version.'
    : ', then save the log and send me the file. It has your runs, every fight and your notes. Nothing is sent by itself.');
}
function question() { decide(false); options(true); $('sheetMain').hidden = true; $('sendBox').hidden = false; send.asked = performance.now(); }   // closed without an answer is a no
const answer = yes => { if (performance.now() - send.asked < 600) return; if (yes) { send.over = undefined; decide(true); } options(false); };   // not with a click that was meant for the game
if (RELAY) {
  $('sendLog').hidden = false; if (send.on) decide(send.on === '1');
  $('sendLog').onclick = () => { decide(send.on !== '1'); send.over = undefined; send.first = false; };   // what ended while it was off stays here
  $('sendYes').onclick = () => answer(true); $('sendNo').onclick = () => answer(false); setInterval(watch, 500);
  const leave = () => { if (send.on === '1' && lastFight() && lastFight() !== send.sent) post(true); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); }); addEventListener('pagehide', leave);
}
$('photo').onclick = () => {                                                               // what the game shows, four times as big, sharp pixels
  const c = document.createElement('canvas'); c.width = small.width * 4; c.height = small.height * 4; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(scale === 1 ? view : small, 0, 0, c.width, c.height);
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'GameCorner.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }); options(false);
};
$('saveOut').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes(M._gc_save())], { type: 'application/octet-stream' })); a.download = 'GameCorner.sav'; a.click();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) { snapshot(); sound.away = true; sound.ctx?.suspend(); } else { last = 0; debt = 0; sound.next = 0; sound.since = performance.now(); if (sound.ctx) soundStart(); } });
addEventListener('pagehide', snapshot); addEventListener('resize', () => { if (started) fit(); });

// ---------------------------------------------------------------- go
if (matchMedia('(pointer:coarse)').matches) document.body.className = 'touch';
window.Module = { print() {}, printErr() {}, onRuntimeInitialized: async () => {
  M = window.Module; requestAnimationFrame(frame); rom = await store.get('rom').catch(() => null); ready(); patch.load().catch(() => {});
} };
if (typeof DecompressionStream === 'undefined' || typeof WebAssembly === 'undefined') { $('open').textContent = 'Not in this browser'; status('This browser is too old for the game. A current Chrome, Edge, Firefox or Safari works.', true); }
else { const s = document.createElement('script'); s.src = 'player.js?eb36c96c'; s.onerror = () => status('The player could not be loaded. Reload the page.', true); document.body.append(s); }
