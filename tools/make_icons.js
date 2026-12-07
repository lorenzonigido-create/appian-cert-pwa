// Genera le icone PNG della PWA dall'SVG (solo sviluppo). Uso: node tools/make_icons.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const svg = fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf8');
const out = path.join(__dirname, '..', 'icons');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  // [nome, lato, padding % per la safe zone delle icone maskable, angoli arrotondati]
  const specs = [['icon-192.png', 192, 0, 0.18], ['icon-512.png', 512, 0, 0.18], ['maskable-512.png', 512, 0.1, 0], ['apple-touch-icon.png', 180, 0, 0]];
  for (const [name, size, pad, rad] of specs) {
    await p.setViewportSize({ width: size, height: size });
    const inner = Math.round(size * (1 - 2 * pad));
    await p.setContent(`<html><body style="margin:0;background:${rad ? 'transparent' : '#0b0f1a'}">
      <div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;background:#0b0f1a;border-radius:${rad * size}px;overflow:hidden">
      <div style="width:${inner}px;height:${inner}px">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></div></body></html>`);
    await p.screenshot({ path: path.join(out, name), omitBackground: !!rad });
  }
  await b.close();
  console.log('icone generate in', out);
})();
