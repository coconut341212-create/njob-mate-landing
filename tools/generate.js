// build-data/<page>/layers.json  →  index.html / css / js / assets
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const OV = require('./overrides.js');
const MOB = require('./mobile.js');
const PAGES = [['hero', '히어로'], ['merit1', '장점1_교육축하금'], ['merit2', '장점2_가족지인영업'], ['merit3', '장점3_보험회사비교'], ['merit4', '장점4_출퇴근없는활동'],
  ['calc', '하루맞춤_입금계산기'], ['worry', '시작전걱정'], ['steps', '4단계'], ['video', '영상'], ['faq', 'FAQ'], ['closing', '마무리']];
const FONT_FILES = { 'S-CoreDream-3Light': 'SCDream3', 'S-CoreDream-4Regular': 'SCDream4', 'S-CoreDream-5Medium': 'SCDream5', 'S-CoreDream-6Bold': 'SCDream6', 'S-CoreDream-7ExtraBold': 'SCDream7', 'S-CoreDream-8Heavy': 'SCDream8', 'S-CoreDream-9Black': 'SCDream9' };
const ASC = 0.9, DESC = 0.251;           // ascent/descent-override 와 동일
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rgb = (c, a = 1) => c ? `rgba(${Math.round(c[0] ?? c.r)},${Math.round(c[1] ?? c.g)},${Math.round(c[2] ?? c.b)},${+a.toFixed(3)})` : 'transparent';
const col = c => Array.isArray(c) ? c : c ? [c.r, c.g, c.b] : [0, 0, 0];
const f2 = n => +n.toFixed(2);
const BLEND = { normal: 'normal', multiply: 'multiply', screen: 'screen', overlay: 'overlay', darken: 'darken', lighten: 'lighten', 'color dodge': 'color-dodge', 'color burn': 'color-burn', 'soft light': 'soft-light', 'hard light': 'hard-light', difference: 'difference', exclusion: 'exclusion', hue: 'hue', saturation: 'saturation', color: 'color', luminosity: 'luminosity', 'linear dodge': 'plus-lighter', 'pass through': 'normal' };
const fontFam = n => FONT_FILES[n] ? `'${n}',sans-serif` : (/Pretendard/i.test(n || '') ? "'Pretendard','PretendardVariable'," : '') + "'S-CoreDream-5Medium',sans-serif";

function shadowCss(list) {
  return (list || []).filter(s => s.enabled !== false && s.present !== false).map(s => {
    const a = (s.angle ?? 90) * Math.PI / 180, d = s.distance?.value ?? 0, sz = s.size?.value ?? 0;
    return `drop-shadow(${f2(-Math.cos(a) * d)}px ${f2(Math.sin(a) * d)}px ${f2(sz)}px ${rgb(col(s.color), s.opacity ?? 1)})`;
  }).join(' ');
}
const enabled = a => (a || []).filter(e => e && e.enabled !== false && e.present !== false);

function gradientCss(g, ang, reverse) {
  let stops = g.colorStops.map(s => ({ c: col(s.color), l: s.location }));
  const ops = g.opacityStops || [];
  const alphaAt = l => { if (!ops.length) return 1; let p = ops[0]; for (const o of ops) { if (o.location <= l) p = o; } return p.opacity ?? 1; };
  if (reverse) stops = stops.map(s => ({ c: s.c, l: 1 - s.l })).reverse();
  return `linear-gradient(${f2(90 - (ang ?? 90))}deg,${stops.map(s => `${rgb(s.c, alphaAt(s.l))} ${f2(s.l * 100)}%`).join(',')})`;
}

