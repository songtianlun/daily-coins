// 所有角色共用一副骨架：脚底中心为原点，y 向上为负，身高约 100。
// 骨头的长度是固定的，手够不着时靠弯腰、移重心和屈膝，四肢不会伸缩。
const HIP = -24, SHOULDER = [13, -52], ARM = [22, 21], LEG = [12.6, 12.6];

// fur: [受光, 本色, 背光]；arm、leg: 从根部到末端的粗细
export const CAST = [
  { id: 'cat',    fur: ['#f8b469', '#e8954a', '#c06a2c'], pale: '#fff3e2', line: '#6b3717', iris: '#a9b944', arm: [7, 5.4, 4.6], leg: [9.5, 6.5, 5], hips: 17 },
  { id: 'duck',   fur: ['#ffffff', '#fbf5e6', '#d8ccb4'], pale: '#ffffff', line: '#77664f', iris: '#3a2a20', arm: [6.4, 5, 3.6], leg: [8, 4, 2.8], hips: 21, foot: '#ee8d27' },
  { id: 'rabbit', fur: ['#dcc6ae', '#c4a88c', '#977a61'], pale: '#fbf4ea', line: '#5d4636', iris: '#54321f', arm: [6.2, 4.8, 4.2], leg: [11, 7, 5], hips: 18.5 },
  { id: 'panda',  fur: ['#ffffff', '#f6f3ec', '#cfcac2'], pale: '#ffffff', line: '#33323a', iris: '#3d2a20', arm: [8.6, 7.4, 6.4], leg: [11, 8.5, 6.5], hips: 21, limb: ['#565561', '#3b3a44', '#26252d'] },
  { id: 'shiba',  fur: ['#e9a765', '#d08643', '#a35d28'], pale: '#fff4e3', line: '#613417', iris: '#4a2a18', arm: [7.4, 5.6, 4.8], leg: [10, 6.8, 5.2], hips: 17.5 },
  { id: 'frog',   fur: ['#a5cf62', '#7bb148', '#4e8433'], pale: '#edf3cd', line: '#2f5424', iris: '#dba93a', arm: [5, 4, 3.2], leg: [9, 5.4, 3.6], hips: 19 },
];

// l 是左手的落点；r 是右手相对躯干直立时的位置，跟着身体一起倾斜。lean：0 站直，1 弯腰到底。
export const REST = { l: [-27, -45], r: [27, -45], lean: 0, twist: 0, crouch: 0, look: [0, 0], blink: false, sway: 0 };

// 两节骨头的反向运动学：side 决定关节朝哪边弯；够不着就停在最远处，不拉长
function bend(from, to, [a, b], side) {
  const dx = to[0] - from[0], dy = to[1] - from[1], far = Math.hypot(dx, dy) || 1;
  const d = Math.min(Math.max(far, 6), (a + b) * .995), ux = dx / far, uy = dy / far;
  const k = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - k * k)) * side;
  return [from, [from[0] + ux * k - uy * h, from[1] + uy * k + ux * h], [from[0] + ux * d, from[1] + uy * d]];
}

export function solve(p) {
  const hip = [-9 * p.lean, HIP + p.crouch], tilt = p.twist - .52 * p.lean, cos = Math.cos(tilt), sin = Math.sin(tilt);
  const at = ([x, y]) => [hip[0] + x * cos - (y - HIP) * sin, hip[1] + x * sin + (y - HIP) * cos];
  const arm = (s, to) => bend(at([s * SHOULDER[0], SHOULDER[1]]), to, ARM, s);
  const leg = s => bend([hip[0] + s * 9, hip[1]], [s * 12, -4], LEG, -s);
  return { hip, tilt, arms: [arm(-1, p.l), arm(1, at(p.r))], legs: [leg(-1), leg(1)] };
}

// 要弯多少腰，左手才刚好够到 (x, y)
export function leanFor(x, y, crouch = 0) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 12; i++) {
    const m = (lo + hi) / 2, s = solve({ ...REST, l: [x, y], lean: m, crouch }).arms[0][0];
    if (Math.hypot(x - s[0], y - s[1]) > (ARM[0] + ARM[1]) * .96) lo = m; else hi = m;
  }
  return hi;
}

