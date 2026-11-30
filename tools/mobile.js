// 모바일(375px 기준) 배치: PC 레이어를 묶음(group)으로 옮기고 줄여서 세로로 쌓는다.
// 묶음 규칙: 묶음의 왼쪽 위 모서리를 기준으로 s 배 줄이고, 지정한 위치(x, y)로 옮긴다.
const W = 375, FIT = 343;                      // 모바일 가로, 본문이 들어갈 최대 폭

function bbox(d, ids, boxes) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const id of ids) {
    const l = typeof id === 'number' ? d.layers.find(q => q.id === id) : null;
    const b = l ? [l.left, l.top, l.right, l.bottom] : (boxes || {})[id];
    if (!b) continue;
    x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]);
  }
  return [x0, y0, x1, y1];
}

/* spec.blocks: [{ ids, s | fit, sx, sy, anchor:'left'|'center'|'right', x, y, gap, cta, box }]
   y 를 주지 않으면 앞 블록 아래에 gap 만큼 띄워 쌓는다. free:true 는 쌓는 위치(cursor)를 움직이지 않는다. */
function layout(d, spec, boxes) {
  const vars = {}, hide = new Set(spec.hide || []), mbox = {}, reg = {};
  let cursor = spec.top || 0, bottom = 0;
  for (const b of spec.blocks || []) {
    if (b.cta) {                                                    // CTA는 줄이지 않고 손가락 크기로 따로 만든다
      const y = b.y != null ? b.y : cursor + (b.gap || 0);
      mbox[b.cta] = { l: (W - (b.w || 327)) / 2, t: y, w: b.w || 327, h: b.h || 58, f: b.f || 18 };
      cursor = y + (b.h || 58); bottom = Math.max(bottom, cursor); continue;
    }
    if (b.box) {                                                    // 직접 만든 요소(탭, 말풍선 등): 모바일 위치를 그대로 지정
      const y = b.y != null ? b.y : cursor + (b.gap || 0);
      mbox[b.box] = { ...b.pos, t: y }; cursor = y + (b.pos.h || 0); bottom = Math.max(bottom, cursor); continue;
    }
    const [x0, y0, x1, y1] = bbox(d, b.ids, boxes);
    if (x0 > 1e8) continue;
    const gw = x1 - x0, gh = y1 - y0;
    const sx = b.sx != null ? b.sx : (b.s != null ? b.s : (b.fit ? Math.min(b.maxS || 1, FIT / gw) : 1));
    const sy = b.sy != null ? b.sy : sx;
    const w = gw * sx, h = gh * sy;
    const y = b.y != null ? b.y : cursor + (b.gap || 0);
    const ax = b.anchor || 'center', ex = b.x != null ? b.x : (ax === 'center' ? W / 2 : ax === 'left' ? 16 : W - 16);
    const X = ax === 'center' ? ex - w / 2 : ax === 'left' ? ex : ex - w;
    for (const id of b.ids) vars[id] = { ox: x0, oy: y0, mx: X - x0, my: y - y0, sx, sy };
    reg[b.name || b.ids[0]] = { X, Y: y, w, h };
    if (!b.free) cursor = Math.max(cursor, y + h);
    bottom = Math.max(bottom, y + h);
  }
  const res = { vars, hide, box: mbox, reg, card: spec.card, h: spec.h || Math.ceil(Math.max(cursor, bottom) + (spec.pad != null ? spec.pad : 36)) };
  if (spec.post) spec.post(res);
  return res;
}

const M = {};

