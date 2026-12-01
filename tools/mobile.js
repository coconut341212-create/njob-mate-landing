// 모바일(375px 기준) 배치: PC 레이어를 묶음(group)으로 옮기고 줄여서 세로로 쌓는다.
// 묶음 규칙: 묶음의 왼쪽 위 모서리를 기준으로 s 배 줄이고, 지정한 위치(x, y)로 옮긴다.
//
// 여백 규칙(모든 구역 공통)
//   구역 위·아래 여백 44px / 태그→제목 14px / 제목→부제 10~12px / 블록 사이 24px / 작은 요소 사이 12px
const W = 375, FIT = 343;                      // 모바일 가로, 본문이 들어갈 최대 폭
const PAD = 44, G_TAG = 14, G_SUB = 12, G_BLK = 24, G_S = 12;   // G_TAG: 태그(특별 혜택·예상 수입 계산기·시작 전 궁금증) → 제목 간격. 모든 구역 같은 값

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
const hOf = (d, ids, s, boxes) => { const [, y0, , y1] = bbox(d, ids, boxes); return (y1 - y0) * s; };
const wOf = (d, ids, s, boxes) => { const [x0, , x1] = bbox(d, ids, boxes); return (x1 - x0) * s; };

/* spec.blocks: [{ ids, s | fit, anchor:'left'|'center'|'right', x, y, gap, cta, box, fn, free }]
   y 를 주지 않으면 앞 블록 아래에 gap 만큼 띄워 쌓는다. free:true 는 쌓는 위치(cursor)를 움직이지 않는다.
   fn(y) 은 y 에서 시작하는 하위 블록 목록과 끝 위치({blocks, end})를 돌려준다. */
const fs = require('fs'), path = require('path');
function loadFix() { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'mobile_fix.json'), 'utf8')); } catch (e) { return {}; } }

function layout(d, spec, boxes, secId) {
  const vars = {}, hide = new Set(spec.hide || []), mbox = {}, reg = {}, FIX = loadFix(), list = [];
  let cursor = spec.top || 0, bottom = 0;
  const place = b => {
    if (b.fn) {
      const y0 = b.y != null ? b.y : cursor + (b.gap || 0), r = b.fn(y0);
      (r.blocks || []).forEach(place); cursor = Math.max(cursor, r.end); bottom = Math.max(bottom, r.end); return;
    }
    if (b.cta) {                                                    // CTA는 줄이지 않고 손가락 크기로 따로 만든다
      const y = b.y != null ? b.y : cursor + (b.gap || 0);
      mbox[b.cta] = { l: (W - (b.w || 327)) / 2, t: y, w: b.w || 327, h: b.h || 58, f: b.f || 20 };
      cursor = y + (b.h || 58); bottom = Math.max(bottom, cursor); return;
    }
    if (b.box) {                                                    // 직접 만든 요소(탭, 말풍선, 카드 등): 모바일 위치를 그대로 지정
      const y = b.y != null ? b.y : cursor + (b.gap || 0);
      mbox[b.box] = { ...b.pos, t: y };
      if (!b.free) cursor = y + (b.pos.h || 0);
      bottom = Math.max(bottom, y + (b.pos.h || 0)); return;
    }
    const [x0, y0, x1, y1] = bbox(d, b.ids, boxes);
    if (x0 > 1e8) return;
    const gw = x1 - x0, gh = y1 - y0;
    const sx = b.sx != null ? b.sx : (b.s != null ? b.s : (b.fit ? Math.min(b.maxS || 1, FIT / gw) : 1));
    const sy = b.sy != null ? b.sy : sx;
    const lead = b.lines ? Math.max(...b.ids.map(id => { const l = typeof id === 'number' ? d.layers.find(q => q.id === id) : null; return l && l.text ? l.text.style.fontSize * (l.text.transform[3] || 1) * 1.2 : 0; })) : 0;
    const w = gw * sx, h = gh * sy + (b.lines || 0) * lead * sy;      // lines: 폰에서 줄이 늘어난 만큼 높이를 더한다
    const y = b.y != null ? b.y : cursor + (b.gap || 0);
    const ax = b.anchor || 'center', ex = b.x != null ? b.x : (ax === 'center' ? W / 2 : ax === 'left' ? 16 : W - 16);
    const fixDx = ax === 'center' ? (FIX[secId + ':' + b.ids[0]] || 0) : 0;      // 화면에서 잰 오차 보정(tools/measure_mobile.py)
    const X = (ax === 'center' ? ex - w / 2 : ax === 'left' ? ex : ex - w) + fixDx;
    list.push({ ids: b.ids, X, Y: y, w, h, anchor: ax, text: b.ids.every(id => typeof id === 'number' && (d.layers.find(q => q.id === id) || {}).type === 'text') });
    for (const id of b.ids) vars[id] = { ox: x0, oy: y0, mx: X - x0, my: y - y0, sx, sy };
    reg[b.name || b.ids[0]] = { X, Y: y, w, h };
    if (!b.free) cursor = Math.max(cursor, y + h);
    bottom = Math.max(bottom, y + h);
  };
  (spec.blocks || []).forEach(place);
  const res = { vars, hide, box: mbox, reg, list, card: spec.card, h: spec.h || Math.ceil(Math.max(cursor, bottom) + (spec.pad != null ? spec.pad : PAD)) };
  if (spec.post) spec.post(res);
  return res;
}

