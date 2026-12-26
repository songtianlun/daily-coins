// 所有角色共用一副骨架：脚底中心为原点，y 向上为负，身高约 90，头占一多半。
// 骨头的长度是固定的，手够不着时靠挪步和探身，四肢不会伸缩。
const HIP = -14, SHOULDER = [14, -33], ARM = [15, 14], LEG = [8, 7];

export const CAST = [
  { id: 'cat',    fur: '#fbad5c', pale: '#fff1dc', line: '#6f3d1f', mark: '#e5853a' },
  { id: 'duck',   fur: '#ffe88c', pale: '#fff7d2', line: '#7d5a24', mark: '#f8cf5c', foot: '#f79a3c' },
  { id: 'rabbit', fur: '#fff3ec', pale: '#ffffff', line: '#7d5550', mark: '#f7b6b8' },
  { id: 'panda',  fur: '#ffffff', pale: '#ffffff', line: '#3c3a46', mark: '#4a4856', limb: '#4a4856' },
  { id: 'shiba',  fur: '#eda25c', pale: '#fff5e6', line: '#6b3d20', mark: '#d17f3b' },
  { id: 'frog',   fur: '#a5d86e', pale: '#f0f9cf', line: '#3f6630', mark: '#7fba4c' },
];

// l 是左手的落点；r 是右手相对躯干直立时的位置，跟着身体走。lean：0 站直，1 探身到底。
// tuck 是左右手各自收回的程度：1 时肘部朝外、小手搭在肚子上，0 时完全按 l、r 去够。
// hop 离地高度，squash 头和身体压扁的程度，ear 耳朵甩动，mood：'' | 'happy' | 'open'
export const REST = { l: [-25, -8], r: [25, -8], tuck: [1, 1], lean: 0, twist: 0, hop: 0, squash: 0, ear: 0, nod: 0, look: [0, 0], blink: false, mood: '', sway: 0 };

// 两节骨头的反向运动学：side 决定关节朝哪边弯；够不着就停在最远处，不拉长
function bend(from, to, [a, b], side) {
  const dx = to[0] - from[0], dy = to[1] - from[1], far = Math.hypot(dx, dy) || 1;
  const d = Math.min(Math.max(far, 6), (a + b) * .995), ux = dx / far, uy = dy / far;
  const k = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - k * k)) * side;
  return [from, [from[0] + ux * k - uy * h, from[1] + uy * k + ux * h], [from[0] + ux * d, from[1] + uy * d]];
}

const TUMMY = [10.5, -18];
// 从垂直向下量起、朝身体外侧为正的角度：手臂收放总是从下方绕过去，不会穿过脸
const swing = (s, a, b) => Math.atan2(s * (b[0] - a[0]), b[1] - a[1]);

export function solve(p) {
  const L = p.lean, hip = [-22 * L, HIP - p.hop], tilt = p.twist - .3 * L, cos = Math.cos(tilt), sin = Math.sin(tilt);
  const at = ([x, y]) => [hip[0] + x * cos - (y - HIP) * sin, hip[1] + x * sin + (y - HIP) * cos];
  const arm = (s, to, tuck) => {
    const root = at([s * SHOULDER[0], SHOULDER[1]]), out = bend(root, to, ARM, s);
    if (!tuck) return out;
    const rest = bend(root, at([s * TUMMY[0], TUMMY[1]]), ARM, -s);
    let from = root;
    return [root, ...ARM.map((len, i) => { // 混合的是关节角度，骨头长度不变
      const a = swing(s, out[i], out[i + 1]), t = a + (swing(s, rest[i], rest[i + 1]) - a) * tuck;
      return from = [from[0] + s * Math.sin(t) * len, from[1] + Math.cos(t) * len];
    })];
  };
  const step = 10 * L * (1 - L); // 挪步时靠外的脚先抬起来
  const leg = (s, x, y) => bend([hip[0] + s * 8, hip[1]], [x, y - p.hop], LEG, -s);
  return { hip, tilt, arms: [arm(-1, p.l, p.tuck[0]), arm(1, at(p.r), p.tuck[1])], legs: [leg(-1, -10 - 21 * L, -4 - step), leg(1, 10 - 17 * L, -4)] };
}

// 要探多少身，左手才刚好够到 (x, y)
export function leanFor(x, y) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 12; i++) {
    const m = (lo + hi) / 2, s = solve({ ...REST, l: [x, y], tuck: [0, 0], lean: m }).arms[0][0];
    if (Math.hypot(x - s[0], y - s[1]) > (ARM[0] + ARM[1]) * .96) lo = m; else hi = m;
  }
  return hi;
}

