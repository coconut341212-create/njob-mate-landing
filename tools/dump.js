const { readPsd } = require('ag-psd'); const fs = require('fs');
const f = process.argv[2];
const p = readPsd(fs.readFileSync(f), { skipCompositeImageData: true, skipThumbnail: true, skipLayerImageData: true });
console.log(p.width, p.height);
(function walk(ls, d) { for (const l of ls) {
  const t = l.text ? 'TEXT "' + l.text.text.slice(0, 24).replace(/\r/g, '/') + '"' : l.vectorMask ? 'SHAPE' : l.children ? 'GROUP' : 'IMG';
  console.log(' '.repeat(d * 2) + t + ' | ' + l.name + ' | ' + [l.left, l.top, l.right, l.bottom].join(',') + (l.hidden ? ' HIDDEN' : '') + (l.opacity != null && l.opacity < 1 ? ' op' + l.opacity : ''));
  if (l.children) walk(l.children, d + 1);
} })(p.children, 0);
