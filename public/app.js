import { browserZone, validZone, dayBounds } from './time.js';
import { LANGS, textFor } from './i18n.js';
import { CAST, REST, drawCharacter } from './characters.js';

const $ = s => document.querySelector(s);
const fmt = n => n.toLocaleString('en-US');
const calm = matchMedia('(prefers-reduced-motion:reduce)');

/* ---------- 设置 ---------- */
const KEY = 'daily-coins';
const prefs = { who: 'cat', tz: null, lang: null }; // tz、lang 为 null 表示跟随浏览器
try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY))); } catch {}
if (!CAST.some(c => c.id === prefs.who)) prefs.who = 'cat';
if (prefs.tz && !validZone(prefs.tz)) prefs.tz = null;
if (!LANGS.includes(prefs.lang)) prefs.lang = null;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {} };

let tz, day, clockFmt, hourFmt;
function applyZone() {
  tz = prefs.tz || browserZone();
  day = dayBounds(tz, Date.now());
  clockFmt = new Intl.DateTimeFormat('zh-CN', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  lastSec = null;
}

/* ---------- 场景 ---------- */
const PILES = 1440; // 金币堆里画 1440 枚，每枚代表一分钟
const SKY = {
  dawn:  { sky: '#f9d2c0', disc: '#fff0d6', ground: '#8dbb94', floor: '#7dab86', ink: '#46293a' },
  day:   { sky: '#a5d8e6', disc: '#d9f1f3', ground: '#6db58d', floor: '#5fa67f', ink: '#1b3340' },
  dusk:  { sky: '#7d5688', disc: '#c98196', ground: '#4b4470', floor: '#423b64', ink: '#fff1e0' },
  night: { sky: '#1a2647', disc: '#dfe5ee', ground: '#26406a', floor: '#20375d', ink: '#eef2fb' },
};
const skyAt = h => SKY[h < 5 || h >= 19.5 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk'];

const cv = $('#scene'), ctx = cv.getContext('2d');
let W, H, dpr, G, pal, hour = 12;

// 固定种子的伪随机，保证每次看到的金币堆都一样
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = rng(86400);
const STARS = Array.from({ length: 60 }, () => [rand(), rand(), rand()]);

function coin(c, x, y, r, tilt, face, k = 1) {
  c.save(); c.translate(x, y); c.rotate(tilt);
  const ry = Math.max(r * Math.abs(face), r * .12), t = r * .3 * (1 - Math.abs(face) * .6);
  c.lineWidth = Math.max(.8, r * .13); c.strokeStyle = '#8a5210';
  c.fillStyle = '#d98f1b'; c.beginPath(); c.ellipse(0, t, r, ry, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = k > .66 ? '#ffd84f' : k > .33 ? '#ffc933' : '#f7b928';
  c.beginPath(); c.ellipse(0, 0, r, ry, 0, 0, 7); c.fill(); c.stroke();
  c.strokeStyle = '#dc951d'; c.beginPath(); c.ellipse(0, 0, r * .62, ry * .62, 0, 0, 7); c.stroke();
  c.restore();
}

function layout() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const tall = W <= 640;
  const ground = H * (tall ? .8 : .83);
  const s = Math.min(W * (tall ? .25 : .19), H * .36) / 100;      // 角色缩放
  const bin = { w: 50 * s, h: 52 * s, x: W - Math.max(W * (tall ? .12 : .1), 34 * s) };
  const cx = bin.x - Math.min(W * (tall ? .27 : .23), 170 * s);
  const right = cx - 40 * s;                                      // 金币堆的右脚，紧挨角色
  const base = right - Math.max(W * .035, 10);
  const top = $('main').getBoundingClientRect().bottom + 24;
  const height = Math.min(base * (tall ? .7 : .5), Math.max(ground - top, 60));
  G = { tall, top, ground, s, bin, cx, right, base, height, heap: buildHeap(right, ground, base, height), shown: -1 };
  $('#spent').style.top = ground + 16 * s + 'px';
}

// 堆的每一层都是以右脚为原点的相似形：从最外层开始拿，
// 剩下的永远是一座完整的小山，并且一直靠在角色手边。
function buildHeap(right, ground, B, A) {
  const r0 = Math.sqrt(B * A * .667 / PILES), rnd = rng(7), all = [];
  const step = (dx, dy) => {
    const out = [];
    for (let y = 0, row = 0; y < A * 1.1; y += dy, row++)
      for (let x = (row % 2) * dx / 2; x < B * 1.1; x += dx) {
        const px = x + (rnd() - .5) * dx * .7, py = Math.max(0, y + (rnd() - .5) * dy * .7);
        const d = 1 - py * B / (4 * A * px);
        if (px > 0 && d > 0) out.push({ x: right - px, y: ground - py, k: px / B / d });
      }
    return out;
  };
  let q = 1, pts;
  do { pts = step(r0 * 1.42 * q, r0 * .7 * q); q *= .98; } while (pts.length < PILES);
  pts.sort((a, b) => a.k - b.k).length = PILES;
  for (const p of pts) all.push({ ...p, r: r0 * 1.12, t: (rnd() - .5) * .9, f: .35 + rnd() * .45, c: rnd() });
  all.forEach((p, i) => p.i = i);
  return all.sort((a, b) => a.y - b.y); // 先画高处，低处的压在前面
}
const layer = document.createElement('canvas');
function paintHeap(n) {
  if (G.shown === n) return;
  G.shown = n;
  layer.width = cv.width; layer.height = cv.height;
  const c = layer.getContext('2d'); c.scale(dpr, dpr);
  for (const p of G.heap) if (p.i < n) coin(c, p.x, p.y, p.r, p.t, p.f, p.c);
}

/* ---------- 每秒一次的动作 ---------- */
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
function keys(p, list) { // list: [时刻, x, y]
  for (let i = 1; i < list.length; i++) if (p <= list[i][0]) {
    const a = list[i - 1], b = list[i], t = ease((p - a[0]) / (b[0] - a[0]));
    return [mix(a[1], b[1], t), mix(a[2], b[2], t)];
  }
  return list.at(-1).slice(1);
}
// 左手从堆里挑起一枚 → 飞过头顶 → 右手一拨 → 整秒落进垃圾桶
const LEFT = [[0, -34, -18], [.08, -45, -10], [.2, -43, -58], [.42, -32, -22], [1, -34, -18]];
const RIGHT = [[0, 33, -22], [.2, 36, -40], [.42, 40, -66], [.54, 50, -40], [.8, 33, -20], [1, 33, -22]];

function arc(a, b, lift, t) {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t) - 4 * lift * t * (1 - t)];
}

