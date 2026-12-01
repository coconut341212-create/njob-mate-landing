// 페이지별 보정: 애니메이션 순서, CTA 통일, 계산기·FAQ 동작 등 (PSD 레이어 위에 덧씌운다)
const CTA_FONT = 28;                    // 모든 CTA 글자 크기 통일값(px)
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const byName = (d, re) => d.layers.find(l => re.test(l.name));
const byId = (d, id) => d.layers.find(l => l.id === id);
const drop = (d, ids) => { d.layers = d.layers.filter(l => !ids.includes(l.id)); };
const seq = (map, ids, a, d) => ids.forEach(id => { map[id] = { a, d }; });

function shiftBelow(d, y, dy) {
  const oldH = d.height;
  d.height += dy;
  for (const l of d.layers) {
    const full = l.top <= 0 && l.bottom >= oldH - 4;
    if (full) {                                         // 배경은 늘린다
      if (l.type === 'image') l.stretch = dy;
      if (l.type === 'shape') l.paths.forEach(p => p.knots.forEach(k => { for (const i of [1, 3, 5]) if (k[i] > oldH / 2) k[i] += dy; }));
      l.bottom += dy; continue;
    }
    if (l.top < y) continue;
    l.top += dy; l.bottom += dy;
    if (l.type === 'text') l.text.transform[5] += dy;
    if (l.type === 'shape') l.paths.forEach(p => p.knots.forEach(k => { for (const i of [1, 3, 5]) k[i] += dy; }));
  }
}

function stripChar(layer, re) {
  const t = layer.text, runs = t.styleRuns;
  const src = t.text; let out = '', newRuns = [], pos = 0;
  for (const r of (runs && runs.length ? runs : [{ length: src.length, style: {}, none: true }])) {
    const seg = src.substr(pos, r.length); pos += r.length;
    const cut = seg.replace(re, '');
    out += cut; if (!r.none && cut.length) newRuns.push({ ...r, length: cut.length });
  }
  t.text = out; if (runs && runs.length) t.styleRuns = newRuns;
}

// 폰에서만 줄바꿈: 지정한 문구 뒤의 공백을 표식(U+E000)으로 바꾼다. 글자 수는 그대로라 서식(styleRuns)이 어긋나지 않는다.
function mbreak(layer, head) {
  if (!layer || !layer.text) return;
  const t = layer.text, i = t.text.indexOf(head);
  if (i < 0 || t.text[i + head.length - 1] !== ' ') return;
  const at = i + head.length - 1;
  t.text = t.text.slice(0, at) + '\uE000' + t.text.slice(at + 1);
}

// ---------- CTA 한 덩어리(링크 버튼)로 다시 만들기 ----------
function ctaHtml(box, label, delay) {
  const [l, t, r, b] = box;
  const anim = delay === null ? '' : ` data-a="pop" style="--d:${delay}s;"`;
  return `<div class="L"${anim} data-n="CTA 버튼"><a class="cta" href="#closing" style="left:${l}px;top:${t}px;width:${r - l}px;height:${b - t}px;font-size:${CTA_FONT}px;%%box:cta%%">`
    + `<span class="cta-t">${esc(label)}</span><span class="cta-ar" aria-hidden="true"><svg viewBox="0 0 24 24" width="62%" height="62%"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span></a></div>`;
}
function makeCta(d, ids, label, shapeId, extras, delay) {
  const sh = byId(d, shapeId); const box = [sh.left, sh.top, sh.right, sh.bottom];
  drop(d, ids);
  extras.push({ after: 'end', html: ctaHtml(box, label, delay ?? 0.3) });
}

// ---------- 풀페이지: 배경을 좌우(필요하면 상하)로 넓게 확장 ----------
const EX = 1400, EY = 900;                      // 디자인 px 기준 확장 폭
function extendBg(d) {
  const H = d.height, ext = [];
  for (const l of d.layers) {
    const wide = (l.right - l.left) >= 1270;
    if (!wide) continue;
    const up = l.top <= 3, down = l.bottom >= H - 3;
    if (l.type === 'shape') {
      const xs = [], ys = [];
      l.paths.forEach(p => p.knots.forEach(k => { xs.push(k[0], k[2], k[4]); ys.push(k[1], k[3], k[5]); }));
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      l.gbox = [x0, y0, x1, y1];                // 그라데이션은 원래 크기를 기준으로 유지
      l.paths.forEach(p => p.knots.forEach(k => {
        for (const i of [0, 2, 4]) { if (k[i] <= x0 + 1) k[i] -= EX; else if (k[i] >= x1 - 1) k[i] += EX; }
        for (const i of [1, 3, 5]) { if (up && k[i] <= y0 + 1) k[i] -= EY; else if (down && k[i] >= y1 - 1) k[i] += EY; }
      }));
    } else if (l.type === 'image' && l.top <= 5) {
      l.extend = { ex: EX, eyT: up ? EY : 0, eyB: down ? EY : 0 };
    }
  }
}