// ---------------- 글자 ----------------
function textHtml(L, meta) {
  const t = L.text, [a, b, c, d, tx, ty] = t.transform;
  const base = t.style || {};
  const runsIn = t.styleRuns && t.styleRuns.length ? t.styleRuns : [{ length: t.text.length, style: {} }];
  const txt = t.text.replace(/\r\n/g, '\r');
  const just = (t.paragraphStyle && t.paragraphStyle.justification) || 'left';
  // 실제로 쓰이는 크기/행간
  let pos = 0, spans = [], maxSize = 0;
  for (const r of runsIn) {
    const seg = txt.substr(pos, r.length); pos += r.length;
    if (!seg) continue;
    const st = { ...base, ...r.style };
    meta.fonts.add(st.font?.name);
    maxSize = Math.max(maxSize, st.fontSize || 16);
    spans.push({ seg, st });
  }
  if (pos < txt.length) { const st = base; spans.push({ seg: txt.slice(pos), st }); maxSize = Math.max(maxSize, st.fontSize || 16); }
  const lead = base.autoLeading === false && base.leading > 1 ? base.leading : maxSize * 1.2;
  const lineCount = txt.split(/[\r\u0003\n]/).length;
  const baseOff = (lead - (ASC + DESC) * maxSize) / 2 + ASC * maxSize;       // 첫 줄 기준선까지 거리
  const inner = (colorOverride) => spans.map(({ seg, st }) => {
    const css = [`font-family:${fontFam(st.font?.name)}`, `font-size:${f2(st.fontSize || 16)}px`];
    if (!colorOverride) css.push(`color:${rgb(col(st.fillColor || { r: 0, g: 0, b: 0 }))}`);
    if (st.tracking) css.push(`letter-spacing:${f2(st.tracking / 1000)}em`);
    if (st.baselineShift) css.push(`position:relative;top:${f2(-st.baselineShift)}px`);
    if (st.strikethrough) css.push('text-decoration:line-through');
    if (st.underline) css.push('text-decoration:underline');
    if (st.fauxBold) css.push('font-weight:700');
    const X = '<svg viewBox="0 0 10 10" style="display:inline-block;width:.58em;height:.58em;vertical-align:baseline;margin:0 .04em" aria-hidden="true"><path d="M1.2 1.2L8.8 8.8M8.8 1.2L1.2 8.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>';
    const html = esc(seg).replace(/\u2715|\u2716|\u00d7/g, X).replace(/\uE000/g, '<span class="pcsp"> </span><br class="mbr">').replace(/[\r\u0003\n]/g, '<br>');
    return `<span style="${css.join(';')};line-height:0">${html}</span>`;
  }).join('');
  const align = just === 'center' ? 'center' : just === 'right' ? 'right' : 'left';
  const shift = align === 'center' ? '-50%' : align === 'right' ? '-100%' : '0';
  const fx = L.effects || {};
  const strokes = enabled(fx.stroke), grads = enabled(fx.gradientOverlay), shadows = enabled(fx.dropShadow);
  const boxStyle = `position:absolute;left:0;top:${f2(-baseOff)}px;transform:translateX(${shift});white-space:pre;text-align:${align};line-height:${f2(lead)}px;font-size:${f2(maxSize)}px`;
  let layers = '';
  if (strokes.length) {
    const s = strokes[0], r = (s.size?.value ?? 1) * (s.position === 'inside' ? 0 : 1), sc = rgb(col(s.color), s.opacity ?? 1);
    const sh = []; for (let i = 0; i < 24; i++) { const an = i / 24 * Math.PI * 2; sh.push(`${f2(Math.cos(an) * r)}px ${f2(Math.sin(an) * r)}px 0 ${sc}`); }
    layers += `<div class="tx" style="${boxStyle};color:${sc};text-shadow:${sh.join(',')}">${inner(true)}</div>`;
  }
  let fillStyle = '';
  if (grads.length) { const g = grads[0]; fillStyle = `background:${gradientCss(g.gradient, g.angle, g.reverse)};-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;`; }
  layers += `<div class="tx" style="${boxStyle};${fillStyle}">${inner(false)}</div>`;
  const filter = shadowCss(shadows);
  const mat = `matrix(${f2(a * 1000) / 1000},${f2(b * 1000) / 1000},${f2(c * 1000) / 1000},${f2(d * 1000) / 1000},0,0)`;
  return `<div class="tw" style="left:${f2(tx)}px;top:${f2(ty)}px;transform:${mat};${filter ? `filter:${filter};` : ''}">${layers}</div>`;
}