const M = {};

M.hero = d => ({
  top: 0, h: 800, pad: 0,
  blocks: [
    { ids: [41, 42, 43], s: .85, anchor: 'left', x: 16, y: 16, free: true },
    { ids: [44, 45], s: .85, anchor: 'right', x: 359, y: 20, free: true },
    { ids: [3, 5], s: .55, anchor: 'left', x: -22, y: 74, free: true },
    { ids: [4, 6], s: .5, anchor: 'right', x: 392, y: 232, free: true },
    { ids: [46, 47], s: .85, y: 156, free: true },                  // 출퇴근 없이, 도형만 220만원 쪽으로 더 내림 (220만원 위치는 그대로)
    { ids: [48, 49, 7, 50], fit: true, maxS: .56, y: 190, name: 'money' },
    { ids: [8], fit: true, maxS: .7, gap: -6 },                      // 본업은 그대로… 문구, 안내문, CTA, 폰을 위로 올림
    { ids: [9], s: .8, gap: 6 },
    { cta: 'cta', gap: G_BLK - 6, f: 20 },
    { ids: [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32], s: .62, gap: G_BLK + 8, name: 'phone' },
  ],
  post(res) {                                                       // 말풍선은 폰 양옆(시계 높이)에 걸치게
    const p = res.reg.phone, s2 = .55;
    const put = (ids, anchor, x, y) => {
      const [x0, y0, x1] = bbox(d, ids), w = (x1 - x0) * s2;
      const X = anchor === 'left' ? x : x - w;
      ids.forEach(id => { res.vars[id] = { ox: x0, oy: y0, mx: X - x0, my: y - y0, sx: s2, sy: s2 }; });
    };
    put([33, 34, 35], 'left', 2, p.Y + 54);
    put([36, 37, 38], 'right', 373, p.Y + 92);
    res.h = Math.ceil(p.Y + p.h + 40);
  },
});

M.merit1 = d => ({
  blocks: [
    { ids: [5, 6], s: .9, y: PAD },
    { ids: [8], fit: true, maxS: .67, gap: G_TAG },
    { ids: [9, 3, 4, 2, 7], fit: true, maxS: .5, gap: G_BLK - 10 },      // 아래 '최대 600만원' 위치는 그대로      // 제목과 '최대 600만원' 사이를 조금 좁힘
    { ids: [10], s: .8, gap: G_BLK - 6 },                           // 회색 글씨는 더 작게
    { ids: [11], s: .72, gap: 8 },
    { ids: [12], s: .55, anchor: 'center', x: W / 2 - 62, gap: G_BLK, free: true },     // 일러스트 두 개를 가운데 기준으로 나란히
    { ids: [13], s: .55, anchor: 'center', x: W / 2 + 62, gap: G_BLK, free: true },
  ],
});