// ---------- 도형 안 글자를 도형 정중앙으로 ----------
const fs = require('fs'), path = require('path');
function loadFix() { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'center_fix.json'), 'utf8')); } catch (e) { return {}; } }
function snap(d, pid) {
  const FIX = loadFix();
  const shapes = d.layers.filter(l => l.type === 'shape' && !/링$/.test(l.name) && (l.right - l.left) < 1100 && (l.bottom - l.top) < 700);
  for (const t of d.layers) {
    if (t.type !== 'text' || !t.text.text.trim() || /[\r\u0003\n]/.test(t.text.text)) continue;
    const ps = t.text.paragraphStyle || {};
    if (ps.justification !== 'center') continue;
    const tf = t.text.transform; if (t.right - t.left <= 0) continue;
    const size = (t.text.style.fontSize || (t.text.styleRuns && t.text.styleRuns[0] && t.text.styleRuns[0].style.fontSize) || 16) * Math.abs(tf[3]);
    const vcy = tf[5] - 0.36 * size;
    const inside = shapes.filter(s => tf[4] > s.left && tf[4] < s.right && vcy > s.top && vcy < s.bottom && t.left >= s.left - 4 && t.right <= s.right + 4);
    if (!inside.length) continue;
    const sh = inside.sort((a, b) => (a.right - a.left) * (a.bottom - a.top) - (b.right - b.left) * (b.bottom - b.top))[0];
    const dx = (sh.left + sh.right) / 2 - tf[4];
    if (Math.abs(dx) <= 16) { tf[4] += dx; t.left += dx; t.right += dx; }
    if (sh.bottom - sh.top <= 110) {
      const dy = (sh.top + sh.bottom) / 2 - vcy;
      if (Math.abs(dy) <= 10) { tf[5] += dy; t.top += dy; t.bottom += dy; }
    }
  }
  // 화면에서 잰 오차(tools/measure_center.py)로 한 번 더 미세 보정
  for (const t of d.layers) {
    const f = t.type === 'text' ? FIX[pid + ':' + t.id] : null;
    if (f) { t.text.transform[4] += f[0]; t.text.transform[5] += f[1]; t.left += f[0]; t.right += f[0]; t.top += f[1]; t.bottom += f[1]; }
  }
}

// ---------- 페이지별 ----------
const P = {};

P.hero = (d) => {
  const anim = {}, extras = [];
  d.layers.forEach(l => { anim[l.id] = false; });                 // 요청한 것만 움직인다
  [7, 48, 49].forEach((id, k) => { anim[id] = { a: 'up', d: 0.15 + k * 0.05 }; });   // 220 + 지폐
  anim[50] = { a: 'up', d: 0.3 };                                  // 만원
  [26, 27, 28, 29, 30, 31, 32].forEach((id, k) => { anim[id] = { a: 'notif', d: +(0.7 + k * 0.04).toFixed(2) }; });   // 입금 알림이 딱 뜬다
  const g1 = d.layers.filter(l => /^(33 말풍선 꼬리 흰색|34 말풍선 월급은 그대로)$/.test(l.name)).map(l => l.id);
  const g2 = d.layers.filter(l => /^(35 말풍선 꼬리 파랑|36 말풍선 입금은 하나 더)$/.test(l.name)).map(l => l.id);
  seq(anim, g1, 'up', 1.0); seq(anim, g2, 'up', 1.6);
  const t941 = byName(d, /^20 9:41$/); if (t941) { t941.text.transform[5] += 9; t941.top += 9; t941.bottom += 9; }
  const ids = d.layers.filter(l => /^(12 CTA 버튼 링|12 CTA 버튼|13 지금 신청하면 90만원 혜택|14 도형|14 →)$/.test(l.name)).map(l => l.id);
  makeCta(d, ids, '지금 신청하면 90만원 혜택', byName(d, /^12 CTA 버튼$/).id, extras, null);
  return { anim, extras, attrs: { 26: 'data-pulse="1"' } };
};