// ---------------- 도형 ----------------
function pathD(paths, ox, oy) {
  let d = '';
  for (const p of paths) {
    const k = p.knots; if (!k.length) continue;
    const P = (v, i) => `${f2(v[i] - ox)} ${f2(v[i + 1] - oy)}`;
    d += `M${P(k[0], 2)}`;
    for (let i = 1; i <= k.length; i++) {
      const a = k[i - 1], b = k[i % k.length];
      if (i === k.length && p.open) break;
      d += `C${P(a, 4)} ${P(b, 0)} ${P(b, 2)}`;
    }
    if (!p.open) d += 'Z';
  }
  return d;
}
let gid = 0;
function shapeHtml(L) {
  const xs = [], ys = [];
  L.paths.forEach(p => p.knots.forEach(k => { xs.push(k[0], k[2], k[4]); ys.push(k[1], k[3], k[5]); }));
  const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0;
  const id = 'g' + (++gid);
  let defs = '', fill = 'none';
  const fx = L.effects || {}, go = enabled(fx.gradientOverlay), sf = enabled(fx.solidFill);
  const grad = (g, ang, rev) => {
    const gb = L.gbox || [x0, y0, x1, y1], gw = gb[2] - gb[0], gh = gb[3] - gb[1];
    const phi = (90 - (ang ?? 90)) * Math.PI / 180, len = Math.abs(gw * Math.sin(phi)) + Math.abs(gh * Math.cos(phi));
    const cx = (gb[0] + gb[2]) / 2 - x0, cy = (gb[1] + gb[3]) / 2 - y0, dx = Math.sin(phi) * len / 2, dy = -Math.cos(phi) * len / 2;
    let stops = g.colorStops.map(s => ({ c: col(s.color), l: s.location }));
    if (rev) stops = stops.map(s => ({ c: s.c, l: 1 - s.l })).reverse();
    const ops = g.opacityStops || [];
    const al = l => { if (!ops.length) return 1; let p = ops[0]; for (const o of ops) if (o.location <= l) p = o; return p.opacity ?? 1; };
    defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f2(cx - dx)}" y1="${f2(cy - dy)}" x2="${f2(cx + dx)}" y2="${f2(cy + dy)}">${stops.map(s => `<stop offset="${f2(s.l)}" stop-color="${rgb(s.c)}" stop-opacity="${al(s.l)}"/>`).join('')}</linearGradient>`;
    return `url(#${id})`;
  };
  let fillOp = L.fillOpacity ?? 1;
  if (go.length) fill = grad(go[0].gradient, go[0].angle, go[0].reverse);
  else if (sf.length) fill = rgb(col(sf[0].color), sf[0].opacity ?? 1);
  else if (L.fill && L.fill.type === 'color') fill = rgb(L.fill.color);
  else if (L.fill && L.fill.type === 'gradient') fill = grad({ colorStops: L.fill.colorStops, opacityStops: L.fill.opacityStops }, L.fill.angle, L.fill.reverse);
  const d = pathD(L.paths, x0, y0);
  const st = L.stroke;
  let strokeEl = '';
  if (st && st.enabled && st.color) {
    const sw = st.width || 1, inside = st.align === 'inside';
    const dash = st.dash && st.dash.length ? ` stroke-dasharray="${st.dash.map(v => f2(v * sw)).join(' ')}"` : '';
    if (inside) {
      defs += `<clipPath id="${id}c"><path d="${d}"/></clipPath>`;
      strokeEl = `<path d="${d}" fill="none" stroke="${rgb(st.color, st.opacity ?? 1)}" stroke-width="${f2(sw * 2)}"${dash} clip-path="url(#${id}c)"/>`;
    } else strokeEl = `<path d="${d}" fill="none" stroke="${rgb(st.color, st.opacity ?? 1)}" stroke-width="${f2(sw)}"${dash}/>`;
  }
  const filter = shadowCss(enabled(fx.dropShadow));
  const fillAttr = (st && st.enabled && st.fillEnabled === false) ? 'none' : fill;
  return `<svg class="sh" style="left:${f2(x0)}px;top:${f2(y0)}px;width:${f2(w)}px;height:${f2(h)}px;${filter ? `filter:${filter};` : ''}" viewBox="0 0 ${f2(w)} ${f2(h)}" overflow="visible"><defs>${defs}</defs><path d="${d}" fill="${fillAttr}" fill-opacity="${fillOp}"/>${strokeEl}</svg>`;
}