M.merit2 = d => {
  // 폰: 말풍선('가족에게 권해야 하나?' 등)은 뺀다. 제목 아래에 금지 원 두 개를 가로로 크게 놓는다
  const sc = .62, cw = 252 * sc, gap = 14, x1 = (W - 2 * cw - gap) / 2, x2 = x1 + cw + gap;
  return {
    hide: [7, 8, 10, 16, 17, 19],                                   // 말풍선(도형·글자)과 꼬리
    blocks: [
      { ids: [2, 3], s: .9, y: PAD },                               // 다른 특별혜택과 같은 크기: 알약 .9 / 소제목 .67 / 제목 .57
      { ids: [5, 6], fit: true, maxS: .57, gap: G_TAG },                // '보험이 처음이어도' 줄을 뺐으므로 태그 아래에 바로 제목
      { fn: y0 => {
        const c1 = [11, 12, 13, 14, 15], c2 = [20, 21, 22, 23, 24], l1 = [25, 26], l2 = [27, 28];
        const ch = hOf(d, c1, sc), lh = hOf(d, l1, sc);
        return { blocks: [
          { ids: c1, s: sc, anchor: 'left', x: x1, y: y0, free: true },
          { ids: c2, s: sc, anchor: 'left', x: x2, y: y0, free: true },
          { ids: l1, s: sc, anchor: 'center', x: x1 + cw / 2, y: y0 + ch + 12, free: true },
          { ids: l2, s: sc, anchor: 'center', x: x2 + cw / 2, y: y0 + ch + 12, free: true },
        ], end: y0 + ch + 12 + lh };
      }, gap: G_BLK + 6 },
      { cta: 'cta', gap: G_BLK + 8, f: 17.5 },                      // 글자가 긴 버튼: 조금 작게 해서 양옆 여백을 확보
    ],
  };
};

M.merit3 = d => {
  const pairs = d.m3pairs || [];
  const s = .78, bw = 202 * s, bh = 87 * s, gx = [(W - 2 * bw - 14) / 2, (W - 2 * bw - 14) / 2 + bw + 14];
  return {
    hide: d.m3hide || [],
    blocks: [
      { ids: [2, 3], s: .9, y: PAD },
      { ids: [4, 5], s: .9, gap: G_TAG },
      { ids: [6], fit: true, maxS: .57, gap: G_SUB },
      { fn: y0 => {
        const blocks = [];
        pairs.forEach((p, i) => {
          const row = Math.floor(i / 2), col = i % 2, last = i === pairs.length - 1 && pairs.length % 2 === 1;
          blocks.push({ ids: p, s, anchor: last ? 'center' : 'left', x: last ? W / 2 : gx[col], y: y0 + row * (bh + G_S), free: true });
        });
        // 마우스·링·'선택' 표시: 마우스가 누르는 칸(d.m3chosen)과 같은 배율로, PC에서의 상대 위치 그대로 놓는다
        const ci = d.m3chosen;
        if (ci != null && pairs[ci]) {
          const row = Math.floor(ci / 2), col = ci % 2, last = ci === pairs.length - 1 && pairs.length % 2 === 1;
          const TX = last ? W / 2 - bw / 2 : gx[col], TY = y0 + row * (bh + G_S), [tx0, ty0] = bbox(d, pairs[ci]);
          (d.m3marks || []).forEach(id => {
            const [ex0, ey0] = bbox(d, [id]);
            blocks.push({ ids: [id], s, anchor: 'left', x: TX + (ex0 - tx0) * s, y: TY + (ey0 - ty0) * s, free: true });
          });
        }
        return { blocks, end: y0 + Math.ceil(pairs.length / 2) * (bh + G_S) - G_S };
      }, gap: G_BLK },
    ],
  };
};