P.merit1 = (d) => {
  const anim = {};
  d.layers.forEach(l => { anim[l.id] = false; });
  anim[3] = { a: 'up', d: 0.25 };                                  // 600만원
  anim[12] = { a: 'rise', d: 0.1 }; anim[13] = { a: 'rise', d: 0.3 };   // 사람 일러스트
  return { anim, floatIds: [12, 13] };
};

P.merit2 = (d) => {
  const anim = {}, extras = [];
  drop(d, [4]);                                        // '보험이 처음이어도' 문구는 뺀다
  shiftBelow(d, 140, -40);                               // 빠진 줄만큼 제목과 아래 내용을 위로
  const L = [7, 8, 9, 10, 11, 12, 13, 14, 15, 25, 26], R = [16, 17, 18, 19, 20, 21, 22, 23, 24, 27, 28];
  const off = id => (id <= 10 || (id >= 16 && id <= 19)) ? 0 : [25, 26, 27, 28].includes(id) ? 0.5 : 0.25;
  const DM = { 8: .2, 10: .2, 7: .2, 17: .55, 19: .55, 16: .55, 11: .95, 12: 1.1, 13: 1.1, 14: .95, 15: 1.1, 20: 1.3, 21: 1.45, 22: 1.45, 23: 1.3, 24: 1.45, 25: 1.7, 26: 1.7, 27: 1.95, 28: 1.95 };   // 모바일 순서: 말풍선 둘 → 원 둘 → 라벨
  L.forEach(id => { anim[id] = { a: 'up', d: 0.2 + off(id), dm: DM[id] }; });
  R.forEach(id => { anim[id] = { a: 'up', d: 1.15 + off(id), dm: DM[id] }; });
  [[26, '가족 영업'], [28, '지인 영업']].forEach(([id, label]) => {   // 원 아래 라벨: 붉은 ✕ + 파란 '가족 영업' / '지인 영업'
    const L = byId(d, id), blue = { r: 8, g: 48, b: 232 }, red = { r: 226, g: 91, b: 91 };
    L.text.text = '✕ ' + label;
    L.text.styleRuns = [{ length: 2, style: { fontSize: 22, fillColor: red } }, { length: label.length, style: { fontSize: 24, fillColor: blue } }];
    L.text.style = { ...L.text.style, font: { name: 'S-CoreDream-7ExtraBold' }, fillColor: blue };
  });
  drop(d, [9, 18]);                                      // 말풍선 왼쪽 위에 남아 있던 작은 ✕
  makeCta(d, [29, 30], '부담없이 바로 시작할 수 있어요', 29, extras, 2.0);
  return { anim, extras };
};

P.merit3 = (d) => {
  const anim = {}, attrs = {};
  const boxes = d.layers.filter(l => l.type === 'shape' && l.right - l.left === 202 && l.bottom - l.top === 87);
  boxes.sort((a, b) => a.top - b.top || a.left - b.left);
  boxes.forEach((b, bi) => {
    const cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
    anim[b.id] = { a: 'pop', d: +(0.15 + bi * 0.05).toFixed(2) };            // 칸이 차례로 나타남
    const bd = anim[b.id].d;
    const logo = d.layers.find(l => l.type === 'image' && l.w < 202 && (l.left + l.right) / 2 > b.left && (l.left + l.right) / 2 < b.right && (l.top + l.bottom) / 2 > b.top && (l.top + l.bottom) / 2 < b.bottom);
    (d.m3pairs = d.m3pairs || []).push(logo ? [b.id, logo.id] : [b.id]);       // 모바일 배치용: 칸과 로고를 한 쌍으로
    if (logo) {
      // 투명한 여백을 빼고, 실제로 그려진 로고 부분의 중심을 도형 중심에 맞춘다
      const ink = logo.ink || [0, 0, logo.w, logo.h];
      const icx = logo.left + (ink[0] + ink[2]) / 2, icy = logo.top + (ink[1] + ink[3]) / 2;
      const dx = cx - icx, dy = cy - icy;
      logo.left += dx; logo.right += dx; logo.top += dy; logo.bottom += dy;
      anim[logo.id] = { a: 'fade', d: bd };                // 로고는 움직이지 않고 칸과 같은 타이밍에 나타나기만 한다
    }
    attrs[b.id] = `data-m3="box" data-cx="${cx}" data-cy="${cy}"`;
    if (cx === 640 && cy === 437.5) d.m3chosen = bi;                       // 마우스가 누르는 칸의 순서
  });
  const ring = byName(d, /링$/), tagS = byId(d, 39), tagT = byId(d, 40), cur = byId(d, 38);
  [[ring, 'ring'], [tagS, 'tag'], [tagT, 'tag'], [cur, 'cursor']].forEach(([l, k]) => { if (l) { attrs[l.id] = `data-m3="${k}"`; anim[l.id] = false; } });
  d.m3marks = [ring, tagS, tagT, cur].filter(Boolean).map(l => l.id);         // 마우스·링·'선택' 표시: 모바일에서도 보여준다(선택된 칸 기준으로 배치)
  d.m3hide = [];
  return { anim, attrs, secAttr: ' data-th="0.3"', blendBottom: 'm3_bot' };
};

