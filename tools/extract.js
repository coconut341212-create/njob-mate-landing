// PSD → layers.json + PNG assets (landing-site/build-data/<page>/)
const { readPsd, initializeCanvas } = require('ag-psd');
initializeCanvas(() => { throw new Error('no canvas'); }, (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }));
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const SRC = process.argv[2], OUT = process.argv[3];

function crc32(buf) { let c, crc = ~0; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return ~crc >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const colorOf = c => c ? [Math.round(c.r ?? c.fr ?? 0), Math.round(c.g ?? c.fg ?? 0), Math.round(c.b ?? c.fb ?? 0)] : null;

fs.mkdirSync(OUT, { recursive: true });
const psd = readPsd(fs.readFileSync(SRC), { skipThumbnail: true, useImageData: true });
if (psd.imageData) fs.writeFileSync(path.join(OUT, 'composite.png'), png(psd.width, psd.height, psd.imageData.data));
let n = 0; const flat = [];
function walk(list, parent) {
  // ag-psd: children are bottom → top
  for (const l of list) {
    const hidden = parent.hidden || !!l.hidden;
    const opacity = parent.opacity * (l.opacity ?? 1);
    if (l.children) { walk(l.children, { hidden, opacity }); continue; }
    const id = ++n;
    const o = { id, name: l.name, hidden, opacity, blend: l.blendMode || 'normal', left: l.left, top: l.top, right: l.right, bottom: l.bottom };
    if (l.fillOpacity != null && l.fillOpacity < 1) o.fillOpacity = l.fillOpacity;
    if (l.effects) { const e = l.effects; o.effects = { dropShadow: e.dropShadow, gradientOverlay: e.gradientOverlay, solidFill: e.solidFill, stroke: e.stroke, outerGlow: e.outerGlow, innerShadow: e.innerShadow }; }
    if (l.text) {
      o.type = 'text';
      const t = l.text;
      o.text = { text: t.text, transform: t.transform, shapeType: t.shapeType, boxBounds: t.boxBounds, style: t.style, styleRuns: t.styleRuns, paragraphStyle: t.paragraphStyle, paragraphStyleRuns: t.paragraphStyleRuns, rect: t.rect, bounds: t.bounds, warp: t.warp && t.warp.style !== 'none' ? t.warp : undefined };
    } else if (l.vectorMask) {
      o.type = 'shape';
      o.paths = l.vectorMask.paths.map(p => ({ open: p.open, operation: p.operation, knots: p.knots.map(k => k.points) }));
      const f = l.vectorFill;
      if (f) o.fill = f.type === 'color' ? { type: 'color', color: colorOf(f.color) } : f.type === 'solid' || f.colorStops ? { type: 'gradient', style: f.style, angle: f.angle, reverse: f.reverse, colorStops: f.colorStops?.map(s => ({ color: colorOf(s.color), location: s.location })), opacityStops: f.opacityStops } : { type: f.type };
      const s = l.vectorStroke;
      if (s) o.stroke = { enabled: s.strokeEnabled, fillEnabled: s.fillEnabled, width: s.lineWidth?.value, align: s.lineAlignment, dash: s.lineDashSet?.map(d => d.value), cap: s.lineCapType, join: s.lineJoinType, opacity: s.opacity, color: s.content?.type === 'color' ? colorOf(s.content.color) : null };
    } else if (l.imageData) {
      o.type = 'image';
      let { width: w, height: h, data } = l.imageData;
      const d = new Uint8ClampedArray(data);
      if (l.mask && l.mask.imageData && !l.mask.disabled) {
        const m = l.mask, mw = m.imageData.width, mh = m.imageData.height;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const mx = x + l.left - m.left, my = y + l.top - m.top;
          const mv = (mx >= 0 && my >= 0 && mx < mw && my < mh) ? m.imageData.data[(my * mw + mx) * 4] : (m.defaultColor ?? 255);
          d[(y * w + x) * 4 + 3] = Math.round(d[(y * w + x) * 4 + 3] * mv / 255);
        }
        o.masked = true;
      }
      const file = `l${String(id).padStart(3, '0')}.png`;
      fs.writeFileSync(path.join(OUT, file), png(w, h, d));
      o.file = file; o.w = w; o.h = h;
      let x0 = w, y0 = h, x1 = -1, y1 = -1;                         // 실제로 그려진(투명하지 않은) 영역
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= 0) o.ink = [x0, y0, x1 + 1, y1 + 1];
    } else { o.type = 'empty'; }
    flat.push(o);
  }
}
walk(psd.children, { hidden: false, opacity: 1 });
fs.writeFileSync(path.join(OUT, 'layers.json'), JSON.stringify({ width: psd.width, height: psd.height, layers: flat }));
console.log(path.basename(SRC), psd.width + 'x' + psd.height, 'layers', flat.length, 'hidden', flat.filter(x => x.hidden).length, 'text', flat.filter(x => x.type === 'text').length, 'shape', flat.filter(x => x.type === 'shape').length, 'img', flat.filter(x => x.type === 'image').length, 'empty', flat.filter(x => x.type === 'empty').length);