M.merit4 = d => {
  // 폰: PC처럼 가로 2칸 × 세로 2칸 카드. 위는 일러스트, 아래는 큰 문구(2줄)
  const cards = [[2, 6, 15], [3, 7, 17], [4, 8, 19], [5, 9, 21]];
  const CW = (343 - 12) / 2, CH = 170, X = [16, 16 + CW + 12];
  return {
    hide: [2, 3, 4, 5],                                             // PC용 가로로 긴 카드 모양은 숨기고 폰용 카드를 따로 만든다
    blocks: [
      { ids: [10, 11], s: .9, y: PAD },
      { ids: [12, 13], fit: true, maxS: .7, gap: G_TAG },
      { fn: y0 => {
        const blocks = [];
        cards.forEach(([c, ill, t], i) => {
          const col = i % 2, row = Math.floor(i / 2), top = y0 + row * (CH + 12), cx = X[col] + CW / 2;
          blocks.push({ box: 'm4c' + i, pos: { l: X[col], w: CW, h: CH }, y: top, free: true });
          const [, iy0, , iy1] = bbox(d, [ill]), si = 80 / (iy1 - iy0);
          blocks.push({ ids: [ill], s: si, anchor: 'center', x: cx, y: top + 16 + (84 - 80), free: true });
          blocks.push({ ids: [t], s: .8, anchor: 'center', x: cx, y: top + 16 + 84 + 10 + (i === 0 ? 10 : 0), lines: i === 0 ? 0 : 1, free: true });
        });
        return { blocks, end: y0 + 2 * CH + 12 };
      }, gap: G_BLK },
      { ids: [23], fit: true, maxS: .66, gap: G_BLK - 4 },
    ],
    pad: 76,                                                         // 아래 계산기와의 사이 여백을 넓힘
  };
};

// 예상 수입 계산기(폰): 흰 패널 한 장 안에 탭 → 내 월급 → N잡메이트 입금 → 합계 막대를 세로로 쌓는다 (일러스트·말풍선은 뺀다)
M.calc = d => {
  const PX = 16, PW = 343, IX = PX + 16, IW = PW - 32;
  return {
    hide: [2, 3, 7, 14, 15, 16, 17, 18, 19, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36],   // 7: 'N잡메이트 시작 후 나의 월급을 확인해 보세요' 문구는 폰에서 뺀다
    pad: 28,
    blocks: [
      { ids: [4, 5], s: .8, y: 26 },
      { ids: [6], s: .7, gap: G_TAG, lines: 1 },                  // 두 줄: '지금 내 수입에서 / 얼마나 달라질까요?'
      { box: 'mbub', pos: { l: 34, w: 307, h: 44 }, gap: 22 },        // 말풍선: 제목 아래, 패널 위 (꼬리가 패널을 가리킴)
      { fn: y0 => {
        const B = (box, l, t, w, h, extra) => ({ box, pos: { l, w, h, ...(extra || {}) }, y: y0 + t, free: true });
        return { blocks: [
          B('panel', PX, 0, PW, 304),
          B('tabs', IX, 20, 0, 42, { f: 13, gapx: 8, ws: [78, 90, 127] }),      // 글자 길이에 맞춘 칸 폭(합 295 + 간격 16 = 311)
          B('lab1', IX + 4, 82, 120, 46),
          B('salary', PX + PW - 16 - 178, 82, 178, 46, { f: 20 }),
          B('dv', IX + 4, 148, IW - 8, 1),
          B('lab2', IX + 4, 164, 170, 36),
          B('amt', PX + PW - 16 - 150, 164, 150, 36),
          B('total', IX, 218, IW, 64),
          B('labT', IX + 18, 218, 150, 64),
          B('numT', PX + PW - 16 - 18 - 150, 218, 150, 64),
        ], end: y0 + 304 };
      }, gap: 20 },
      { cta: 'cta', gap: G_BLK + 4, f: 20 },
      { box: 'note', pos: { l: 16, w: 343, h: 34 }, gap: 16 },
    ],
  };
};

M.worry = d => {
  const rows = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20], [21, 22, 23, 24], [25, 26, 27, 28]];
  return {
    blocks: [
      { ids: [2, 3], s: .9, y: PAD },
      { ids: [4], s: .66, gap: G_TAG, lines: 1 },                    // 두 줄: '혹시 이런 걱정, / 하고 계신가요?'
      { fn: y0 => {
        const blocks = []; let y = y0;
        rows.forEach((ids, i) => {
          const q = i % 2 === 0, s = q ? .55 : .56;
          blocks.push({ ids, s, anchor: q ? 'left' : 'right', x: q ? 16 : 359, y, free: true });
          y += hOf(d, ids, s) + (q ? 10 : 22);
        });
        return { blocks, end: y - 22 };
      }, gap: G_BLK + 8 },
    ],
  };
};