M.hero = d => ({
  top: 0, h: 800, pad: 0,
  blocks: [
    { ids: [41, 42, 43], s: .85, anchor: 'left', x: 16, y: 16, free: true },
    { ids: [44, 45], s: .85, anchor: 'right', x: 359, y: 20, free: true },
    { ids: [3, 5], s: .55, anchor: 'left', x: -22, y: 62, free: true },
    { ids: [4, 6], s: .5, anchor: 'right', x: 392, y: 218, free: true },
    { ids: [46, 47], s: .85, y: 86 },
    { ids: [48, 49, 7, 50], fit: true, maxS: .56, gap: 16, name: 'money' },
    { ids: [8], fit: true, maxS: .7, gap: 14 },
    { ids: [9], s: .8, gap: 6 },
    { cta: 'cta', gap: 18 },
    { ids: [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32], s: .8, gap: 28, name: 'phone' },
  ],
  post(res) {                                                       // 말풍선은 폰 옆에 겹쳐 놓는다
    const p = res.reg.phone, s2 = .6, yb = p.Y + p.h - 12;              // 폰 아래쪽 가장자리에 걸치게
    const put = (ids, anchor, x) => {
      const [x0, y0, x1] = bbox(d, ids), w = (x1 - x0) * s2;
      const X = anchor === 'left' ? x : x - w;
      ids.forEach(id => { res.vars[id] = { ox: x0, oy: y0, mx: X - x0, my: yb - y0, sx: s2, sy: s2 }; });
    };
    put([33, 34, 35], 'left', 14); put([36, 37, 38], 'right', 361);
    res.h = Math.ceil(yb + 32 + 30);
  },
});

M.merit1 = d => ({
  blocks: [
    { ids: [5, 6], s: .9, y: 36 },
    { ids: [8], fit: true, maxS: .67, gap: 18 },
    { ids: [9, 3, 4, 2, 7], fit: true, maxS: .5, gap: 22 },
    { ids: [10], s: .95, gap: 18 },
    { ids: [11], s: .95, gap: 10 },
    { ids: [12], s: .55, anchor: 'left', x: 14, gap: 14, free: true },
    { ids: [13], s: .55, anchor: 'right', x: 361, gap: 4, free: true },
  ], pad: 70,
});

M.merit2 = d => ({
  blocks: [
    { ids: [2, 3, 4, 5, 6], fit: true, maxS: .57, y: 26 },
    { ids: [7, 8, 10, 11, 12, 13, 14, 15, 25, 26], s: .75, gap: 22 },
    { ids: [16, 17, 19, 20, 21, 22, 23, 24, 27, 28], s: .75, gap: 12 },
    { cta: 'cta', gap: 24 },
  ], pad: 36,
});

M.merit3 = d => {
  const blocks = [
    { ids: [2, 3], s: .9, y: 30 },
    { ids: [4, 5], s: .9, gap: 14 },
    { ids: [6], fit: true, maxS: .57, gap: 14 },
  ];
  const pairs = d.m3pairs || [];
  const gx = [22, 194], s = .78, bh = 87 * s;
  const y = 222;
  pairs.forEach((p, i) => {
    const row = Math.floor(i / 2), col = i % 2, last = i === pairs.length - 1 && pairs.length % 2 === 1;
    blocks.push({ ids: p, s, anchor: last ? 'center' : 'left', x: last ? W / 2 : gx[col], y: y + row * (bh + 12), free: true });
  });
  const rows = Math.ceil(pairs.length / 2);
  return { blocks, h: Math.ceil(y + rows * (bh + 12) + 30), hide: d.m3hide || [] };
};

M.merit4 = d => {
  const blocks = [
    { ids: [10, 11], s: .9, y: 26 },
    { ids: [12, 13], fit: true, maxS: .7, gap: 14 },
    { ids: [14], fit: true, maxS: .95, gap: 8 },
  ];
  const cards = [[2, 6, 15, 16], [3, 7, 17, 18], [4, 8, 19, 20], [5, 9, 21, 22]];
  let y = 196;
  cards.forEach(([c, ill, t1, t2]) => {
    const [, iy0, , iy1] = bbox(d, [ill]), ih = (iy1 - iy0) * .52;
    blocks.push({ ids: [c], s: .66, anchor: 'left', x: 12, y, free: true });
    blocks.push({ ids: [ill], s: .52, anchor: 'right', x: 360, y: y + 72 - ih, free: true });     // 일러스트는 카드 오른쪽 아래에
    blocks.push({ ids: [t1, t2], s: .8, anchor: 'left', x: 34, y: y + 16, free: true });
    y += 86;
  });
  blocks.push({ ids: [23], fit: true, maxS: .66, y: y + 8, free: true });
  return { blocks, h: y + 48 };
};