// ---------------- 이미지 ----------------
const EXT = [];                                         // 넓게 확장해야 하는 배경 이미지 목록 (make_ext.py 가 읽는다)
function imgHtml(L, dir) {
  const dh = L.h + (L.stretch || 0);
  if (L.extend) {
    const { ex, eyT, eyB } = L.extend, ext = 'ext_' + L.file.replace('.png', '') + '.png';
    EXT.push({ src: `assets/${dir}/${L.file}`, dst: `assets/${dir}/${ext}`, w: L.w, h: dh, ex, eyT, eyB });
    return `<img class="im" src="assets/${dir}/${ext}" alt="" style="left:${L.left - ex}px;top:${L.top - eyT}px;width:${L.w + 2 * ex}px;height:${dh + eyT + eyB}px" draggable="false">`;
  }
  return `<img class="im" src="assets/${dir}/${L.file}" alt="" style="left:${L.left}px;top:${L.top}px;width:${L.w}px;height:${dh}px" draggable="false">`;
}

// ---------------- 애니메이션 규칙 ----------------
function animFor(L, sec, ctx) {
  const area = (L.right - L.left) * (L.bottom - L.top), full = area > sec.w * sec.h * 0.6;
  const nm = L.name;
  if (L.type === 'shape') {
    if (full || /배경|페이드|메뉴/.test(nm)) return null;
    return { a: 'pop', d: Math.min(0.9, 0.08 * (ctx.n++)) };
  }
  if (L.type === 'image') {
    if (/배경|물결/.test(nm) || full || /로고/.test(nm)) return null;
    const fl = /일러스트|코인|사람|지폐|달러|레이어/.test(nm) || (L.w < 400 && L.h < 400);
    return { a: 'rise', d: Math.min(0.9, 0.1 * (ctx.n++)), float: fl };
  }
  if (L.type === 'text') {
    if (/^\d{2,3}$/.test(L.text.text.trim())) return { a: 'count', d: 0.15 };
    return { a: 'up', d: Math.min(1.0, 0.07 * (ctx.n++)) };
  }
  return null;
}

