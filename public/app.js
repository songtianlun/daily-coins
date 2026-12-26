import { browserZone, validZone, dayBounds } from './time.js';
import { LANGS, textFor } from './i18n.js';
import { CAST, REST, drawCharacter, leanFor, solve } from './characters.js';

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
  day.total = Math.round((day.end - day.start) / 1000);
  clockFmt = new Intl.DateTimeFormat('zh-CN', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  lastSec = null;
}

/* ---------- 场景 ---------- */
const TRAY = 60; // 桌上摆 60 枚，每枚一秒；身后的金币堆每枚代表一分钟
const SKY = {
  dawn:  { sky: ['#f5b3b5', '#fbd0bb', '#fff0d2'], disc: '#fff6df', glow: '255,240,205', cloud: '#fff4ec', hills: ['#d9b6bf', '#a9c4a8'], ground: ['#8fc498', '#69a47d'], blade: '#5b9671', ink: '#46293a' },
  day:   { sky: ['#7ccaec', '#aee0ee', '#e8f8ee'], disc: '#fff3b8', glow: '255,247,196', cloud: '#ffffff', hills: ['#a5dbcd', '#83cda1'], ground: ['#74c487', '#4e9f70'], blade: '#3f8d61', ink: '#17323f' },
  dusk:  { sky: ['#40336c', '#87508a', '#f5a581'], disc: '#ffd9a0', glow: '255,190,130', cloud: '#c98299', hills: ['#8b5486', '#614577'], ground: ['#54467a', '#383060'], blade: '#6d5b93', ink: '#fff1e0' },
  night: { sky: ['#101938', '#1c2a55', '#37508a'], disc: '#f6efd8', glow: '190,208,255', cloud: '#33467c', hills: ['#2b3f73', '#223560'], ground: ['#2c5067', '#1a3350'], blade: '#3e6a7c', ink: '#eef2fb' },
};
const skyAt = h => SKY[h < 5 || h >= 19.5 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk'];

const cv = $('#scene'), ctx = cv.getContext('2d');
let W, H, dpr, G, pal, hour = 12;

// 固定种子的伪随机，保证每次看到的金币堆都一样
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = rng(86400);
const STARS = Array.from({ length: 70 }, () => [rand(), rand(), rand()]);
const CLOUDS = [[.08, .5, .8], [.5, .16, .62], [.8, .4, 1]]; // [x, y, 大小]
const TUFTS = Array.from({ length: 46 }, () => [rand(), rand(), rand()]);

const oval = (c, x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = fill; c.fill(); };
function fade(c, y0, y1, colors) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}

function coin(c, x, y, r, tilt, face, k = 1, thick) {
  c.save(); c.translate(x, y); c.rotate(tilt);
  const ry = Math.max(r * Math.abs(face), r * .12), t = thick ?? r * .34 * (1 - Math.abs(face) * .6);
  c.lineWidth = Math.max(.7, r * .1); c.strokeStyle = '#a5610f';
  c.fillStyle = '#dc921c'; c.beginPath(); c.ellipse(0, t, r, ry, 0, 0, Math.PI); c.ellipse(0, 0, r, ry, 0, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = k > .66 ? '#ffdf6b' : k > .33 ? '#ffd24d' : '#fbc136';
  c.beginPath(); c.ellipse(0, 0, r, ry, 0, 0, 7); c.fill(); c.stroke();
  c.strokeStyle = '#e5a126'; c.beginPath(); c.ellipse(0, 0, r * .64, ry * .64, 0, 0, 7); c.stroke();
  c.strokeStyle = '#fff6c9'; c.beginPath(); c.ellipse(0, 0, r * .82, ry * .82, 0, 3.4, 4.7); c.stroke();
  c.restore();
}

function layout() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  for (const v of [cv, back]) { v.width = W * dpr; v.height = H * dpr; }
  const tall = W <= 640;
  const ground = H * (tall ? .8 : .83);
  const s = Math.min(W * (tall ? .23 : .175), H * .34) / 100;     // 角色缩放
  const bin = { w: 50 * s, h: 52 * s, x: W - Math.max(W * (tall ? .12 : .09), 34 * s) };
  const cx = bin.x - Math.min(W * (tall ? .27 : .21), 150 * s);
  const right = cx - (tall ? 59 : 81) * s;                        // 金币堆的右脚，藏在小桌后面
  const base = right - Math.max(W * .035, 10);
  const text = $('main').getBoundingClientRect(), top = text.bottom + 24;
  const height = Math.min(base * (tall ? .8 : .52), Math.max(ground - top, 60));
  const mins = Math.round((day.end - day.start) / 60000);
  const order = buildHeap(right, ground, base, height, mins);
  const heap = [...order].sort((a, b) => a.y - b.y); // 先画高处，低处的压在前面
  const floor = $('#motto').getBoundingClientRect().top - 4;      // 草丛不长到底部文案里
  G = { tall, floor, top, text, ground, s, bin, cx, right, base, height, mins, order, heap, shown: -1, sky: '' };
  $('#spent').style.top = $('#minute').style.top = ground + 13 * s + 'px';
}