P.merit4 = (d) => {
  drop(d, [14]);                                        // '언제 어디서 일할지 직접 정하시면 됩니다' 문구는 뺀다
  drop(d, [16, 18, 20, 22]);                            // 카드 안 작은 설명 줄은 빼고 큰 문구만 남긴다
  [15, 17, 19, 21].forEach(id => {                      // 한 줄만 남았으니 카드 세로 가운데로 내린다
    const t = byId(d, id); if (!t) return;
    t.text.transform[5] += 11; t.top += 11; t.bottom += 11;
  });
  shiftBelow(d, 250, -33);                              // 문구가 빠진 만큼 카드를 위로 (제목-카드 간격은 비슷하게 유지)
  shiftBelow(d, 99999, 40);                              // 계산기와 사이 여백
  const extras = [];
  [2, 3, 4, 5].forEach((id, k) => {
    const c = byId(d, id); const st = `left:${c.left + 1}px;top:${c.top + 1}px;width:${c.right - c.left - 2}px;height:${c.bottom - c.top - 2}px`;
    extras.push({ after: id, html: `<div class="L pc-only" data-n="카드 호버 효과"><div class="hov-fx" data-k="${k}" style="${st}"></div></div>` });
    extras.push({ after: 'end', html: `<div class="L pc-only" data-n="카드 호버 영역"><div class="hov-hit" data-k="${k}" style="${st}"></div></div>` });
  });
  mbreak(byId(d, 17), '가능한 시간에, '); mbreak(byId(d, 19), '전담 멘토가 1:1로 '); mbreak(byId(d, 21), '본업 말고, ');   // 폰 2×2 카드: 두 줄로
  [0, 1, 2, 3].forEach(i => {                            // 폰 2×2 카드(흰 카드 + 누르면/올리면 그라데이션)
    extras.push({ after: 1, html: `<div class="L m-only" data-am="rise" style="--dm:${(0.15 + i * 0.4).toFixed(2)}s;" data-n="모바일 카드 ${i + 1}"><div class="mc4" style="%%box:m4c${i}%%"></div></div>` });
  });
  const anim = {};
  [[2, 6, 15, 16], [3, 7, 17, 18], [4, 8, 19, 20], [5, 9, 21, 22]].forEach(([c, ill, t1, t2], i) => {    // 폰: 카드가 하나씩 올라온다
    const b = +(0.15 + i * 0.4).toFixed(2);
    anim[c] = { a: 'rise', d: b, m: true }; anim[ill] = { a: 'rise', d: +(b + 0.12).toFixed(2), m: true };
    anim[t1] = { a: 'rise', d: +(b + 0.06).toFixed(2), m: true }; anim[t2] = { a: 'rise', d: +(b + 0.1).toFixed(2), m: true };
  });
  const attrs = {}, vars = {};                           // 폰 2×2 카드: 글자 묶음을 가운데 정렬로 (PC는 왼쪽 정렬 그대로)
  [15, 17, 19, 21].forEach(id => { const t = byId(d, id); if (t) { attrs[id] = 'data-mc="1"'; vars[id] = `--mcx:${((t.left + t.right) / 2).toFixed(1)}px;`; } });
  return { anim, extras, attrs, vars, blendTop: 'm4_top', blendBottom: 'm4_bot' };
};