M.steps = d => {
  const steps = [[14, 6, 10, 24], [15, 7, 11, 21], [16, 8, 12, 25], [17, 9, 13, 26]];
  const rowH = 104, padC = 12;
  let cardTop = 0, cardH = 0;
  return {
    hide: [2, 3, 4, 5],
    blocks: [
      { ids: [18, 19, 20], s: .75, y: 40 },
      { ids: [22, 23], s: 1, gap: G_TAG - 2 },
      { fn: y0 => {
        const blocks = []; cardTop = y0; cardH = rowH * 4 + padC * 2;
        const wOf = (ids, sc) => { const [x0, , x1] = bbox(d, ids); return (x1 - x0) * sc; };
        const illW = Math.max(...steps.map(r => wOf([r[0]], .6)));                       // 4줄이 같은 세로선에 서도록 가장 넓은 칸 기준
        const txtW = Math.max(...steps.map(r => Math.max(wOf([r[1], r[2]], 1), wOf([r[3]], .85))));
        const GX = 18, x0 = (W - (illW + GX + txtW)) / 2, cIll = x0 + illW / 2, cTxt = x0 + illW + GX + txtW / 2;   // 일러스트+글자 묶음을 카드 가운데로
        steps.forEach(([ill, pill, step, label], i) => {
          const y = y0 + padC + i * rowH;
          const ih = hOf(d, [ill], .6);
          blocks.push({ ids: [ill], s: .6, anchor: 'center', x: cIll, y: y + (rowH - ih) / 2, free: true });
          const gh = hOf(d, [pill, step], 1) + 8 + hOf(d, [label], .85), top = y + (rowH - gh) / 2;
          blocks.push({ ids: [pill, step], s: 1, anchor: 'center', x: cTxt, y: top, free: true });
          blocks.push({ ids: [label], s: .85, anchor: 'center', x: cTxt, y: top + hOf(d, [pill, step], 1) + 8, free: true });
        });
        return { blocks, end: y0 + cardH };
      }, gap: G_BLK },
    ],
    get card() { return { top: cardTop, h: cardH }; },
  };
};

M.video = d => ({
  blocks: [
    { ids: [2, 3], s: .85, y: PAD, name: 'title' },
    { ids: [4], fit: true, maxS: .44, gap: G_BLK, name: 'panel' },
    { ids: [5, 6], s: .7, y: 0, free: true, name: 'play' },
  ],
  post(res) {                                                       // 재생 버튼을 영상 칸 한가운데에
    const p = res.reg.panel, [x0, y0, x1, y1] = bbox(d, [5, 6]), s = .7;
    const X = W / 2 - (x1 - x0) * s / 2, Y = p.Y + p.h / 2 - (y1 - y0) * s / 2;
    [5, 6].forEach(id => { res.vars[id] = { ox: x0, oy: y0, mx: X - x0, my: Y - y0, sx: s, sy: s }; });
  },
});

M.faq = d => ({ blocks: [{ ids: [2, 3], s: .85, y: PAD }], h: 900, pad: 0 });

M.closing = d => ({
  blocks: [
    { ids: [4], s: .85, y: 48 },
    { ids: [2, 3], fit: true, maxS: .5, gap: G_TAG },                // 220만원은 작게
    { ids: [5], fit: true, maxS: .55, gap: G_BLK - 2 },
    { cta: 'cta', gap: G_BLK },
    { ids: [11], fit: true, maxS: .66, gap: G_BLK - 2 },                // 안내문은 가장 긴 줄(약 480px)이 폭에 들어가게
    { box: 'org', pos: { l: 24, w: 327, h: 34, f: 11.5 }, gap: 14 },    // 주최 안내(CTA 아래 안내문 바로 아래)
  ],
});

module.exports = { M, layout, W };