// ---------------- 조립 ----------------
const out = []; const meta = { fonts: new Set() }; const css = [];
const links = { '활동후기': '#', '자주묻는질문': '#faq' };
for (const [id, dirName] of PAGES) {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'build-data', dirName, 'layers.json'), 'utf8'));
  const adir = path.join(ROOT, 'assets', id); fs.mkdirSync(adir, { recursive: true });
  const ov = (OV.P[id] ? OV.P[id](data) : null) || {};
  OV.snap(data, id);
  OV.extendBg(data);
  const ml = MOB.M[id] ? MOB.layout(data, MOB.M[id](data), ov.extraBoxes, id) : null;       // 모바일 배치
  const mvars = k => { const v = ml && ml.vars[k]; return v ? `--ox:${f2(v.ox)}px;--oy:${f2(v.oy)}px;--mx:${f2(v.mx)}px;--my:${f2(v.my)}px;--msx:${f2(v.sx)};--msy:${f2(v.sy)};` : ''; };
  const bgvars = L => (ml && !ml.vars[L.id] && (L.right - L.left) >= 1270) ? `--ox:0px;--oy:0px;--mx:-452.5px;--my:0px;--msx:1;--msy:${f2(ml.h / data.height)};` : '';
  const ovAnim = ov.anim || {}, ovAttrs = ov.attrs || {}, extras = ov.extras || [];
  // 모바일: 직접 만든 요소(CTA, 탭, 입력칸 등)의 위치 표시를 채워 넣는다
  const fillTokens = h => h.replace(/%%box:(\w+)(?::(\d+))?%%/g, (m, name, idx) => {
    const b = ml && ml.box[name]; if (!b) return '';
    const i = idx != null ? +idx : 0, ws = b.ws;                          // ws: 칸마다 폭을 따로 줄 때(계산기 탭: 글자 길이에 맞춤)
    const l = b.gapx != null && idx != null ? b.l + (ws ? ws.slice(0, i).reduce((a, c) => a + c, 0) + i * b.gapx : i * (b.w + b.gapx)) : b.l;
    const w = ws && idx != null ? ws[i] : b.w;
    return `--cl:${f2(l)}px;--ct:${f2(b.t)}px;--cw:${f2(w)}px;--ch:${f2(b.h)}px;${b.f != null ? `--cf:${f2(b.f)}px;` : ''}`;
  });
  const withGroup = e => {
    let h = fillTokens(e.html);
    const v = e.xid && mvars(e.xid);
    if (v) h = /^<div class="L[^>]*style="/.test(h) ? h.replace(/^(<div class="L[^>]*style=")/, `$1${v}`) : h.replace(/^<div class="L([^"]*)"/, `<div class="L$1" style="${v}"`);
    return h;
  };
  const after = {}; extras.filter(e => e.after !== 'end').forEach(e => { (after[e.after] = after[e.after] || []).push(withGroup(e)); });
  const sec = { w: data.width, h: data.height }, ctx = { n: 0 };
  const strip = (name, top) => `<div class="L" data-n="이음 배경"><img class="im bl" src="assets/blend/${name}.png" alt="" style="left:-1400px;top:${top}px;width:4080px;height:140px" draggable="false"></div>\n`;
  let body = '';
  for (const L of data.layers) {
    if (L.hidden || L.type === 'empty') continue;
    let el = '';
    if (L.type === 'text') el = textHtml(L, meta);
    else if (L.type === 'shape') el = shapeHtml(L);
    else if (L.type === 'image') { fs.copyFileSync(path.join(ROOT, 'build-data', dirName, L.file), path.join(adir, L.file)); el = imgHtml(L, id); }
    const an = (ovAnim[L.id] !== undefined) ? (ovAnim[L.id] || null) : animFor(L, sec, ctx);
    if (an && ov.floatIds && ov.floatIds.includes(L.id)) an.float = true;
    const cls = ['L', L.type]; const op = L.opacity;
    const blend = L.blend !== 'normal' ? `mix-blend-mode:${BLEND[L.blend] || 'normal'};` : '';
    let sty = '';
    if (an && an.m) { sty = `--dm:${an.d.toFixed(2)}s;` + (op < 1 ? `--o:${f2(op)};opacity:${f2(op)};` : '') + blend; }   // 모바일에서만 움직이는 요소
    else if (an) { sty = `--d:${an.d.toFixed(2)}s;` + (an.dm !== undefined ? `--dm:${an.dm.toFixed(2)}s;` : '') + (op < 1 ? `--o:${f2(op)};` : '') + blend; if (an.float) cls.push('float'); }
    else sty = (op < 1 ? `opacity:${f2(op)};` : '') + blend;
    sty += mvars(L.id) + bgvars(L) + ((ov.vars || {})[L.id] || '');
    const attrs = (an ? (an.m ? ` data-am="${an.a}"` : ` data-a="${an.a}"`) : '') + (sty ? ` style="${sty}"` : '');
    let note = ` data-n="${esc(L.name)}" data-b="${Math.round(L.left)},${Math.round(L.top)},${Math.round(L.right)},${Math.round(L.bottom)}"` + (ovAttrs[L.id] ? ' ' + ovAttrs[L.id] : '') + (ml && ml.hide.has(L.id) ? ' data-mh="1"' : '');
    body += `<div class="${cls.join(' ')}"${attrs}${note}>${el}</div>\n`;
    if (after[L.id]) body += after[L.id].join('\n') + '\n';
    if (L.id === (data.layers[0] || {}).id) {
      if (ov.blendTop) body += strip(ov.blendTop, 0);
      if (ov.blendBottom) body += strip(ov.blendBottom, data.height - 140);
    }
    if (L.type === 'text' && links[L.text.text.trim()]) {
      const t = L.text.text.trim();
      body += `<a class="hit" href="${links[t]}" style="left:${L.left - 6}px;top:${L.top - 6}px;width:${L.right - L.left + 12}px;height:${L.bottom - L.top + 12}px" aria-label="${t}"></a>\n`;
    }
    if (L.type === 'shape' && /CTA 버튼$/.test(L.name)) {
      body += `<a class="hit cta" href="#closing" style="left:${L.left}px;top:${L.top}px;width:${L.right - L.left}px;height:${L.bottom - L.top}px" aria-label="${esc(L.name)}"></a>\n`;
    }
  }
  fs.mkdirSync(path.join(ROOT, 'tools', '_final'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'tools', '_final', id + '.json'), JSON.stringify({ height: data.height, layers: data.layers.map(l => ({ id: l.id, type: l.type, name: l.name, left: l.left, top: l.top, right: l.right, bottom: l.bottom, text: l.text ? { t: l.text.text, tf: l.text.transform, just: (l.text.paragraphStyle || {}).justification, sz: l.text.style.fontSize, col: l.text.style.fillColor } : undefined })) }));
  if (ml) fs.writeFileSync(path.join(ROOT, 'tools', '_final', 'mobile_' + id + '.json'), JSON.stringify({ h: ml.h, list: ml.list }));
  extras.filter(e => e.after === 'end').forEach(e => { body += withGroup(e) + '\n'; });
  if (ml && ml.card) body = body.replace('\n', `\n<div class="L m-only" data-n="모바일 카드"><div class="mcard" style="top:${ml.card.top}px;height:${ml.card.h}px"></div></div>\n`);
  out.push(`<section class="sec" id="${id}" data-sec="${id}" data-title="${esc(dirName.replace(/^\d+_?/, '').replace(/_/g, ' '))}"${ov.secAttr || ''} style="--w:${sec.w};--h:${sec.h};--wm:375;--hm:${ml ? ml.h : sec.h};--bg:url(../assets/bg/${id}.jpg)"><div class="stage">\n${body}</div></section>`);
}