export function drawCharacter(c, id, p = REST) {
  const k = CAST.find(x => x.id === id) || CAST[0], [light, base, dark] = k.fur, limbFur = k.limb || k.fur;
  const body = solve(p), LW = 1.7;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  c.lineWidth = LW; c.strokeStyle = k.line;

  const ell = (x, y, rx, ry, rot = 0) => { const q = new Path2D(); q.ellipse(x, y, rx, ry, rot, 0, 7); return q; };
  const fill = (q, color, line = false) => {
    if (typeof q === 'string') q = new Path2D(q);
    c.fillStyle = color; c.fill(q); if (line) c.stroke(q);
  };
  const line = (d, w = LW, color = k.line) => {
    c.lineWidth = w; c.strokeStyle = color; c.stroke(new Path2D(d)); c.lineWidth = LW; c.strokeStyle = k.line;
  };
  const both = f => { f(-1); f(1); };
  const turned = (x, y, a, f) => { c.save(); c.translate(x, y); c.rotate(a); f(); c.restore(); };
  const inside = (q, f) => { c.save(); c.clip(q); f(); c.restore(); };
  // 光从左上来：亮部、本色、右下的暗部
  const round = (x, y, r, [a, b, d] = k.fur) => {
    const g = c.createRadialGradient(x - r * .4, y - r * .5, r * .1, x - r * .1, y - r * .1, r * 1.25);
    g.addColorStop(0, a); g.addColorStop(.5, b); g.addColorStop(1, d); return g;
  };
  const soft = (x, y, rx, ry, color, rot = 0) => turned(x, y, rot, () => { // 边缘化开的色块，像毛色过渡
    c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, color); g.addColorStop(.68, color); g.addColorStop(1, color + '00');
    fill(ell(0, 0, rx, rx), g);
  });
  const hair = (list, color = dark, w = .8) => { // 一小撮一小撮的短毛：[x, y, dx, dy]
    c.globalAlpha = .55;
    line(list.map(([x, y, dx, dy]) => `M${x} ${y}q${dx * .3} ${dy * .7} ${dx} ${dy}`).join(''), w, color);
    c.globalAlpha = 1;
  };

  // 一段段由粗到细的肢体；先描边再填色，关节处就连成一体
  const limb = (pts, w, [a, b, d]) => {
    const parts = [];
    pts.forEach(([x, y], i) => {
      parts.push(ell(x, y, w[i], w[i]));
      if (!i) return;
      const [px, py] = pts[i - 1], t = Math.atan2(y - py, x - px), nx = -Math.sin(t), ny = Math.cos(t), v = w[i - 1], q = new Path2D();
      q.moveTo(px + nx * v, py + ny * v); q.lineTo(x + nx * w[i], y + ny * w[i]);
      q.lineTo(x - nx * w[i], y - ny * w[i]); q.lineTo(px - nx * v, py - ny * v); q.closePath(); parts.push(q);
    });
    c.lineWidth = LW * 2; for (const q of parts) c.stroke(q); c.lineWidth = LW;
    for (const q of parts) fill(q, b);
    const run = (dx, dy, z, color, alpha) => {
      c.globalAlpha = alpha; line(pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x + dx * w[i]} ${y + dy * w[i]}`).join(''), z, color); c.globalAlpha = 1;
    };
    run(.42, .5, w[1] * .55, d, .26); run(-.36, -.42, w[1] * .5, a, .32);
  };
  // 沿着一节骨头画横纹
  const bands = (a, b, w, at) => {
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (const f of at) turned(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, t, () => line(`M-.8 ${-w}Q1.6 ${-w * .3} .4 ${w * .35}`, 1.9, dark));
  };

  const furry = id !== 'duck' && id !== 'frog';

  /* 尾巴（朝右，左边留给小桌），摆动时绕根部转 */
  turned(body.hip[0] + 11, body.hip[1] + 8, p.sway * .1, () => {
    if (id === 'cat') {
      const d = 'M0 0C14 8 30 4 27-12C25-21 28-27 33-31';
      line(d, 9.6); line(d, 9.6 - LW * 2, base); line(d, 2, light);
      line('M14.5 7.500L13.5 1M24.5 2L19-1.500M30.5-10L24-10.500M30-20L23.7-21.5', 2, dark);
      line('M31.5-29.500L33-31', 6, dark);
    }
    if (id === 'shiba') {
      const d = 'M2 0C16 1 25-9 20-20C16-27 7-24 9-17';
      line(d, 13); line(d, 13 - LW * 2, base); line('M8 3C19 1 28-9 23-20', 2.4, k.pale);
      hair([[12, -3, 5, -3], [17, -11, 3, -5], [13, -22, -5, 0]]);
    }
    if (id === 'rabbit') { fill(ell(9, 2, 7.5, 7), round(9, 2, 7, ['#ffffff', '#f7eee2', '#cdb9a5']), true); hair([[8, 6, 4, 2], [11, 1, 4, 0], [8, -2, 3, -3]], '#b9a48f'); }
    if (id === 'duck') for (const [a, l] of [[-.25, 18], [-.55, 21], [-.9, 17]]) turned(4, 0, a, () => fill(ell(l / 2, 0, l / 2 + 2, 4), base, true));
  });

  /* 腿和脚 */
  body.legs.forEach((leg, i) => {
    const s = i ? 1 : -1, [x, y] = leg[2];
    limb(leg, k.leg, id === 'duck' ? [k.foot, k.foot, '#b9601a'] : limbFur);
    if (id === 'duck' || id === 'frog') { // 蹼：三根脚趾之间连着皮
      const web = id === 'duck' ? [k.foot, '#b9601a'] : [base, k.line];
      fill(`M${x - s * 3} ${y - 2}L${x - s * 6} ${y + 4}Q${x - s * 1} ${y + 3} ${x + s * 2} ${y + 5.5}Q${x + s * 6} ${y + 3.5} ${x + s * 12} ${y + 3.5}L${x + s * 3} ${y - 3}Z`, web[0], true);
      line(`M${x} ${y - 1}L${x - s * 4} ${y + 3}M${x} ${y - 1}L${x + s * 2} ${y + 4}M${x + s * 1} ${y - 1}L${x + s * 9} ${y + 2.5}`, 1, web[1]);
    } else {
      const long = id === 'rabbit' ? 10.5 : 8.6, pad = id === 'panda' ? limbFur : [k.pale, k.pale, light];
      fill(ell(x + s * 2, y + .5, long, 4.8), round(x + s * 2, y, long, pad), true);
      line(`M${x - s * 1.5} ${y + 5}v-3M${x + s * 2.5} ${y + 5.2}v-3.200M${x + s * 6.5} ${y + 4.2}v-2.6`, 1.1);
    }
  });

  /* 躯干：窄肩宽胯，绕胯部倾斜 */
  turned(...body.hip, body.tilt, () => {
    c.translate(0, -HIP);
    const h = k.hips, n = id === 'frog' ? 13 : 11;
    const trunk = new Path2D(`M${-n}-60C${-n - 6}-55 ${-h}-42 ${-h}-27C${-h}-14 ${-h * .6}-9 0-9C${h * .6}-9 ${h}-14 ${h}-27C${h}-42 ${n + 6}-55 ${n}-60Z`);
    fill(trunk, round(0, -32, 27), true);
    inside(trunk, () => {
      if (id === 'panda') { // 黑色的肩带连着两只胳膊
        fill('M-30-70H30V-46Q0-37-30-46Z', limbFur[1]);
        hair([[-10, -43, 1, 4], [-4, -42, 0, 4], [3, -42, 0, 4], [9, -43, -1, 4]], limbFur[1], 1.4);
      } else if (id !== 'duck') soft(0, -29, h * .74, 25, k.pale);
      if (id === 'cat') both(s => line([-41, -33, -25].map(y => `M${s * 19} ${y}Q${s * 14} ${y + 1} ${s * 11.5} ${y + 4}`).join(''), 2.2, dark));
      if (id === 'frog') both(s => { for (const [x, y, r] of [[15, -38, 2.2], [17, -27, 2.8], [14, -17, 1.8]]) fill(ell(s * x, y, r, r * .8), dark + '99'); });
      if (id === 'duck') line([-44, -36, -28, -20].map((y, i) => [-12, -4, 4, 12].map(x => `M${x + (i % 2) * 4 - 5} ${y}q3 3.5 6 0`).join('')).join(''), 1, '#ddd0b8');
      if (furry) hair([[-5, -44, 1, 5], [0, -42, 0, 5], [5, -44, -1, 5], [-8, -34, 1, 5], [-2, -32, 1, 5], [4, -33, 0, 5], [9, -35, -1, 5], [-5, -22, 1, 4], [2, -21, 0, 4], [7, -23, -1, 4]], id === 'panda' ? '#b9b3a9' : '#d6b48f');
      c.globalAlpha = .3; soft(0, -52, 17, 7, limbFur[2]); c.globalAlpha = 1; // 下巴投在胸口的影子
    });
  });

  /* 手臂 */
  body.arms.forEach((arm, i) => {
    const s = i ? 1 : -1, [root, elbow, hand] = arm, w = k.arm;
    const t = Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]);
    if (id === 'duck') { // 翅膀：飞羽从前臂和翼尖展开
      const feather = (x, y, a, l) => turned(x, y, a, () => { fill(ell(l / 2, 0, l / 2, 2.7), base, true); line(`M2 0H${l - 3}`, .7, '#cdbfa4'); });
      for (let j = 0; j < 5; j++) { const f = j / 5; feather(elbow[0] + (hand[0] - elbow[0]) * f, elbow[1] + (hand[1] - elbow[1]) * f, t + s * (1.75 - j * .2), 13 + j * .6); }
      for (let j = 3; j >= 0; j--) feather(hand[0] - Math.cos(t) * 3, hand[1] - Math.sin(t) * 3, t + s * j * .28, 12 + (j % 3));
      limb(arm, w, k.fur);
    } else {
      limb(arm, w, limbFur);
      if (id === 'cat') { bands(root, elbow, w[1], [.5]); bands(elbow, hand, w[2], [.4, .68]); }
      if (id === 'frog') bands(root, elbow, w[1] * .6, [.6]);
      if (id === 'frog') turned(...hand, t, () => { // 细长的手指，末端有吸盘
        for (const a of [-.75, -.25, .25, .75]) turned(0, 0, a, () => {
          line('M0 0H7.5', 4.4); line('M0 0H7.5', 2, base); fill(ell(8, 0, 2.3, 2.3), light, true);
        });
        fill(ell(0, 0, 3.6, 3.4), base);
      });
      else turned(...hand, t, () => {
        const r = w[2] + 1, pad = id === 'panda' ? limbFur : [k.pale, k.pale, light];
        fill(ell(1, 0, r + 1, r), round(1, 0, r + 1, pad), true);
        line(`M${r + 1.4} ${-r * .34}h-2.800M${r + 1.4} ${r * .34}h-2.8`, 1.1);
      });
    }
    // 肩膀融进身体，不留一圈接缝
    const [x, y] = root, g = c.createRadialGradient(x - s * 2, y, 2, x - s * 2, y, w[0] + 3.5);
    g.addColorStop(0, limbFur[1]); g.addColorStop(.7, limbFur[1]); g.addColorStop(1, limbFur[1] + '00');
    inside(ell(x - s * 1.6, y, w[0] + .6, w[0] + .8), () => fill(ell(x - s * 2, y, w[0] + 4, w[0] + 4), g));
  });
  /* 头画在肩膀前面，比身体转得少一些 */
  turned(...body.hip, body.tilt, () => {
    c.translate(0, -HIP);
    const hy = id === 'frog' ? -66 : id === 'duck' ? -76 : -70;
    if (id === 'duck') { fill('M-11-55C-7-60-8-66-8-74H8C8-66 7-60 11-55Z', round(0, -64, 14)); line('M-12-56C-7-60-8-66-8-72M12-56C7-60 8-66 8-72'); }
    turned(0, hy, -body.tilt * .55 + p.look[0] * .05, () => head());
  });
  c.restore();

  /* ---------- 头部，原点在头的中心 ---------- */
  function eye(x, y, rx, ry, pupil, tiltEye = 0) {
    const s = Math.sign(x), [lx, ly] = p.look;
    turned(x, y, s * tiltEye, () => {
      if (p.blink) { line(`M${-rx} 0Q0 ${ry * .8} ${rx} 0`, 1.6, id === 'panda' ? '#a5a1ab' : k.line); return; }
      const q = new Path2D(`M${-rx} 0Q${-rx * .5} ${-ry * 1.15} 0 ${-ry}Q${rx * .6} ${-ry} ${rx} 0Q${rx * .5} ${ry} 0 ${ry}Q${-rx * .6} ${ry} ${-rx} 0Z`);
      fill(q, k.iris);
      inside(q, () => {
        const ox = lx * rx * .26, oy = ly * ry * .22;
        fill(ell(ox, oy + ry * .5, rx * .8, ry * .6), 'rgba(255,240,190,.28)');
        fill(ell(ox, oy, pupil[0], pupil[1]), '#1b1210');
        fill(ell(0, -ry * 1.1, rx, ry * .5), 'rgba(30,14,6,.35)');
        fill(ell(ox - rx * .28, oy - ry * .36, rx * .24, rx * .24), '#fff');
        fill(ell(ox + rx * .3, oy + ry * .34, rx * .11, rx * .11), 'rgba(255,255,255,.7)');
      });
      line(`M${-rx} 0Q${-rx * .5} ${-ry * 1.15} 0 ${-ry}Q${rx * .6} ${-ry} ${rx} 0`, 1.5, '#2b1a12');
      line(`M${-rx} 0Q${-rx * .6} ${ry} 0 ${ry}Q${rx * .5} ${ry} ${rx} 0`, .8, '#2b1a12');
    });
  }
  // 鼻子、人中和嘴
  function snout(y, w, color, drop = 3) {
    fill(`M${-w} ${y - w * .5}Q0 ${y - w * 1.1} ${w} ${y - w * .5}Q${w * .8} ${y + w * .4} 0 ${y + w * .7}Q${-w * .8} ${y + w * .4} ${-w} ${y - w * .5}Z`, color);
    fill(ell(-w * .25, y - w * .42, w * .32, w * .14), 'rgba(255,255,255,.45)');
    const m = y + w * .7 + drop;
    line(`M0 ${y + w * .7}V${m}M0 ${m}Q-2 ${m + 2.6}-6 ${m + 1}M0 ${m}Q2 ${m + 2.6} 6 ${m + 1}`, 1.2);
  }
  function whiskers(y, len) {
    c.globalAlpha = .8;
    both(s => line(`M${s * 8} ${y}Q${s * 16} ${y - 2} ${s * len} ${y - 4}M${s * 8} ${y + 1.5}Q${s * 17} ${y + 1} ${s * (len + 1)} ${y + 1}M${s * 8} ${y + 3}Q${s * 16} ${y + 4} ${s * (len - 1)} ${y + 6}`, .7, id === 'rabbit' ? '#7a6250' : '#fffaf0'));
    c.globalAlpha = 1;
  }

  function head() {
    if (id === 'cat') {
      both(s => {
        fill(`M${s * 20}-4C${s * 22}-16 ${s * 21}-26 ${s * 18.5}-32Q${s * 11}-27 ${s * 4}-15Z`, s < 0 ? base : dark, true);
        fill(`M${s * 17.5}-11C${s * 19}-18 ${s * 18.5}-23 ${s * 17.3}-27Q${s * 12}-22 ${s * 9}-14Z`, '#e8a693');
        hair([[s * 9, -12, s * 4, -8], [s * 11, -11, s * 4, -8], [s * 13, -10, s * 3, -7]], '#fff1dd', 1.1);
      });
      const q = new Path2D('M0-17.500C10-18 19-12 21-2L24 5L19.5 6C16 13 9 17 0 17C-9 17-16 13-19.5 6L-24 5L-21-2C-19-12-10-18 0-17.500Z');
      fill(q, round(0, 0, 21), true);
      inside(q, () => {
        soft(0, 13, 13, 9, k.pale); both(s => soft(s * 9, -5, 6, 3, '#ffd9a6'));
        line('M-7-8L-5-14L-2.5-9M7-8L5-14L2.5-9M0-18V-10M-5-19V-15M5-19V-15', 1.9, dark); // 虎斑猫额头的 M
        both(s => line(`M${s * 15} 1Q${s * 19} 1 ${s * 24} -1M${s * 15} 6Q${s * 19} 7 ${s * 23} 5`, 1.8, dark));
      });
      both(s => eye(s * 9, -1, 5, 4.5, [1.9, 3.6], -.16));
      both(s => fill(ell(s * 4, 9.5, 5.2, 4), k.pale));
      snout(6, 2.8, '#d9786f', 1.6); whiskers(9, 29);
      both(s => { for (const [x, y] of [[4, 8.5], [6.5, 9.5], [4.6, 11]]) fill(ell(s * x, y, .45, .45), '#a87c5e'); });
    }

    if (id === 'shiba') {
      both(s => {
        fill(`M${s * 20}-6C${s * 21}-16 ${s * 20}-24 ${s * 17}-30Q${s * 10}-25 ${s * 4}-15Z`, s < 0 ? base : dark, true);
        fill(`M${s * 16.5}-12C${s * 17.5}-18 ${s * 17}-22 ${s * 16}-25Q${s * 12}-21 ${s * 9}-14Z`, '#f0cfae');
        hair([[s * 10, -12, s * 3, -7], [s * 12, -11, s * 3, -7]], '#a35d28');
      });
      const q = new Path2D('M0-17C10-18 18-13 20-5C22 0 25 5 22 9L18 11C13 17 7 19 0 19C-7 19-13 17-18 11L-22 9C-25 5-22 0-20-5C-18-13-10-18 0-17Z');
      fill(q, round(0, 0, 21), true);
      inside(q, () => {
        both(s => { soft(s * 15, 9, 9, 9, k.pale, s * -.4); soft(s * 7.5, -9, 3.6, 2.3, k.pale, s * -.3); });
        soft(0, 13, 13, 10, k.pale);
      });
      hair([[-18, 8, -2, 4], [-14, 12, -1, 4], [18, 8, 2, 4], [14, 12, 1, 4]], '#cfa57c');
      both(s => eye(s * 8.6, -1.5, 3.9, 3.2, [2.3, 2.6], -.3));
      fill(ell(0, 9, 8, 6.6), round(0, 8, 9, ['#fffaf1', '#fff1dc', '#e5c7a2'])); // 往前突的吻部
      snout(5.5, 3.6, '#2a1d1a', 2);
      fill('M-2.6 13Q0 17.5 2.6 13Q0 13.8-2.6 13Z', '#d9706c');
    }

    if (id === 'rabbit') {
      both(s => turned(s * 7, -12, s * .16 + p.sway * .05, () => {
        fill('M-4 2C-8-10-7-30 0-37C7-30 8-10 4 2Z', round(0, -18, 20), true);
        fill('M-2 0C-4.5-11-4-26 0-31C4-26 4.5-11 2 0Z', '#dfa596');
        line('M-1-4Q-2-14 0-25', .7, '#c07f72');
      }));
      const q = new Path2D('M0-17C9-17 15-11 17-3C19 3 19 9 14 13C10 17 5 18 0 18C-5 18-10 17-14 13C-19 9-19 3-17-3C-15-11-9-17 0-17Z');
      fill(q, round(0, 0, 20), true);
      inside(q, () => { soft(0, 15, 11, 8, k.pale); both(s => soft(s * 11, -3, 7.5, 7, '#ecdcc8')); });
      hair([[-3, -13, 0, 4], [2, -14, 0, 4], [0, -8, 0, 4], [-14, 7, -1, 4], [14, 7, 1, 4], [-11, 10, 0, 4], [11, 10, 0, 4]]);
      both(s => eye(s * 11, -3, 4.3, 4.7, [3.1, 3.6]));
      both(s => fill(ell(s * 3.8, 9.5, 4.8, 4.2), k.pale));
      snout(6, 2.3, '#cf8a80', 2); whiskers(9, 24);
      fill('M-1.7 11.800H1.700V14.500Q0 15.2-1.7 14.500Z', '#fff'); line('M-1.7 12V14.500H1.700V12M0 12V14.5', .6);
    }

    if (id === 'panda') {
      both(s => fill(ell(s * 17, -15, 7.6, 7.4), round(s * 17, -15, 8, limbFur), true));
      const q = new Path2D('M0-19C13-19 22-11 24 0C25 11 15 18 0 18C-15 18-25 11-24 0C-22-11-13-19 0-19Z');
      fill(q, round(0, 0, 25), true);
      both(s => soft(s * 10, 0, 7.6, 6, limbFur[1], s * .75)); // 眼圈往外下方垂
      both(s => { c.globalAlpha = .9; fill(ell(s * 9, -1, 4, 3.8), '#17161b'); c.globalAlpha = 1; eye(s * 9, -1, 3.3, 3.2, [2.1, 2.3]); });
      fill(ell(0, 9.5, 8.5, 6.4), round(0, 8, 10, ['#ffffff', '#faf7f1', '#ddd7cd']));
      snout(6.5, 3.6, '#25232a', 2);
      hair([[-19, 7, -1, 4], [-15, 11, 0, 3], [19, 7, 1, 4], [15, 11, 0, 3], [-4, -15, 0, 4], [3, -15, 0, 4]], '#b9b3a9');
    }

    if (id === 'duck') {
      const q = new Path2D('M0-15C9-15 14-9 14-1C14 7 9 12 0 12C-9 12-14 7-14-1C-14-9-9-15 0-15Z');
      fill(q, round(0, -2, 15), true);
      hair([[-3, -13, -1, 4], [2, -14, 0, 4], [-10, 3, -1, 4], [10, 3, 1, 4]], '#d5c8af');
      both(s => eye(s * 8.6, -4, 2.8, 3, [2.2, 2.4]));
      // 扁而宽的喙：下喙、上喙、鼻孔
      fill('M-8 7Q0 14 8 7Q6 13 0 13.500Q-6 13-8 7Z', '#c96a18', true);
      fill('M0-3C4-3 5 1 9 4C13 7 10 10 0 10C-10 10-13 7-9 4C-5 1-4-3 0-3Z', round(-1, 3, 11, ['#ffc25a', '#f39a2c', '#cf6e16']), true);
      both(s => fill(ell(s * 2.4, 2, .7, 1.2, s * .4), '#8a4410'));
    }

    if (id === 'frog') {
      both(s => fill(ell(s * 13, -11, 8, 8), round(s * 13, -11, 9), true));
      const q = new Path2D('M0-12C12-13 22-8 25 1C27 9 15 15 0 15C-15 15-27 9-25 1C-22-8-12-13 0-12Z');
      fill(q, round(0, -1, 25), true);
      inside(q, () => {
        soft(0, 14, 23, 9, k.pale);
        for (const [x, y, r] of [[-5, -7, 1.7], [4, -9, 2.1], [0, -3, 1.3], [-19, -1, 1.6], [19, -2, 1.8]]) fill(ell(x, y, r, r * .75), dark + '88');
      });
      both(s => fill(ell(s * 13, -9, 7.2, 7), base)); // 眼泡和头顶连成一片
      both(s => eye(s * 13, -12, 5.6, 5.2, [3.7, 2.1]));
      line('M-22 3C-14 9-6 10 0 10C6 10 14 9 22 3', 1.5);
      both(s => fill(ell(s * 2.6, -1, .8, .6), k.line));
    }
  }
}