// 堆的每一层都是以右脚为原点的相似形：从最外层开始拿，
// 剩下的永远是一座完整的小山，并且一直靠在角色手边。
function buildHeap(right, ground, B, A, N) {
  const r0 = Math.sqrt(B * A * .667 / N), rnd = rng(7), all = [];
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
  do { pts = step(r0 * 1.42 * q, r0 * .7 * q); q *= .98; } while (pts.length < N);
  pts.sort((a, b) => a.k - b.k).length = N;
  for (const p of pts) all.push({ ...p, r: r0 * 1.16, t: (rnd() - .5) * .9, f: .4 + rnd() * .45, c: rnd() });
  all.forEach((p, i) => p.i = i); // 编号大的在外层，先被拿走
  return all;
}
const layer = document.createElement('canvas'), back = document.createElement('canvas');
function paintHeap(n) {
  if (G.shown === n) return;
  G.shown = n;
  layer.width = cv.width; layer.height = cv.height;
  const c = layer.getContext('2d'); c.scale(dpr, dpr);
  for (const p of G.heap) if (p.i < n) coin(c, p.x, p.y, p.r, p.t, p.f, p.c);
  // 左上受光、右下背光，让整堆有体积
  const k = Math.sqrt(n / G.mins), w = G.base * k, h = G.height * k;
  if (!n) return;
  c.globalCompositeOperation = 'source-atop';
  const g = c.createRadialGradient(G.right - w * .62, G.ground - h * .85, 0, G.right - w * .5, G.ground - h * .3, w * .62 + 1);
  g.addColorStop(0, 'rgba(255,246,190,.34)'); g.addColorStop(.45, 'rgba(255,200,80,0)'); g.addColorStop(1, 'rgba(140,60,20,.42)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}

/* ---------- 背景 ---------- */
// 天空、山和草地一分钟才变一次，画好存着用
function paintBack() {
  const { ground, s, bin, cx, tall, top } = G, c = back.getContext('2d'), night = pal === SKY.night;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const horizon = ground - 16 * s;
  c.fillStyle = fade(c, 0, horizon, pal.sky); c.fillRect(0, 0, W, H);

  // 太阳或月亮按当地时间划过天空，只在文字之外移动，不和数字抢位置
  const u = night ? ((hour + 24 - 19.5) % 24) / 9.5 : (hour - 5) / 14.5;
  const R = Math.min(W, H) * (night ? .06 : .075);
  const sx = mix(W * (tall ? .14 : .58), W * .9, u);
  const peak = tall ? top + R : Math.max(ground * .28, 84 + R), low = ground * .58;
  const sy = mix(Math.max(low, peak), peak, Math.sin(Math.PI * u));
  G.disc = [sx, sy, R];
  const glow = c.createRadialGradient(sx, sy, R * .6, sx, sy, R * 4.5);
  glow.addColorStop(0, `rgba(${pal.glow},${night ? .3 : .6})`); glow.addColorStop(1, `rgba(${pal.glow},0)`);
  c.fillStyle = glow; c.fillRect(0, 0, W, H);
  if (night) {
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.arc(sx + R * .42, sy - R * .28, R * .84, 0, 7); c.clip('evenodd');
    oval(c, sx, sy, R, R, pal.disc); c.restore();
  } else oval(c, sx, sy, R, R, pal.disc);

  // 两层远山
  pal.hills.forEach((color, i) => {
    const amp = H * (.05 - i * .012), y0 = horizon - H * (.1 - i * .055);
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) {
      const v = x / Math.max(W, 700) * 6.28;
      c.lineTo(x, y0 - amp * (Math.sin(v * (1.3 + i * .5) + i * 2 + .6) + .45 * Math.sin(v * 2.9 + i)));
    }
    c.lineTo(W, H); c.fillStyle = color; c.fill();
  });

  // 草地
  c.fillStyle = fade(c, horizon, H, pal.ground);
  c.beginPath(); c.moveTo(0, H); c.lineTo(0, horizon + 5 * s); c.quadraticCurveTo(W / 2, horizon - 7 * s, W, horizon + 5 * s); c.lineTo(W, H); c.fill();
  c.strokeStyle = pal.blade; c.lineCap = 'round'; c.lineWidth = Math.max(1.2, 1.1 * s);
  for (const [a, b, k] of TUFTS) {
    const x = a * W, y = mix(horizon + 14 * s, G.floor, b), z = (2 + k * 2.5) * s;
    c.beginPath(); c.moveTo(x - z * .8, y - z); c.quadraticCurveTo(x - z * .2, y - z * .5, x, y);
    c.quadraticCurveTo(x + z * .1, y - z * .8, x + z * .2, y - z * 1.4); c.moveTo(x, y); c.quadraticCurveTo(x + z * .4, y - z * .5, x + z, y - z * .8); c.stroke();
  }
  const shadow = 'rgba(18,28,48,.2)';
  oval(c, cx + 2 * s, ground + 1 * s, 35 * s, 6.5 * s, shadow);
  oval(c, bin.x + 2 * s, ground + 2 * s, bin.w * .62, 6.5 * s, shadow);
  oval(c, cx - 54 * s, ground + 1 * s, 38 * s, 5 * s, shadow);
}
function cloud(c, x, y, z) {
  c.beginPath();
  for (const [dx, dy, r] of [[-34, 0, 15], [-13, -11, 21], [14, -7, 18], [35, 1, 13]]) { c.moveTo(x + (dx + r) * z, y + dy * z); c.arc(x + dx * z, y + dy * z, r * z, 0, 7); }
  c.roundRect(x - 49 * z, y - 1 * z, 97 * z, 16 * z, 8 * z); c.fill();
}
function twinkle(c, x, y, r) {
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

/* ---------- 小桌：这一分钟的 60 枚 ---------- */
// 六摞、每摞十枚。先拿前排，拿走哪一枚都看得见。坐标以角色脚底为原点。
const COIN = 8, STEP = 2.7;
function traySpot(i) {
  const pile = Math.floor(i / 10), front = pile > 2;
  return [-73 + (pile % 3) * 16.6 + (front ? 0 : 5), (front ? -14.5 : -21) - (i % 10 + 1) * STEP];
}
function drawTray(c, n) {
  const wood = '#6e4023';
  c.lineWidth = 2; c.lineJoin = 'round'; c.strokeStyle = wood;
  c.fillStyle = '#a8683a';
  for (const x of [-82, -33]) { c.beginPath(); c.roundRect(x, -9, 7, 11, 2); c.fill(); c.stroke(); }
  c.fillStyle = '#e6ae70'; c.beginPath(); c.roundRect(-87, -26, 67, 18, 5); c.fill(); c.stroke();
  c.fillStyle = '#c4834b'; c.beginPath(); c.roundRect(-87, -11, 67, 6, 3); c.fill(); c.stroke();
  for (let i = 0; i < n; i++) coin(c, ...traySpot(i), COIN, 0, .38, (i * 7 % 10) / 10, STEP);
}

/* ---------- 每秒一次的动作 ---------- */
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const span = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
function keys(p, list) { // list: [时刻, x, y]
  for (let i = 1; i < list.length; i++) if (p <= list[i][0]) {
    const a = list[i - 1], b = list[i], t = ease((p - a[0]) / (b[0] - a[0]));
    return [mix(a[1], b[1], t), mix(a[2], b[2], t)];
  }
  return list.at(-1).slice(1);
}
// 左手从桌上拿起一枚 → 飞过头顶 → 右手一拨 → 整秒落进垃圾桶
const GRAB = .2, TOSS = .34, TAP = .52, NEXT = .86; // NEXT：开始伸手去够下一枚
// 右手的位置跟着躯干走，见 characters.js 的 REST
const RIGHT = [[0, ...REST.r], [.36, 32, -18], [TAP, 35, -50], [.66, 40, -32], [.84, ...REST.r], [1, ...REST.r]];

function arc(a, b, lift, t) {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t) - 4 * lift * t * (1 - t)];
}