export function drawCharacter(c, id, p = REST) {
  const k = CAST.find(x => x.id === id) || CAST[0], limb = k.limb || k.fur, LW = 2;
  const body = solve(p);
  c.save();
  c.lineJoin = c.lineCap = 'round';
  c.lineWidth = LW; c.strokeStyle = k.line;

  const shape = d => typeof d === 'string' ? new Path2D(d) : d;
  const ell = (x, y, rx, ry, rot = 0) => { const q = new Path2D(); q.ellipse(x, y, rx, ry, rot, 0, 7); return q; };
  const fill = (d, color, line = false) => { const q = shape(d); c.fillStyle = color; c.fill(q); if (line) c.stroke(q); };
  const line = (d, w = LW, color = k.line) => { c.lineWidth = w; c.strokeStyle = color; c.stroke(shape(d)); c.lineWidth = LW; c.strokeStyle = k.line; };
  const both = f => { f(-1); f(1); };
  const turned = (x, y, a, f) => { c.save(); c.translate(x, y); c.rotate(a); f(); c.restore(); };
  const inside = (q, f) => { c.save(); c.clip(q); f(); c.restore(); };
  const tube = (d, w, color) => { line(d, w); line(d, w - LW * 2, color); };
  // 右下一弯柔和的暗面
  const shade = (q, dx, dy) => inside(q, () => {
    const o = new Path2D(); o.rect(-80, -80, 160, 160);
    const m = new Path2D(); m.addPath(q, new DOMMatrix([1, 0, 0, 1, dx, dy])); o.addPath(m);
    c.fillStyle = 'rgba(150,60,70,.12)'; c.fill(o, 'evenodd');
  });
  // 压扁时变宽、拉长时变窄，只作用在头和身体上
  const squashed = (y, f) => { c.save(); c.translate(0, y); c.scale(1 + p.squash * .7, 1 - p.squash); c.translate(0, -y); f(); c.restore(); };

  /* 尾巴（朝右，左边留给小桌），绕根部甩动 */
  turned(body.hip[0] + 12, body.hip[1] + 4, p.sway * .16, () => {
    if (id === 'cat') { tube('M0 0C14 5 25 0 22-11C20-18 23-23 28-23', 10, k.fur); line('M27-23L28-23', 6, k.pale); }
    if (id === 'shiba') { tube('M0 0C15 2 23-8 17-16C12-21 5-17 9-12', 12, k.fur); line('M13-1C19-4 20-10 17-14', 2.6, k.pale); }
    if (id === 'rabbit') fill(ell(7, 1, 7.5, 7), k.pale, true);
    if (id === 'duck') fill('M0-6Q10-6 17-14Q19-3 11 4Q5 8-2 5Z', k.fur, true);
    if (id === 'panda') fill(ell(4, 3, 5, 5), k.fur, true);
  });

  /* 腿和脚 */
  body.legs.forEach(([a, b, [x, y]], i) => {
    const s = i ? 1 : -1;
    tube(`M${a}L${b}L${x} ${y}`, id === 'duck' ? 7 : 12, k.foot || limb);
    if (id === 'duck') fill(`M${x - s * 5} ${y + 3}Q${x - s * 3} ${y - 3} ${x + s * 1} ${y - 3}Q${x + s * 8} ${y - 1} ${x + s * 9} ${y + 3}Q${x + s * 2} ${y + 6} ${x - s * 5} ${y + 3}Z`, k.foot, true);
    else fill(ell(x + s * 1.5, y + .5, id === 'rabbit' ? 9.5 : 8, 4.8), k.limb || (id === 'frog' ? k.fur : k.pale), true);
  });

  /* 圆滚滚的身体 */
  turned(...body.hip, body.tilt, () => {
    c.translate(0, -HIP);
    squashed(-6, () => {
      const q = new Path2D('M0-44C12-44 16-37 18-26C21-12 14-5 0-5C-14-5-21-12-18-26C-16-37-12-44 0-44Z');
      fill(q, k.fur);
      inside(q, () => {
        if (id === 'panda') fill('M-30-50H30V-30Q0-23-30-30Z', limb);
        else fill(ell(0, -16, 12, 13), k.pale);
      });
      shade(q, -3, -2.5); c.stroke(q);
    });
  });

  /* 大脑袋 */
  turned(...body.hip, body.tilt, () => {
    c.translate(0, -HIP);
    turned(0, -40, -body.tilt * .35 + p.nod + p.look[0] * .035, () => squashed(0, () => { c.translate(0, -23); head(); }));
  });

  /* 手臂在最前面，手里的金币不会被脸挡住 */
  body.arms.forEach(([a, b, h], i) => {
    const s = i ? 1 : -1, t = Math.atan2(h[1] - b[1], h[0] - b[0]), q = new Path2D();
    q.moveTo(...a); q.arcTo(...b, ...h, 9); q.lineTo(...h); // 关节处圆滑过渡
    if (id === 'frog') turned(...h, t, () => { for (const j of [-.8, 0, .8]) fill(ell(1 + Math.cos(j) * 4, Math.sin(j) * 6, 2.5, 2.5), k.fur, true); });
    tube(q, 12, limb);
    if (id !== 'duck' && id !== 'frog' && id !== 'panda') { // 白手套
      turned(...h, t, () => { fill('M-1.5-4C1-2.5 1 2.5-1.5 4L0 4A4 4 0 0 0 0-4Z', k.pale); });
    }
    // 肩膀融进身体，不留一圈接缝
    inside(ell(a[0] - s * 1.8, a[1] + .6, 6.6, 6.2), () => line(`M${a}L${a[0] + (b[0] - a[0]) * .3} ${a[1] + (b[1] - a[1]) * .3}`, 13, limb));
  });
  c.restore();

  /* ---------- 头部，原点在头的中心 ---------- */
  function face({ x = 13.5, y = 3, r = 4.7, ring } = {}) {
    const [lx, ly] = p.look, ink = '#3a2420';
    both(s => {
      const ex = s * x;
      if (p.mood === 'happy') return line(`M${ex - 4.5} ${y + 1.5}Q${ex} ${y - 5.5} ${ex + 4.5} ${y + 1.5}`, 2.4, ring || ink);
      if (p.blink) return line(`M${ex - 4.5} ${y}Q${ex} ${y + 3.5} ${ex + 4.5} ${y}`, 2.4, ring || ink);
      const gx = ex + lx * 1.7, gy = y + ly * 1.7;
      if (ring) fill(ell(gx, gy, r + 1, r * 1.12 + 1), ring);
      fill(ell(gx, gy, r, r * 1.14), ink);
      fill(ell(gx + lx * .5, gy + r * .55, r * .62, r * .4), 'rgba(190,120,90,.55)');
      fill(ell(gx - r * .3, gy - r * .42, r * .38, r * .4), '#fff');
      fill(ell(gx + r * .38, gy + r * .36, r * .17, r * .17), '#fff');
    });
    both(s => fill(ell(s * (x + 7.5 + (ring ? 3 : 0)), y + 7.5 + (ring ? 3 : 0), 4.6, 2.9), 'rgba(255,120,120,.38)'));
  }
  function mouth(y, w = 4) {
    if (p.mood === 'open') {
      const q = new Path2D(`M${-w} ${y}Q0 ${y + 1.5} ${w} ${y}Q${w * .9} ${y + 6.5} 0 ${y + 6.5}Q${-w * .9} ${y + 6.5}${-w} ${y}Z`);
      fill(q, '#9c3b40'); inside(q, () => fill(ell(0, y + 6.5, 3, 2.6), '#ff9a94')); line(q, 1.5);
    } else line(`M${-w - .5} ${y}Q${-w / 2} ${y + 3.2} 0 ${y}Q${w / 2} ${y + 3.2} ${w + .5} ${y}`, 1.7);
  }
  function nose(y, w, color) { fill(`M${-w} ${y - w * .4}Q0 ${y - w * .9} ${w} ${y - w * .4}Q${w * .7} ${y + w * .6} 0 ${y + w * .75}Q${-w * .7} ${y + w * .6} ${-w} ${y - w * .4}Z`, color); }

  function head() {
    // 腮帮子鼓鼓的圆脸
    const q = new Path2D(id === 'frog'
      ? 'M0-19C18-19 32-9 32 5C32 18 18 24 0 24C-18 24-32 18-32 5C-32-9-18-19 0-19Z'
      : id === 'duck' ? 'M0-24C16-24 27-13 27 2C27 17 16 24 0 24C-16 24-27 17-27 2C-27-13-16-24 0-24Z'
      : 'M0-24C17-24 27-16 30-2C33 14 21 24 0 24C-21 24-33 14-30-2C-27-16-17-24 0-24Z');
    const ear = (s, x, y, f) => turned(s * x, y, p.ear + s * Math.abs(p.ear) * .25, () => { c.scale(s, 1); f(); });

    if (id === 'cat' || id === 'shiba') both(s => ear(s, 18, -14, () => {
      if (id === 'cat') { fill('M-13-3L1-20Q5-23.5 7-18.5L11 9Z', k.fur, true); fill('M-5-3L3-14.5L6.5 3Z', '#ffb9b0'); }
      else { fill('M-12-4L0-17Q4-20 6.5-15.5L10 7Z', k.fur, true); fill('M-5-4L2.5-12L6 2Z', k.pale); }
    }));
    if (id === 'rabbit') both(s => ear(s, 10, -19, () => turned(0, 0, .16, () => {
      fill('M-7 4C-10-14-8-33 0-34C8-33 10-14 7 4Z', k.fur, true); fill('M-3 2C-5-12-4-27 0-28C4-27 5-12 3 2Z', k.mark);
    })));
    if (id === 'panda') both(s => ear(s, 22, -17, () => fill(ell(0, 0, 9.5, 9.5), k.mark, true)));
    if (id === 'duck') turned(0, -22, p.ear, () => fill('M-4 3Q-10-8-3-11Q-1-7 1-8Q3-13 8-9Q9-3 4 3Z', k.fur, true));
    if (id === 'frog') both(s => fill(ell(s * 16, -17, 11, 11), k.fur, true));

    fill(q, k.fur, id !== 'frog');
    inside(q, () => {
      if (id === 'cat') {
        fill(ell(0, 17, 15, 11), k.pale);
        line('M0-26V-15M-8-26L-7-17.500M8-26L7-17.5', 3.4, k.mark);
        both(s => line(`M${s * 33} 3L${s * 26} 4M${s * 33} 10L${s * 26} 9.5`, 2.8, k.mark));
      }
      if (id === 'shiba') {
        both(s => { fill(ell(s * 19, 17, 16, 13, s * -.5), k.pale); fill(ell(s * 11, -8.5, 3.8, 2.6, s * -.25), k.pale); });
        fill(ell(0, 14, 11, 12), k.pale);
      }
      if (id === 'rabbit') fill(ell(0, 18, 13, 9), k.pale);
      if (id === 'frog') { fill(ell(0, 25, 27, 13), k.pale); for (const [x, y, r] of [[-4, -12, 1.8], [4, -10, 2.4], [0, -5, 1.4]]) fill(ell(x, y, r, r * .8), k.mark); }
      if (id === 'panda') both(s => fill(ell(s * 13.5, 4, 8.6, 9.6, s * .55), k.mark));
    });
    shade(q, -3.5, -3);
    if (id === 'frog') { // 眼泡和头顶连成一片，只描外轮廓
      c.save(); const out = new Path2D(); out.rect(-60, -60, 120, 120); out.addPath(ell(-16, -17, 10, 10)); out.addPath(ell(16, -17, 10, 10));
      c.clip(out, 'evenodd'); c.stroke(q); c.restore();
      both(s => fill(ell(s * 16, -15, 9.6, 9.2), k.fur));
    } else c.stroke(q);

    if (id === 'cat') {
      face(); nose(8.5, 2.6, '#f0838a'); mouth(11.5);
      both(s => line(`M${s * 27} 7L${s * 37} 5M${s * 27} 11.500L${s * 37} 13`, 1.3));
    }
    if (id === 'shiba') { face({ x: 12.5, r: 4.2 }); nose(8, 3.4, '#3a2420'); mouth(11.8); }
    if (id === 'rabbit') { face({ x: 14 }); nose(8.5, 2.2, '#f0838a'); mouth(11, 3); }
    if (id === 'panda') { face({ x: 12.5, r: 4.1, ring: '#fff' }); nose(9, 3, '#3a2420'); mouth(12, 3.4); }
    if (id === 'duck') {
      face({ x: 13, y: 0, r: 4.3 });
      if (p.mood === 'open') fill('M-7 9Q0 20 7 9Z', '#d9662f', true);
      fill('M0 3.500C5 3.5 6 6 9.5 8.500C11 11.5 6 13 0 13C-6 13-11 11.5-9.5 8.500C-6 6-5 3.5 0 3.500Z', '#ffa544', true);
      both(s => fill(ell(s * 2, 7, .7, .9), '#b8601c'));
    }
    if (id === 'frog') {
      const [lx, ly] = p.look;
      both(s => {
        const x = s * 16, y = -17;
        if (p.mood === 'happy') return line(`M${x - 5} ${y + 2}Q${x} ${y - 6} ${x + 5} ${y + 2}`, 2.4);
        if (p.blink) return line(`M${x - 5} ${y}Q${x} ${y + 4} ${x + 5} ${y}`, 2.4);
        fill(ell(x, y, 7.4, 7.4), '#fff'); const gx = x + lx * 2, gy = y + ly * 2;
        fill(ell(gx, gy, 4.9, 5.2), '#2e2a20'); fill(ell(gx - 1.6, gy - 2, 1.8, 1.9), '#fff'); fill(ell(gx + 1.8, gy + 1.8, .8, .8), '#fff');
      });
      both(s => fill(ell(s * 21, 6, 5, 3), 'rgba(255,120,120,.38)'));
      if (p.mood === 'open') mouth(3, 6); else line('M-11 4Q0 12.5 11 4', 2);
    }
  }
}