P.calc = (d) => {
  const extras = [];
  mbreak(byId(d, 6), '지금 내 수입에서 ');            // 폰: '지금 내 수입에서 / 얼마나 달라질까요?' 두 줄
  drop(d, [8, 9, 10, 11, 12, 13]);                       // 탭 3개 → 눌리는 버튼
  extras.push({ after: 'end', html: '<div class="L calc-ui" data-a="up" style="--d:0.2s;" data-n="계산기 탭">'
    + [['worker', '직장인', 209, 1], ['home', '주부·육아', 505, 0], ['free', '자영업·프리랜서', 801, 0]].map(([k, t, x, on]) =>
      `<button type="button" class="ctab${on ? ' on' : ''}" data-p="${k}" style="left:${x}px;top:227px;width:280px;height:62px;%%box:tabs:${on ? 0 : x === 505 ? 1 : 2}%%">${t}</button>`).join('') + '</div>' });
  drop(d, [20, 21, 22, 23, 24]);                          // 월급 숫자·커서·원·연필 → 입력칸
  extras.push({ after: 'end', html: '<div class="L calc-ui" data-a="up" style="--d:0.35s;" data-n="월급 입력"><label class="salary" style="left:109px;top:512px;width:261px;height:87px;%%box:salary%%">'
    + '<span class="grp"><input id="salary" type="text" inputmode="numeric" autocomplete="off" maxlength="9" value="1,980,000" aria-label="월급 입력"><span class="won">원</span></span>'
    + '<span class="ghost" aria-hidden="true">1,980,000</span><span class="pen" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></span></label></div>' });
  extras.push({ after: 1, html: '<div class="L m-only" data-n="모바일 계산기 패널"><div class="mc p" style="%%box:panel%%"></div><div class="mc dv" style="%%box:dv%%"></div><div class="mc t" style="%%box:total%%"></div>'
    + '<div class="mx l1" style="%%box:lab1%%">내 월급</div><div class="mx l2" style="%%box:lab2%%">+ N잡메이트 입금</div><div class="mx am" style="%%box:amt%%">2,200,000<small>원</small></div>'
    + '<div class="mx lt" style="%%box:labT%%">이번 달 입금 합계</div><div class="mx nt" style="%%box:numT%%"><span class="mtot">4,180,000</span><small>원</small></div></div>' });
  drop(d, [37, 38, 39]);                                  // 옛 말풍선 → 새 말풍선
  extras.push({ after: 'end', html: '<div class="L pc-only" data-a="up" style="--d:0.5s;" data-n="말풍선"><div class="bub" style="left:470px;top:684px;width:340px;height:56px;%%box:bub%%">'
    + '<span class="bub-t">월급은 그대로, 입금은 하나 더</span><i class="bub-tail"></i><i class="bub-dot d1"></i><i class="bub-dot d2"></i></div></div>' });
  makeCta(d, [40, 41, 42, 44, 45, 46], '지금 신청하면 90만원 혜택', 41, extras, 0.7);
  extras.push({ after: 'end', html: '<div class="L m-only" data-am="rise" style="--dm:0.1s;" data-n="모바일 말풍선"><div class="mx mb" style="%%box:mbub%%">내 월급을 입력하고 예상 소득을 확인하세요!</div></div>' });
  extras.push({ after: 'end', html: '<div class="L m-only" data-n="모바일 안내문"><div class="mx nn" style="%%box:note%%">* 예시 계산이며 실제 금액은 개인별로 다릅니다.<br>입금 기준 확인 중 · 수입을 보장하지 않습니다.</div></div>' });
  return { anim: {}, extras, attrs: { 36: 'data-live="total"' }, blendTop: 'calc_top', secAttr: ' data-calc="1"', extraBoxes: { salary: [109, 512, 370, 599] } };
};

P.closing = (d) => {
  const extras = [];
  makeCta(d, [6, 7, 8, 9, 10], '지금 신청하면 90만원 혜택', 7, extras, 0.6);
  extras.push({ after: 'end', html: '<div class="L" data-n="주최 안내"><div class="orgnote" style="top:630px;%%box:org%%">이 서비스는 주식회사 마셈블이 주최하며, 삼성화재금융서비스 점검본부 설계사와 함께 운영합니다.</div></div>' });
  return { anim: {}, extras };
};

P.worry = (d) => {
  const anim = {};
  mbreak(byId(d, 4), '혹시 이런 걱정, ');              // 폰: '혹시 이런 걱정, / 하고 계신가요?' 두 줄
  const rows = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20], [21, 22, 23, 24], [25, 26, 27, 28]];
  rows.forEach((ids, i) => ids.forEach((id, k) => {
    anim[id] = { a: byId(d, id).type === 'text' ? 'up' : 'pop', d: +(0.35 + i * 0.5 + (k % 2 ? 0.08 : 0)).toFixed(2) };
  }));
  return { anim, secAttr: ' data-th="0.4" data-fast="1"' };
};

