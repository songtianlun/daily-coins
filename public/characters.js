// 所有角色共用一副骨架：脚底中心为原点，y 向上为负，身高约 100。
const LINE = '#4a2f22';

export const CAST = [
  { id: 'cat',    fur: '#f6a04d', belly: '#ffe9cf', foot: '#ffe9cf' },
  { id: 'duck',   fur: '#fff6da', belly: '#fffdf4', foot: '#f28a1e' },
  { id: 'rabbit', fur: '#f7d3da', belly: '#fff4f5', foot: '#fff4f5' },
  { id: 'panda',  fur: '#ffffff', belly: '#ffffff', foot: '#3b3b46', limb: '#3b3b46' },
  { id: 'shiba',  fur: '#d9833f', belly: '#fff1dc', foot: '#fff1dc' },
  { id: 'frog',   fur: '#86c95a', belly: '#e3f5c4', foot: '#6bb043' },
];

export const REST = { l: [-31, -16], r: [31, -16], squash: 0, look: [0, 0], blink: false, sway: 0 };

export function drawCharacter(c, id, p = REST) {
  const k = CAST.find(x => x.id === id) || CAST[0];
  const limb = k.limb || k.fur;
  c.save();
  c.scale(1 + p.squash * .5, 1 - p.squash);
  c.lineJoin = c.lineCap = 'round';
  c.lineWidth = 2.4;
  c.strokeStyle = LINE;

  const el = (x, y, rx, ry, fill, rot = 0, line = true) => {
    c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7);
    c.fillStyle = fill; c.fill(); if (line) c.stroke();
  };
  const path = (d, fill, line = true) => {
    const q = new Path2D(d);
    if (fill) { c.fillStyle = fill; c.fill(q); }
    if (line) c.stroke(q);
  };
  const tube = (w, color, trace) => {
    c.beginPath(); trace();
    c.lineWidth = w; c.strokeStyle = LINE; c.stroke();
    c.lineWidth = w - 4.8; c.strokeStyle = color; c.stroke();
    c.lineWidth = 2.4; c.strokeStyle = LINE;
  };
  const both = f => { f(-1); f(1); };
  const turned = (x, y, a, f) => { c.save(); c.translate(x, y); c.rotate(a); f(); c.restore(); };

  // 右下的一弯暗面
  const shade = (x, y, rx, ry) => {
    c.save(); c.beginPath(); c.ellipse(x, y, rx - 1, ry - 1, 0, 0, 7); c.clip();
    c.beginPath(); c.rect(x - 60, y - 60, 120, 120); c.ellipse(x - rx * .1, y - ry * .16, rx, ry, 0, 0, 7);
    c.fillStyle = 'rgba(120,45,60,.15)'; c.fill('evenodd'); c.restore();
  };

  // 尾巴（朝右，左边留给小桌）
  c.save(); c.scale(-1, 1);
  if (id === 'cat') tube(12, k.fur, () => { c.moveTo(-14, -9); c.bezierCurveTo(-36, -2, -44, -14 + p.sway * 6, -36 + p.sway * 5, -30); });
  if (id === 'shiba') tube(15, k.fur, () => { c.moveTo(-18, -14); c.bezierCurveTo(-36, -14, -40, -32, -28 + p.sway * 3, -34); });
  if (id === 'duck') path('M-18-20Q-34-22-36-34Q-24-34-14-28Z', k.fur);
  if (id === 'rabbit') el(-24, -13, 8, 8, '#fff4f5');
  c.restore();

  // 脚
  both(s => el(s * 12, -3, id === 'duck' || id === 'frog' ? 12 : 10, 5, k.foot));

  // 身体
  el(0, -24, 23, 22, k.fur);
  if (id === 'panda') {
    c.save(); c.beginPath(); c.ellipse(0, -24, 22, 21, 0, 0, 7); c.clip();
    c.fillStyle = limb; c.fillRect(-30, -50, 60, 20); c.restore();
  } else el(0, -19, 14, 14, k.belly, 0, false);

  shade(0, -24, 23, 22);

  // 耳朵（在头后面）
  if (id === 'cat') both(s => {
    path(`M${s * 28}-66L${s * 27}-97Q${s * 25}-100 ${s * 21}-97L${s * 5}-82Z`, k.fur);
    path(`M${s * 24}-75L${s * 23.5}-90L${s * 14}-81Z`, '#f7b8a8', false);
  });
  if (id === 'shiba') both(s => {
    path(`M${s * 27}-66L${s * 25}-93Q${s * 22}-97 ${s * 18}-93L${s * 6}-80Z`, k.fur);
    path(`M${s * 22}-76L${s * 21.5}-87L${s * 14}-80Z`, '#8d4a22', false);
  });
  if (id === 'panda') both(s => el(s * 23, -83, 10, 10, limb));
  if (id === 'rabbit') both(s => turned(s * 11, -82, s * .14 + p.sway * .16, () => {
    el(0, -17, 8, 21, k.fur); el(0, -17, 3.8, 15, '#ee9fae', 0, false);
  }));
  if (id === 'frog') both(s => el(s * 15, -80, 11, 11, k.fur));
  if (id === 'duck') path('M-2-84Q-10-98-2-100Q0-94 3-94Q10-100 11-92Q8-88 5-84Z', k.fur);

  // 头
  el(0, -62, 31, 25, k.fur);
  shade(0, -62, 31, 25);

  // 花纹
  if (id === 'cat') {
    path('M0-86V-78M-8-85L-7-79M8-85L7-79', null);
    el(0, -52, 14, 10, k.belly, 0, false);
  }
  if (id === 'shiba') {
    both(s => el(s * 14, -51, 15, 11, k.belly, 0, false));
    el(0, -52, 11, 12, k.belly, 0, false);
    both(s => el(s * 11, -74, 4, 2.6, k.belly, 0, false));
  }
  if (id === 'panda') both(s => el(s * 13, -62, 8.5, 10, limb, s * .5, false));

  // 眼睛
  const [lx, ly] = p.look;
  const ex = id === 'frog' ? 15 : 13, ey = id === 'frog' ? -81 : -63;
  both(s => {
    const x = s * ex;
    if (id === 'frog') el(x, ey, 7, 7, '#fff', 0, false);
    if (p.blink) {
      c.beginPath(); c.moveTo(x - 4, ey); c.quadraticCurveTo(x, ey + 3, x + 4, ey);
      if (id === 'panda') c.strokeStyle = '#fff';
      c.stroke(); c.strokeStyle = LINE; return;
    }
    if (id === 'panda') el(x, ey, 5, 5, '#fff', 0, false);
    const r = id === 'panda' ? 3.4 : 4.3;
    el(x + lx * 2, ey + ly * 2, r, r * 1.1, '#33211a', 0, false);
    el(x + lx * 2 + 1.4, ey + ly * 2 - 1.6, 1.4, 1.4, '#fff', 0, false);
  });

  // 腮红
  if (id !== 'panda') both(s => el(s * 21, -54, 4.6, 3, 'rgba(240,110,100,.42)', 0, false));

  // 口鼻
  if (id === 'duck') {
    path('M-12-54Q0-63 12-54Q15-49 0-47Q-15-49-12-54Z', '#f28a1e');
    path('M-11-52.5Q0-50 11-52.5', null);
  } else if (id === 'frog') {
    path('M-13-58Q0-46 13-58', null);
  } else {
    path('M-3.5-57H3.5L0-53.5Z', id === 'rabbit' || id === 'cat' ? '#e9797f' : '#33211a', false);
    path('M0-53.5Q-1-49-6-50.5M0-53.5Q1-49 6-50.5', null);
    if (id === 'cat') both(s => path(`M${s * 25}-57L${s * 36}-59M${s * 25}-53L${s * 36}-51`, null));
  }

  // 手臂
  both(s => {
    const [x, y] = s < 0 ? p.l : p.r;
    tube(14, limb, () => { c.moveTo(s * 18, -34); c.quadraticCurveTo(s * 28, -26, x, y); });
  });
  c.restore();
}
