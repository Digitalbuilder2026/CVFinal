// Generates the extra QA fixtures with headless Chromium (no npm deps beyond playwright).
// Run: NODE_PATH=/opt/node22/lib/node_modules node tests/fixtures/make-fixtures.js
// Output (deterministic, seeded):
//   photo-landscape-3000x2000.jpg  photo-like, long side 3000 px (> 2048: must trigger the downscale note)
//   transparent-logo.png           800x600 PNG with a transparent background (alpha edge case)
// user-sample-portrait.webp is the user's own photo and is never regenerated.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const make = (w, h, kind) => page.evaluate(async ({ w, h, kind }) => {
    let s = 12345; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (kind === 'photo') {
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#2b4c8c'); sky.addColorStop(0.55, '#f2b47a'); sky.addColorStop(1, '#3a2a1e');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(w * 0.72, h * 0.3, h * 0.09, 0, 7); g.fill();
      for (let i = 0; i < 4; i++) { g.fillStyle = `hsl(${200 + i * 10},25%,${22 - i * 4}%)`; g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w; x += 40) g.lineTo(x, h * (0.55 + i * 0.08) - Math.sin(x / (200 + i * 90) + i) * h * 0.08 - rnd() * 14);
        g.lineTo(w, h); g.fill(); }
      const img = g.getImageData(0, 0, w, h), d = img.data;       // film grain
      for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 24; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      g.putImageData(img, 0, 0);
    } else {
      g.clearRect(0, 0, w, h);                                     // fully transparent background
      g.fillStyle = 'rgba(230,60,60,1)'; g.beginPath(); g.arc(w * 0.38, h * 0.5, h * 0.3, 0, 7); g.fill();
      g.fillStyle = 'rgba(40,120,230,0.6)'; g.fillRect(w * 0.45, h * 0.25, w * 0.35, h * 0.5);  // semi-transparent
      g.fillStyle = '#111'; g.font = 'bold 90px sans-serif'; g.fillText('ALPHA', w * 0.3, h * 0.9);
    }
    const type = kind === 'photo' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise((r) => c.toBlob(r, type, 0.85));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  }, { w, h, kind });
  const dir = __dirname;
  fs.writeFileSync(path.join(dir, 'photo-landscape-3000x2000.jpg'), Buffer.from(await make(3000, 2000, 'photo')));
  fs.writeFileSync(path.join(dir, 'transparent-logo.png'), Buffer.from(await make(800, 600, 'logo')));
  await browser.close();
  for (const f of fs.readdirSync(dir)) console.log(f, fs.statSync(path.join(dir, f)).size, 'bytes');
})();