P.steps = (d) => {
  const anim = {};
  [22, 23].forEach(id => { const L = byId(d, id); if (L) { L.text.transform[4] += 3; L.left += 3; L.right += 3; } });   // 제목 한 줄이 화면 가운데에 오도록
  const g = [[6, 10, 14, 24], [7, 11, 15, 21], [8, 12, 16, 25], [9, 13, 17, 26]];
  const t = [0.6, 1.5, 2.4, 3.3];
  g.forEach((ids, i) => seq(anim, ids, 'up', t[i]));
  [3, 4, 5].forEach((id, i) => { anim[id] = { a: 'draw', d: t[i] + 0.5 }; });
  return { anim, secAttr: ' data-th="0.4"' };
};

P.video = (d) => {
  const play = byId(d, 6);
  if (play) { play.left += 4; play.right += 4; }           // 삼각형 무게중심을 원 가운데로
  drop(d, [7, 8, 9, 10, 11, 12]);                          // 아래 Q. 세 줄(본업 겹침 / 보험 모름 / 처음 걱정)은 뺀다
  shiftBelow(d, 99999, -120);                              // 빈 아래 여백을 줄이고 배경도 같이 줄인다
  return { anim: {}, attrs: { 5: 'data-play="1"' } };
};

const FAQ = [
  ['신청하면 정확히 무슨 일을 하나요?', '가능한 시간에 고객의 보험 상담을 돕는 일이에요. 신청하시면 담당자가 먼저 궁금한 점을 안내해 드려요.'],
  ['수당은 언제, 어떻게 받나요?', '수당은 보험계약이 체결된 뒤에 발생해요. 지급 시기와 방식은 계약 내용에 따라 달라서, 상담하실 때 자세히 안내해 드려요. 수입은 개인별로 차이가 있고, 보장되지 않아요.'],
  ['교육 축하금 조건이 뭔가요?', '부업 설계사로 전환하시고 지급 조건을 충족하셨을 때 받으실 수 있어요. 지급 시점과 세부 조건은 상담하실 때 안내해 드려요. 조건에 따라 지급이 중단될 수 있어요.'],
  ['보험을 몰라도 되나요?', '네, 보험을 처음 접하셔도 괜찮아요. 시험 범위에 맞춘 온라인 교육이 준비되어 있고, 시작한 뒤에는 전담 멘토가 1:1로 안내해 드려요.'],
  ['가족·지인 영업을 꼭 해야 하나요?', '아니요. 가족이나 지인에게 권하지 않아도 시작하실 수 있어요. 활동 방식은 시작한 뒤 담당 멘토와 함께 정해요.'],
  ['본업과 같이 할 수 있나요?', '네, 본업은 그대로 두고 가능한 시간에 활동하실 수 있어요. 다만 겸업 규정은 회사마다 다르니, 본업 회사의 취업규칙을 한 번 확인해 보세요.'],
  ['하다가 안 맞으면 그만둘 수 있나요?', '네, 언제든 활동을 중단하실 수 있어요. 자세한 절차와 조건은 상담하실 때 안내해 드려요.'],
  ['신청 후 걸려 온 전화는 어디서 온 건가요?', '신청하신 내용을 확인하고 안내해 드리기 위해 삼성화재금융서비스 담당자가 연락드리는 거예요. 이후 연락 여부는 직접 정하실 수 있어요.'],
];
P.faq = (d) => {
  drop(d, d.layers.filter(l => l.id >= 4).map(l => l.id));
  const items = FAQ.map(([q, a], i) => `<div class="acc-i${i === 0 ? ' open' : ''}"><button type="button" class="acc-q" aria-expanded="${i === 0}"><span class="q">Q.</span><span class="qt">${esc(q)}</span><span class="pm" aria-hidden="true"></span></button><div class="acc-a"><div><p>${esc(a)}</p></div></div></div>`).join('');
  return { anim: {}, secAttr: ' data-faq="1"', extras: [{ after: 'end', html: `<div class="L" data-a="up" style="--d:0.3s;" data-n="자주 묻는 질문 목록"><div class="acc" style="left:259px;top:194px;width:762px">${items}</div></div>` }] };
};

module.exports = { P, snap, extendBg };