M.calc = d => ({
  hide: [2, 3, 14, 18],
  blocks: [
    { ids: [4, 5], s: .9, y: 26 },
    { ids: [6], fit: true, maxS: .55, gap: 14 },
    { ids: [7], fit: true, maxS: .7, gap: 8 },
    { box: 'tabs', pos: { l: 16, w: 109, h: 46, f: 13, gapx: 8 }, gap: 18 },
    { ids: [15, 16, 17, 19, 'salary'], s: .84, gap: 22 },
    { ids: [25, 26], s: .7, gap: 14 },
    { ids: [27, 28, 29, 30], s: .84, gap: 14 },
    { ids: [31, 32], s: .7, gap: 14 },
    { ids: [33, 34, 35, 36], s: .84, gap: 14 },
    { box: 'bub', pos: { l: 38, w: 299, h: 48, f: 16 }, gap: 30 },
    { cta: 'cta', gap: 22 },
  ], pad: 36,
});

M.worry = d => {
  const blocks = [{ ids: [2, 3], s: .9, y: 40 }, { ids: [4], fit: true, maxS: .62, gap: 18 }];
  const rows = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20], [21, 22, 23, 24], [25, 26, 27, 28]];
  let y = 178;
  rows.forEach((ids, i) => {
    const q = i % 2 === 0, s = q ? .55 : .56;
    blocks.push({ ids, s, anchor: q ? 'left' : 'right', x: q ? 16 : 359, y, free: true });
    const [, y0, , y1] = bbox(d, ids);
    y += (y1 - y0) * s + (q ? 12 : 24);
  });
  return { blocks, h: y + 40 };
};

M.steps = d => {
  const blocks = [
    { ids: [18, 19, 20], s: .75, y: 22 },
    { ids: [22, 23], s: 1, gap: 12 },
  ];
  const steps = [[14, 6, 10, 24], [15, 7, 11, 21], [16, 8, 12, 25], [17, 9, 13, 26]];
  let y = 150; const rowH = 108;
  steps.forEach(([ill, pill, step, label]) => {
    blocks.push({ ids: [ill], s: .6, anchor: 'left', x: 30, y: y + 6, free: true });
    blocks.push({ ids: [pill, step], s: 1, anchor: 'left', x: 132, y: y + 10, free: true });
    blocks.push({ ids: [label], s: .85, anchor: 'left', x: 132, y: y + 52, free: true });
    y += rowH;
  });
  return { blocks, hide: [2, 3, 4, 5], h: y + 60, card: { top: 130, h: rowH * 4 + 20 } };
};

M.video = d => ({
  blocks: [
    { ids: [2, 3], s: .85, y: 40, name: 'title' },
    { ids: [4], fit: true, maxS: .44, gap: 24, name: 'panel' },
    { ids: [5, 6], s: .7, y: 0, free: true, name: 'play' },
    { ids: [7, 8], s: .85, gap: 28 },
    { ids: [9, 10], s: .85, gap: 12 },
    { ids: [11, 12], s: .85, gap: 12 },
  ], pad: 40,
  post(res) {                                                       // 재생 버튼을 영상 칸 한가운데에
    const p = res.reg.panel, [x0, y0, x1, y1] = bbox(d, [5, 6]), s = .7;
    const X = W / 2 - (x1 - x0) * s / 2, Y = p.Y + p.h / 2 - (y1 - y0) * s / 2;
    [5, 6].forEach(id => { res.vars[id] = { ox: x0, oy: y0, mx: X - x0, my: Y - y0, sx: s, sy: s }; });
  },
});

M.faq = d => ({ blocks: [{ ids: [2, 3], s: .85, y: 32 }], h: 900, pad: 0 });

M.closing = d => ({
  blocks: [
    { ids: [4], s: .9, y: 52 },
    { ids: [2, 3], fit: true, maxS: .72, gap: 16 },
    { ids: [5], fit: true, maxS: .6, gap: 22 },
    { cta: 'cta', gap: 28 },
    { ids: [11], fit: true, maxS: .8, gap: 22 },
  ], pad: 40,
});

module.exports = { M, layout, W };