const fontCss = Object.entries(FONT_FILES).map(([n, f]) => `@font-face{font-family:"${n}";src:url(../fonts/${f}.otf) format("opentype");ascent-override:90%;descent-override:25.1%;line-gap-override:0%;font-display:block}`).join('\n');
fs.writeFileSync(path.join(ROOT, 'index.html'), `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>삼성화재금융서비스 N잡메이트</title>
<meta name="description" content="본업은 그대로, 가능한 시간에 시작하는 N잡메이트">
<link rel="preload" href="fonts/SCDream7.otf" as="font" type="font/otf" crossorigin><link rel="preload" href="fonts/SCDream5.otf" as="font" type="font/otf" crossorigin><link rel="preload" href="fonts/SCDream4.otf" as="font" type="font/otf" crossorigin>
<link rel="stylesheet" href="css/fonts.css"><link rel="stylesheet" href="css/style.css"><link rel="stylesheet" href="css/apply.css">
<script>(function(){var d=document.documentElement;d.classList.add('js','booting');setTimeout(function(){d.classList.remove('booting')},4000)})()</script></head>
<body>
<main>
${out.join('\n')}
</main>
<div class="toast" id="toast" role="status" aria-live="polite" hidden><i class="dot"></i><span class="msg"></span><em class="demo">예시</em></div>
<div class="apply" id="apply" role="dialog" aria-modal="true" aria-label="N잡메이트 신청" hidden></div>
<script src="js/config.js"></script>
<script src="js/regions.js"></script>
<script src="js/main.js"></script>
<script src="js/apply.js"></script>
</body></html>`);
fs.mkdirSync(path.join(ROOT, 'css'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'css', 'fonts.css'), fontCss + '\n');
fs.writeFileSync(path.join(ROOT, 'tools', '_final', 'ext.json'), JSON.stringify(EXT));
console.log('fonts used:', [...meta.fonts].join(', '), '| 확장 배경 이미지', EXT.length);
console.log('sections', out.length, 'html KB', Math.round(fs.statSync(path.join(ROOT, 'index.html')).size / 1024));
require('child_process').execFileSync('python3', [path.join(ROOT, 'tools', 'make_mobile_bg.py')], { stdio: 'inherit' });   // 폰용 작은 배경 그림