function draw(now) {
  const p = 1 - (((day.end - now) % 1000 + 1000) % 1000) / 1000; // 当前这一秒走了多少
  const still = calm.matches, { ground, s, bin, cx } = G, c = ctx, night = pal === SKY.night;

  // 剩余 = 堆里的分钟 × 60 + 桌上的枚数
  const left = Math.max(1, Math.ceil((day.end - now) / 1000));
  const onTray = (left - 1) % TRAY + 1, taken = !still && p >= GRAB;
  let heapN = Math.floor((left - 1) / TRAY), trayN = onTray - taken, change = null;
  if (!still && onTray === 1 && heapN && p > .34) { // 桌上空了：从堆里拿一枚，换成 60 枚
    change = G.order[--heapN];
    trayN = Math.round(TRAY * ease(span(p, .7, .96)));
  }
  paintHeap(heapN);
  if (trayN !== G.trayN) $('#minute b').textContent = G.trayN = trayN;

  const key = SKY_ID.get(pal) + Math.floor(hour * 60);
  if (G.sky !== key) { G.sky = key; paintBack(); }
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(back, 0, 0);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const time = still ? 0 : now / 1000;

  if (night) {
    c.fillStyle = '#fff';
    for (const [x, y, a] of STARS) {
      const px = x * W, py = y * ground * .72;
      if (px < G.text.right + 16 && py < G.text.bottom + 10) continue; // 不和文字混在一起
      if (Math.hypot(px - G.disc[0], py - G.disc[1]) < G.disc[2] * 1.15) continue;
      c.globalAlpha = .25 + a * .4 + .2 * Math.sin(time * (.6 + a) + x * 40);
      if (a > .88) twinkle(c, px, py, 5); else { c.beginPath(); c.arc(px, py, .7 + a, 0, 7); c.fill(); }
    }
  }
  c.fillStyle = pal.cloud;
  for (const [x, y, z] of CLOUDS) {
    const zz = z * Math.min(W, 1100) / 900, from = G.tall ? -60 * zz : G.text.right + 60 * zz;
    const room = W + 60 * zz - from, run = (x * room + time * 3 * z) % room; // 宽屏上只在文字右边飘
    c.globalAlpha = (night ? .45 : .72) * Math.min(1, run / 60);
    cloud(c, from + run, G.tall ? mix(G.top, ground * .8, y) : ground * mix(.2, .72, y), zz);
  }
  c.globalAlpha = 1;

  // 金币堆，和上面偶尔闪一下的光
  const grown = Math.sqrt(heapN / G.mins);
  if (heapN) oval(c, G.right - G.base * grown / 2, ground + 2 * s, G.base * grown * .54, 6 * s, 'rgba(18,28,48,.2)');
  c.drawImage(layer, 0, 0, W, H);
  if (!still && heapN > 20) for (let i = 0; i < 5; i++) {
    const t = time / 2.4 + i * .2, q = G.order[Math.floor(rng(Math.floor(t) * 5 + i)() * heapN)];
    c.fillStyle = '#fffbe0'; twinkle(c, q.x, q.y, Math.sin(Math.PI * (t % 1)) * 5 * Math.max(1, s * .7));
  }

  // 垃圾桶：后沿 → 桶里的金币 → 飞来的金币 → 桶身
  const shake = still ? 0 : Math.sin(p * 40) * Math.max(0, 1 - p * 5) * .035;
  const rim = -bin.h, rx = bin.w / 2, ry = 6 * s;
  const inBin = f => { c.save(); c.translate(bin.x, ground + 2 * s); c.rotate(shake); f(); c.restore(); };
  const line = '#3a4a5c';
  c.lineJoin = 'round';
  inBin(() => {
    oval(c, 0, rim, rx, ry, '#3f5163');
    c.save(); c.beginPath(); c.ellipse(0, rim, rx, ry, 0, 0, 7); c.clip();
    if (left < day.total) for (const [x, y, t] of [[-15, 2, -.2], [13, 1.5, .3], [-1, 3.5, .1]]) coin(c, x * s, rim + y * s, COIN * s, t, .4, .2);
    c.restore();
    c.lineWidth = 2.4 * s; c.strokeStyle = line; c.beginPath(); c.ellipse(0, rim, rx, ry, 0, 0, 7); c.stroke();
  });

  // 小桌
  const local = f => { c.save(); c.translate(cx, ground); c.scale(s, s); f(); c.restore(); };
  const spot = traySpot(onTray - 1);
  local(() => {
    drawTray(c, trayN);
    if (taken && p < .6 && !change) { // 刚拿走的位置留一圈虚影
      c.globalAlpha = 1 - span(p, .3, .6); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.setLineDash([3, 2.6]);
      c.beginPath(); c.ellipse(...spot, COIN, COIN * .38, 0, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    }
  });
  if (change && p < .74) {
    const t = ease(span(p, .34, .74)), at = arc([change.x, change.y], [cx - 53 * s, ground - 26 * s], 34 * s, t);
    coin(c, ...at, mix(change.r, COIN * 1.5 * s, t), 0, Math.cos(t * 12) || .9);
  }

  // 角色
  let coinAt = null, spin = 0, pose;
  if (still) pose = { ...REST, look: [.8, 0] };
  else {
    // 上一秒末尾就开始去够下一枚，动作才不赶
    const q = p < NEXT ? p : p - 1, aim = q < 0 ? traySpot((onTray + TRAY - 2) % TRAY) : spot;
    const dip = (at, w) => Math.exp(-(((p - at) / w) ** 2));
    const reach = [aim[0] + 8, aim[1] - 2], far = leanFor(...reach);
    const lean = far * ease(span(q, NEXT - 1, GRAB - .02)) * (1 - ease(span(q, GRAB + .02, TOSS + .08)));
    const l = keys(q, [[NEXT - 1, ...REST.l], [GRAB, ...reach], [TOSS, -35, -51], [.56, ...REST.l], [1, ...REST.l]]);
    const beat = Math.floor(now / 1000) % 4, jump = Math.sin(Math.PI * span(p, TAP - .1, TAP + .13)); // 蹦起来拍金币
    pose = {
      ...REST, l, r: keys(p, RIGHT), lean,
      tuck: [ // 伸手前、收手后，小手都搭在肚子上
        1 - ease(span(q, NEXT - 1, GRAB - .06)) + ease(span(q, TOSS + .02, .6)),
        1 - ease(span(p, .3, TAP - .05)) + ease(span(p, .62, .84)),
      ], hop: 8 * jump,
      twist: .1 * dip(TAP + .04, .1), nod: .05 * Math.sin(p * Math.PI * 2) * (1 - lean),
      squash: .05 * dip(GRAB, .05) + .06 * dip(TAP - .13, .05) - .05 * dip(TAP, .07) + .08 * dip(TAP + .17, .05) - .025 * dip(TAP + .27, .05),
      ear: .22 * dip(GRAB - .08, .08) - .2 * dip(TOSS, .07) + .16 * dip(TAP + .16, .06) - .1 * dip(TAP + .27, .06), // 耳朵慢半拍
      mood: p > TOSS - .02 && p < TAP + .1 ? 'open' : beat % 2 && p > .68 && p < .92 ? 'happy' : '',
      blink: beat === 0 && p > .7 && p < .8,
      sway: Math.sin(p * Math.PI * 2),
    };
    const hold = t => { // 金币捏在指尖：以手实际到达的位置为准
      const h = solve(pose).arms[0][2];
      return [cx + (h[0] + mix(-8, -3, t)) * s, ground + (h[1] + mix(2, -5, t)) * s];
    };
    const up = [cx - 38 * s, ground - 56 * s], tap = [cx + 43 * s, ground - 67 * s];
    if (taken) {
      if (p < TOSS) { const t = span(p, GRAB, TOSS); coinAt = hold(t); }
      else if (p < TAP) { const t = span(p, TOSS, TAP); coinAt = arc(up, tap, 56 * s, t); spin = 1.18 + t * 8; }
      else { const t = span(p, TAP, 1); coinAt = arc(tap, [bin.x, ground - bin.h + 9 * s], 46 * s, t); spin = 9.18 + t * 13; }
    }
    const eye = [cx - 36 * lean * s, ground - 60 * s], goal = [cx + aim[0] * s, ground + aim[1] * s];
    const gaze = at => { const dx = at[0] - eye[0], dy = at[1] - eye[1], d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
    const from = gaze(coinAt || goal), to = gaze(goal), turn = ease(span(p, NEXT, 1)); // 目光从落桶的金币移回桌上
    pose.look = [mix(from[0], to[0], turn), mix(from[1], to[1], turn)];
  }
  local(() => drawCharacter(c, prefs.who, pose));
  if (coinAt) coin(c, ...coinAt, COIN * s, p < TOSS ? 0 : .25 * span(p, TOSS, .4), p < TOSS ? .38 : Math.cos(spin) * .92, 1);
  if (taken && p < .4) { // 拿起的一瞬间迸出几道光
    const t = span(p, GRAB, .4), x = cx + spot[0] * s, y = ground + spot[1] * s;
    c.strokeStyle = '#fff3b0'; c.lineWidth = 2 * s; c.lineCap = 'round'; c.globalAlpha = 1 - t; c.beginPath();
    for (const a of [-2.7, -2.1, -1.57, -1, -.4]) { const i = (10 + t * 6) * s, o = (13 + t * 11) * s; c.moveTo(x + Math.cos(a) * i, y + Math.sin(a) * i); c.lineTo(x + Math.cos(a) * o, y + Math.sin(a) * o); }
    c.stroke(); c.globalAlpha = 1;
  }

  inBin(() => {
    const g = c.createLinearGradient(-rx, 0, rx, 0);
    g.addColorStop(0, '#8ba3b6'); g.addColorStop(.28, '#c9d9e3'); g.addColorStop(.6, '#9db3c3'); g.addColorStop(1, '#7189a0');
    c.fillStyle = g; c.strokeStyle = line; c.lineWidth = 2.4 * s;
    c.beginPath(); c.moveTo(-rx, rim); c.lineTo(-rx * .78, -3 * s); c.quadraticCurveTo(0, 5 * s, rx * .78, -3 * s); c.lineTo(rx, rim);
    c.ellipse(0, rim, rx, ry, 0, 0, Math.PI); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(70,92,114,.55)'; c.lineCap = 'round';
    for (const i of [-1, 0, 1]) { c.beginPath(); c.moveTo(i * rx * .5, rim + 16 * s); c.lineTo(i * rx * .42, -9 * s); c.stroke(); }
    c.strokeStyle = '#dfeaf1'; c.lineWidth = 1.6 * s; c.beginPath(); c.ellipse(0, rim + 2.6 * s, rx * .93, ry, 0, .35, Math.PI - .35); c.stroke();
  });

  // 落桶后飘起的 −1
  if (p < .5) {
    c.globalAlpha = Math.min(1, (0.5 - p) * 4); c.fillStyle = pal.ink; c.textAlign = 'center';
    c.font = `600 ${Math.max(17, 15 * s)}px Fredoka, sans-serif`;
    c.fillText('−1', bin.x, ground - bin.h - (12 + (still ? 0 : p * 24)) * s); c.globalAlpha = 1;
  }
}
const SKY_ID = new Map(Object.entries(SKY).map(([k, v]) => [v, k]));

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
  const total = day.total;

  const text = fmt(left), was = $('#count').textContent, same = was.length === text.length;
  $('#count').innerHTML = [...text].map((d, i) => `<i class="${d === ',' ? 'c' : same && was[i] !== d ? 'new' : ''}">${d}</i>`).join('');
  $('#bar').style.setProperty('--left', left / total);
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
    document.body.style.background = pal.ground[1];
    $('meta[name=theme-color]').content = pal.sky[0];
  }
  if (!G || G.mins !== Math.round(total / 60)) layout(); // 夏令时切换日的分钟数不同
  const label = $('#spent');
  label.style.left = Math.min(G.bin.x, W - label.offsetWidth / 2 - 12) + 'px';
  const tag = $('#minute'), edge = parseFloat(label.style.left) - (label.offsetWidth + tag.offsetWidth) / 2 - 6;
  tag.style.left = Math.min(G.cx - 61 * G.s, edge) + 'px';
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
  c.translate(80, 150); c.scale(1.16, 1.16); drawCharacter(c, k.id);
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