function draw(now) {
  const p = 1 - (((day.end - now) % 1000 + 1000) % 1000) / 1000; // 当前这一秒走了多少
  const { ground, s, bin, cx } = G, c = ctx;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  c.fillStyle = pal.sky; c.fillRect(0, 0, W, H);
  if (pal === SKY.night) {
    c.fillStyle = '#fff';
    for (const [x, y, a] of STARS) { c.globalAlpha = .2 + a * .5; c.beginPath(); c.arc(x * W, y * ground * .8, .7 + a * 1.1, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }
  // 太阳或月亮按当地时间划过天空
  const u = pal === SKY.night ? ((hour + 24 - 19.5) % 24) / 9.5 : (hour - 5) / 14.5;
  const R = Math.min(W, H) * (pal === SKY.night ? .06 : .1);
  // 只在文字之外的天空里移动，不和数字抢位置
  const sx = mix(W * (G.tall ? .14 : .56), W * .9, u);
  const peak = G.tall ? G.top + R : Math.max(ground * .28, 76 + R), low = ground * .62;
  const sy = mix(Math.max(low, peak), peak, Math.sin(Math.PI * u));
  c.fillStyle = pal.disc; c.beginPath(); c.arc(sx, sy, R, 0, 7); c.fill();
  if (pal === SKY.night) { c.fillStyle = pal.sky; c.beginPath(); c.arc(sx + R * .45, sy - R * .25, R * .85, 0, 7); c.fill(); }

  c.fillStyle = pal.ground; c.fillRect(0, ground - 14 * s, W, H);
  c.fillStyle = pal.floor;
  for (const [x, w] of [[cx, 34 * s], [bin.x, bin.w * .62]]) { c.beginPath(); c.ellipse(x, ground + 2 * s, w, 7 * s, 0, 0, 7); c.fill(); }

  c.drawImage(layer, 0, 0, W, H);

  // 垃圾桶：后沿 → 金币 → 桶身
  const shake = calm.matches ? 0 : Math.sin(p * 40) * Math.max(0, 1 - p * 5) * .035;
  const rim = -bin.h, rx = bin.w / 2, ry = 6 * s;
  const inBin = f => { c.save(); c.translate(bin.x, ground + 2 * s); c.rotate(shake); f(); c.restore(); };
  const line = '#33434d';
  c.lineWidth = 2.4 * s; c.lineJoin = 'round';
  inBin(() => { c.fillStyle = '#41535e'; c.strokeStyle = line; c.beginPath(); c.ellipse(0, rim, rx, ry, 0, 0, 7); c.fill(); c.stroke(); });

  // 角色
  const up = [cx - 43 * s, ground - 64 * s], tap = [cx + 42 * s, ground - 76 * s];
  let coinAt, spin = 0, pose;
  if (calm.matches) {
    coinAt = null; pose = { ...REST, look: [.8, 0] };
  } else {
    const l = keys(p, LEFT), r = keys(p, RIGHT);
    if (p < .08) coinAt = null;
    else if (p < .18) coinAt = [cx + l[0] * s, ground + (l[1] - 7) * s];
    else if (p < .44) { const t = (p - .18) / .26; coinAt = arc(up, tap, 56 * s, t); spin = t * 9; }
    else { const t = (p - .44) / .56; coinAt = arc(tap, [bin.x, ground - bin.h + 9 * s], 46 * s, t); spin = 9 + t * 14; }
    const eye = [cx, ground - 62 * s];
    let look = [-.8, .6];
    if (coinAt) { const dx = coinAt[0] - eye[0], dy = coinAt[1] - eye[1], d = Math.hypot(dx, dy); look = [dx / d, dy / d]; }
    const dip = (at, w) => Math.exp(-(((p - at) / w) ** 2));
    pose = {
      l, r, look,
      squash: .06 * dip(.08, .07) - .045 * dip(.24, .08) + .04 * dip(.46, .06),
      blink: Math.floor(now / 1000) % 4 === 0 && p > .84 && p < .97,
      sway: Math.sin(p * Math.PI * 2),
    };
  }
  c.save(); c.translate(cx, ground); c.scale(s, s); drawCharacter(c, prefs.who, pose); c.restore();
  if (coinAt) coin(c, ...coinAt, 8.5 * s, .25, Math.cos(spin) * .9 || .9);

  inBin(() => {
    c.fillStyle = '#8fa6b2'; c.strokeStyle = line;
    c.beginPath(); c.moveTo(-rx, rim); c.lineTo(-rx * .78, -3 * s); c.quadraticCurveTo(0, 5 * s, rx * .78, -3 * s); c.lineTo(rx, rim);
    c.ellipse(0, rim, rx, ry, 0, 0, Math.PI); c.fill(); c.stroke();
    c.strokeStyle = '#6d8593'; c.lineCap = 'round';
    for (const i of [-1, 0, 1]) { c.beginPath(); c.moveTo(i * rx * .5, rim + 15 * s); c.lineTo(i * rx * .42, -9 * s); c.stroke(); }
  });

  // 落桶后飘起的 −1
  if (p < .5) {
    c.globalAlpha = Math.min(1, (0.5 - p) * 4); c.fillStyle = pal.ink; c.textAlign = 'center';
    c.font = `600 ${Math.max(15, 15 * s)}px Fredoka, sans-serif`;
    c.fillText('−1', bin.x, ground - bin.h - (12 + (calm.matches ? 0 : p * 24)) * s); c.globalAlpha = 1;
  }
}

/* ---------- 数字 ---------- */
let lastSec = null, titleShown = '';
function tick(now) {
  if (now >= day.end || now < day.start) {
    const fresh = now >= day.end && now - day.end < 5000;
    applyZone();
    if (fresh) celebrate();
  }
  const left = Math.ceil((day.end - now) / 1000);
  if (left === lastSec) return;
  lastSec = left;
  const total = Math.round((day.end - day.start) / 1000);

  $('#count').innerHTML = [...fmt(left)].map(d => `<i${d === ',' ? ' class="c"' : ''}>${d}</i>`).join('');
  $('#unit').textContent = T.unit(left);
  $('#hms').textContent = T.hms(Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60);
  $('#spent b').textContent = fmt(total - left);
  $('#motto').textContent = (total === 86400 ? T.motto : T.mottoDst)(fmt(total));
  $('#clock').textContent = `${prefs.tz ? cityName(tz) + ' ' : ''}${clockFmt.format(now)}`;
  const title = T.title(fmt(left));
  if (title !== titleShown) document.title = titleShown = title;

  const [h, m] = hourFmt.format(now).split(':').map(Number);
  hour = h + m / 60;
  const next = skyAt(hour);
  if (next !== pal) {
    pal = next;
    document.documentElement.style.setProperty('--ink', pal.ink);
    document.body.style.background = pal.floor;
    $('meta[name=theme-color]').content = pal.sky;
  }
  if (!G) layout();
  const label = $('#spent');
  label.style.left = Math.min(G.bin.x, W - label.offsetWidth / 2 - 12) + 'px';
  paintHeap(Math.ceil(left / total * PILES));
}
function celebrate() {
  const el = $('#newday');
  el.textContent = T.newDay(fmt(Math.round((day.end - day.start) / 1000)));
  el.classList.add('on');
  setTimeout(() => el.classList.remove('on'), 6000);
}

function frame() { const now = Date.now(); tick(now); draw(now); requestAnimationFrame(frame); }

/* ---------- 设置面板 ---------- */
const CITY = {
  'Asia/Shanghai': '北京 上海', 'Asia/Hong_Kong': '香港', 'Asia/Taipei': '台北', 'Asia/Macau': '澳门', 'Asia/Urumqi': '乌鲁木齐',
  'Asia/Tokyo': '东京', 'Asia/Seoul': '首尔', 'Asia/Singapore': '新加坡', 'Asia/Kuala_Lumpur': '吉隆坡', 'Asia/Bangkok': '曼谷',
  'Asia/Jakarta': '雅加达', 'Asia/Manila': '马尼拉', 'Asia/Ho_Chi_Minh': '胡志明市', 'Asia/Saigon': '胡志明市', 'Asia/Kolkata': '印度 新德里', 'Asia/Calcutta': '印度 新德里',
  'Asia/Dubai': '迪拜', 'Asia/Riyadh': '利雅得', 'Asia/Jerusalem': '耶路撒冷', 'Europe/Istanbul': '伊斯坦布尔', 'Europe/Moscow': '莫斯科',
  'Europe/London': '伦敦', 'Europe/Paris': '巴黎', 'Europe/Berlin': '柏林', 'Europe/Madrid': '马德里', 'Europe/Rome': '罗马',
  'Europe/Amsterdam': '阿姆斯特丹', 'Europe/Zurich': '苏黎世', 'Europe/Stockholm': '斯德哥尔摩', 'Europe/Lisbon': '里斯本', 'Europe/Dublin': '都柏林',
  'Africa/Cairo': '开罗', 'Africa/Johannesburg': '约翰内斯堡', 'Africa/Nairobi': '内罗毕', 'Africa/Lagos': '拉各斯',
  'America/New_York': '纽约', 'America/Toronto': '多伦多', 'America/Chicago': '芝加哥', 'America/Denver': '丹佛', 'America/Los_Angeles': '洛杉矶',
  'America/Vancouver': '温哥华', 'America/Anchorage': '安克雷奇', 'America/Mexico_City': '墨西哥城', 'America/Sao_Paulo': '圣保罗',
  'America/Argentina/Buenos_Aires': '布宜诺斯艾利斯', 'America/Buenos_Aires': '布宜诺斯艾利斯', 'Pacific/Honolulu': '火奴鲁鲁 夏威夷',
  'Australia/Sydney': '悉尼', 'Australia/Melbourne': '墨尔本', 'Australia/Brisbane': '布里斯班', 'Australia/Perth': '珀斯', 'Pacific/Auckland': '奥克兰', 'UTC': '协调世界时',
};
const CITY_EN = {
  'Asia/Shanghai': 'Beijing, Shanghai', 'Asia/Kolkata': 'Kolkata, New Delhi', 'Asia/Calcutta': 'Kolkata, New Delhi',
  'Asia/Saigon': 'Ho Chi Minh City', 'Pacific/Honolulu': 'Honolulu, Hawaii',
};
function cityName(z) { return (T.htmlLang === 'en' ? CITY_EN : CITY)[z] || z.split('/').pop().replaceAll('_', ' '); }

let zones;
function loadZones() {
  if (zones) return;
  const ids = new Set(Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : Object.keys(CITY).filter(validZone));
  ids.add('UTC'); ids.add(browserZone()); if (prefs.tz) ids.add(prefs.tz);
  zones = [...ids].map(id => {
    const time = new Intl.DateTimeFormat('zh-CN', { timeZone: id, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'shortOffset' });
    return { id, time, find: `${id} ${id.replaceAll('_', ' ')} ${CITY[id] || ''} ${CITY_EN[id] || ''}`.toLowerCase() };
  }).sort((a, b) => !!CITY[b.id] - !!CITY[a.id] || (CITY[a.id] ? Object.keys(CITY).indexOf(a.id) - Object.keys(CITY).indexOf(b.id) : a.id.localeCompare(b.id)));
}
function listZones() {
  const q = $('#search').value.trim().toLowerCase(), now = Date.now(), box = $('#zones');
  const hit = zones.filter(z => z.find.includes(q));
  box.replaceChildren(...hit.map(z => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.tz = z.id; b.ariaPressed = String(z.id === prefs.tz);
    const name = document.createElement('span'), id = document.createElement('small'), t = document.createElement('time');
    name.textContent = cityName(z.id); id.textContent = z.id; name.append(id);
    const part = Object.fromEntries(z.time.formatToParts(now).map(x => [x.type, x.value]));
    t.textContent = `${part.hour}:${part.minute} ${part.timeZoneName}`;
    b.append(name, t); return b;
  }));
  if (!hit.length) { const e = document.createElement('p'); e.textContent = T.empty; box.append(e); }
}
function setZone(id) {
  prefs.tz = id; save(); applyZone(); tick(Date.now());
  $('#auto').checked = !id;
  for (const b of $('#zones').querySelectorAll('button')) b.ariaPressed = String(b.dataset.tz === id);
}

for (const k of CAST) {
  const l = document.createElement('label');
  l.innerHTML = `<input type="radio" name="who" value="${k.id}"><canvas width="160" height="160"></canvas><span></span>`;
  const c = l.querySelector('canvas').getContext('2d');
  c.translate(80, 148); c.scale(1.18, 1.18); drawCharacter(c, k.id);
  l.firstChild.checked = k.id === prefs.who;
  l.firstChild.onchange = () => { prefs.who = k.id; save(); };
  l.dataset.who = k.id;
  $('#cast').append(l);
}
for (const r of document.querySelectorAll('#langs input')) {
  r.checked = r.value === (prefs.lang || '');
  r.onchange = () => { prefs.lang = r.value || null; save(); applyLang(); };
}
const dlg = $('#settings');
$('#open').onclick = () => {
  loadZones(); $('#search').value = ''; listZones();
  $('#auto').checked = !prefs.tz;
  dlg.showModal();
  const cur = $('#zones [aria-pressed=true]');
  if (cur) $('#zones').scrollTop = cur.offsetTop - $('#zones').offsetTop - 60;
};
$('#close').onclick = () => dlg.close();
dlg.onclick = e => { if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(); } };
$('#search').oninput = listZones;
$('#zones').onclick = e => { const b = e.target.closest('button'); if (b) setZone(b.dataset.tz); };
$('#auto').onchange = e => setZone(e.target.checked ? null : browserZone());

/* ---------- 语言 ---------- */
let T;
function applyLang() {
  T = textFor(prefs.lang);
  document.documentElement.lang = T.htmlLang;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = T[el.dataset.t];
  for (const l of document.querySelectorAll('#cast label')) l.lastChild.textContent = T.cast[l.dataset.who];
  $('#search').placeholder = T.search; $('#search').ariaLabel = T.searchLabel;
  $('meta[name=description]').content = T.desc;
  $('#autoname').textContent = browserZone();
  if (dlg.open) listZones();
  if (day) relayout();
}
addEventListener('languagechange', () => { if (!prefs.lang) applyLang(); });

/* ---------- 启动 ---------- */
const relayout = () => { layout(); lastSec = null; tick(Date.now()); };
addEventListener('resize', relayout);
document.fonts?.ready.then(relayout);
applyLang();
applyZone();
frame();
document.documentElement.dataset.ready = '';
