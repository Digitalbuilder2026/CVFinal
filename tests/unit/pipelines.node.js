/**
 * Node self-tests for public/js/pipelines/pixel.js and ascii.js (written by Iris, opencv-js-expert;
 * owned by qa-test-engineer from here on).
 *
 * Run:  OPENCV_JS=/path/to/opencv.js node tests/unit/pipelines.node.js
 * Each check uses a synthetic image whose correct answer is known, plus a heap-leak check and timings.
 */
'use strict';
const path = require('path');
const { loadCv } = require(path.join(__dirname, '../../knowledge/opencv-js-expert/examples/_node-helpers.js'));
const { pixel } = require(path.join(__dirname, '../../public/js/pipelines/pixel.js'));
const { ascii } = require(path.join(__dirname, '../../public/js/pipelines/ascii.js'));

let failures = 0;
function check(cond, msg) {
  console.log((cond ? 'ok   ' : 'FAIL ') + msg);
  if (!cond) failures++;
}

/** RGBA image from f(x, y) -> [r, g, b] or [r, g, b, a]. */
function rgbaImage(w, h, f) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = f(x, y), i = (y * w + x) * 4;
    data[i] = p[0]; data[i + 1] = p[1]; data[i + 2] = p[2]; data[i + 3] = p.length > 3 ? p[3] : 255;
  }
  return { data, width: w, height: h };
}
function distinctColors(rgba) {
  const set = new Set();
  for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3]) set.add((rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]);
  return set.size;
}
const lumaAt = (r, w, x, y) => { const i = (y * w + x) * 4; return 0.299 * r[i] + 0.587 * r[i + 1] + 0.114 * r[i + 2]; };
function median(a) { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; }
function time(fn, runs = 5) { const t = []; for (let i = 0; i < runs; i++) { const t0 = performance.now(); fn(); t.push(performance.now() - t0); } return median(t); }

// Simple deterministic PRNG for "photo-like" noise.
function lcg(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// 1) colour gradient 320x240: red left->right, green top->bottom, blue constant
const gradient = rgbaImage(320, 240, (x, y) => [Math.round((x / 319) * 255), Math.round((y / 239) * 255), 96]);

// 2) shapes 640x480: gray background, red rectangle, blue circle, yellow band; exactly 4 colours
const RECT = { x0: 100, y0: 100, x1: 300, y1: 300 };
const inRect = (x, y) => x >= RECT.x0 && x < RECT.x1 && y >= RECT.y0 && y < RECT.y1;
const shapes = rgbaImage(640, 480, (x, y) => {
  if (inRect(x, y)) return [220, 40, 40];
  if ((x - 470) ** 2 + (y - 240) ** 2 <= 100 ** 2) return [40, 60, 220];
  if (y >= 400) return [240, 220, 60];
  return [170, 170, 170];
});

// 3) photo-like 2048x1536: smooth colour fields + noise (k-means has real work to do)
function photoLike(w, h) {
  const rnd = lcg(42);
  return rgbaImage(w, h, (x, y) => {
    const n = (rnd() - 0.5) * 40;
    return [
      128 + 100 * Math.sin(x / 150) + n,
      128 + 100 * Math.cos(y / 110) + n,
      128 + 80 * Math.sin((x + y) / 300) + n,
    ];
  });
}

loadCv().then(({ cv }) => {
  // ---------------- pixel ----------------
  for (const [name, img] of [['gradient 320x240', gradient], ['shapes 640x480', shapes]]) {
    for (const colors of [2, 4, 16]) {
      for (const outline of [false, true]) {
        const r = pixel(cv, img, { pixelSize: 8, colors, outline });
        const n = distinctColors(r.rgba);
        check(r.width === img.width && r.height === img.height && r.rgba.length === img.width * img.height * 4,
          `pixel ${name} colors=${colors} outline=${outline}: output ${r.width}x${r.height} = input size`);
        check(n <= colors && r.palette.length === n,
          `pixel ${name} colors=${colors} outline=${outline}: ${n} distinct colours <= ${colors}, palette ${JSON.stringify(r.palette)}`);
      }
    }
  }

  // Square blocks: every pixelSize x pixelSize block is a single colour.
  {
    const p = 8, r = pixel(cv, gradient, { pixelSize: p, colors: 16 });
    let uniform = true;
    for (let y = 0; y < 240 && uniform; y++) for (let x = 0; x < 320; x++) {
      const i = (y * 320 + x) * 4, j = ((y - (y % p)) * 320 + (x - (x % p))) * 4;
      if (r.rgba[i] !== r.rgba[j] || r.rgba[i + 1] !== r.rgba[j + 1] || r.rgba[i + 2] !== r.rgba[j + 2]) { uniform = false; break; }
    }
    check(uniform, 'pixel: each 8x8 block is one flat colour (nearest-neighbour upscale)');
  }

  // Non-multiple size crops correctly (W, H not divisible by pixelSize).
  {
    const img = rgbaImage(301, 203, (x, y) => [x % 256, y % 256, 50]);
    const r = pixel(cv, img, { pixelSize: 7, colors: 5 });
    check(r.width === 301 && r.height === 203 && r.rgba.length === 301 * 203 * 4, 'pixel: 301x203 with pixelSize 7 keeps the input size');
  }

  // Shapes with 4 colours: the 4 input colours come back exactly (up to rounding).
  {
    const r = pixel(cv, shapes, { pixelSize: 4, colors: 4 });
    // The circle's curved edge gives blended blocks, so a centre may move by a level or two.
    const rgbOf = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
    const near = (a, b) => a.every((v, k) => Math.abs(v - b[k]) <= 4);
    const want = [[220, 40, 40], [40, 60, 220], [240, 220, 60], [170, 170, 170]];
    check(r.palette.length === 4 && want.every((w) => r.palette.some((h) => near(rgbOf(h), w))),
      `pixel: 4-colour shapes recover their palette within 4 levels ${JSON.stringify(r.palette)}`);
  }

  // Outline darkens edges: mean luma along the rectangle's border band falls; the interior does not change.
  {
    const p = 8, a = pixel(cv, shapes, { pixelSize: p, colors: 4, outline: false });
    const b = pixel(cv, shapes, { pixelSize: p, colors: 5, outline: true }); // 4 colours + 1 outline slot
    let edgeA = 0, edgeB = 0, nEdge = 0, inA = 0, inB = 0, nIn = 0;
    for (let y = RECT.y0 - p; y < RECT.y1 + p; y++) for (let x = RECT.x0 - p; x < RECT.x1 + p; x++) {
      const dx = Math.min(Math.abs(x - RECT.x0), Math.abs(x - RECT.x1)), dy = Math.min(Math.abs(y - RECT.y0), Math.abs(y - RECT.y1));
      if (Math.min(dx, dy) < p) { edgeA += lumaAt(a.rgba, 640, x, y); edgeB += lumaAt(b.rgba, 640, x, y); nEdge++; }
      else if (dx > 3 * p && dy > 3 * p && inRect(x, y)) { inA += lumaAt(a.rgba, 640, x, y); inB += lumaAt(b.rgba, 640, x, y); nIn++; }
    }
    edgeA /= nEdge; edgeB /= nEdge; inA /= nIn; inB /= nIn;
    console.log(`     outline: edge-band luma ${edgeA.toFixed(1)} -> ${edgeB.toFixed(1)}, interior ${inA.toFixed(1)} -> ${inB.toFixed(1)}`);
    check(edgeB < edgeA - 20, 'pixel: outline darkens the rectangle border band by > 20 luma');
    check(Math.abs(inB - inA) < 1, 'pixel: outline leaves the rectangle interior unchanged');
  }

  // Deterministic: same input + settings -> identical bytes.
  {
    const a = pixel(cv, shapes, { pixelSize: 6, colors: 8 }), b = pixel(cv, shapes, { pixelSize: 6, colors: 8 });
    check(a.rgba.every((v, i) => v === b.rgba[i]), 'pixel: repeat runs give identical output (seeded k-means)');
  }

  // Alpha: opaque in -> alpha 255; transparent in -> transparent out; fully transparent -> empty palette.
  {
    const a = pixel(cv, gradient, {});
    let all255 = true; for (let i = 3; i < a.rgba.length; i += 4) if (a.rgba[i] !== 255) { all255 = false; break; }
    check(all255, 'pixel: opaque input gives alpha 255 everywhere');
    const half = rgbaImage(64, 64, (x) => (x < 32 ? [0, 200, 0, 255] : [0, 0, 0, 0]));
    const h = pixel(cv, half, { pixelSize: 4, colors: 4 });
    check(h.rgba[3] === 255 && h.rgba[(63) * 4 + 3] === 0 && h.palette.length === 1 && h.palette[0] === '#00c800',
      `pixel: left-opaque/right-transparent keeps alpha per block, palette ${JSON.stringify(h.palette)}`);
    const none = pixel(cv, rgbaImage(32, 32, () => [0, 0, 0, 0]), {});
    check(none.palette.length === 0 && none.rgba.every((v) => v === 0), 'pixel: fully transparent input degrades to an empty result');
  }

  // Settings are clamped to contract ranges; tiny images work.
  {
    const r = pixel(cv, rgbaImage(3, 2, (x) => [x * 100, 0, 0]), { pixelSize: 999, colors: 999 });
    check(r.width === 3 && r.height === 2 && r.palette.length === 1, 'pixel: pixelSize/colors clamped (999 -> 32), 3x2 input OK');
    let threw = false; try { pixel(cv, { data: new Uint8ClampedArray(10), width: 5, height: 5 }, {}); } catch (e) { threw = e instanceof Error; }
    check(threw, 'pixel: wrong buffer length throws a readable Error');
  }

  // ---------------- ascii ----------------
  {
    const grad = rgbaImage(400, 200, (x) => { const v = Math.round((x / 399) * 255); return [v, v, v]; });
    const a = ascii(cv, grad, { columns: 40 });
    const lines = a.text.split('\n');
    check(a.columns === 40 && a.rows === 10 && lines.length === 10 && lines.every((l) => l.length === 40),
      `ascii: 400x200 at 40 columns -> 40x${a.rows} (round(40*200/400*0.5) = 10)`);
    check(lines[0][0] === '@' && lines[0][39] === ' ', `ascii: dark -> '@', light -> ' '   "${lines[0]}"`);
    const inv = ascii(cv, grad, { columns: 40, invert: true }).text.split('\n')[0];
    check(inv[0] === ' ' && inv[39] === '@', `ascii invert: dark -> ' ', light -> '@'  "${inv}"`);
    const d = ascii(cv, shapes, {});
    check(d.columns === 100 && d.rows === Math.round(100 * 480 / 640 * 0.5), `ascii defaults: 100 columns x ${d.rows} rows`);
    const c = ascii(cv, grad, { columns: 5 });
    check(c.columns === 40, 'ascii: columns clamped to 40..200');
    // Contract v1.2 row cap: 1x2048 at 200 columns would be round(200*2048*0.5) = 204800 rows uncapped.
    const t0 = performance.now();
    const tall = ascii(cv, rgbaImage(1, 2048, (x, y) => [y >> 3, y >> 3, y >> 3]), { columns: 200 });
    const tallMs = performance.now() - t0;
    const tl = tall.text.split('\n');
    check(tall.rows === 400 && tl.length === 400 && tl.every((l) => l.length === 200) && tall.columns === 200,
      `ascii: 1x2048 at 200 columns is capped to 200x${tall.rows} (${tall.text.length} chars, ${tallMs.toFixed(1)} ms)`);
    check(tl[0][0] === '@' && tl[399][0] === ' ', 'ascii: capped tall image still runs dark (top) -> light (bottom)');
    const just = ascii(cv, rgbaImage(100, 800, () => [128, 128, 128]), { columns: 100 });
    check(just.rows === 400, 'ascii: 100x800 at 100 columns gives exactly 400 rows (at the cap, not over it)');
    const clear = ascii(cv, rgbaImage(200, 100, () => [0, 0, 0, 0]), { columns: 40 });
    check(/^[ \n]+$/.test(clear.text), 'ascii: transparent pixels read as light (spaces), not black');
  }

  // ---------------- leak check: 30 mixed runs ----------------
  {
    const photo640 = photoLike(640, 480);
    pixel(cv, photo640, { outline: true }); ascii(cv, photo640, {}); // warm-up (heap may grow once)
    const before = cv.HEAPU8.length;
    for (let i = 0; i < 30; i++) {
      pixel(cv, photo640, { pixelSize: 2 + (i % 31), colors: 2 + (i % 31), outline: i % 2 === 0 });
      ascii(cv, photo640, { columns: 40 + i * 5, invert: i % 2 === 1 });
    }
    check(cv.HEAPU8.length === before, `heap: cv.HEAPU8.length unchanged over 30 pixel+ascii runs (${before} -> ${cv.HEAPU8.length})`);
  }

  // ---------------- timings ----------------
  {
    const p640 = photoLike(640, 480), p2048 = photoLike(2048, 1536);
    const t = {
      pixel640: time(() => pixel(cv, p640, {})),
      pixel640outline: time(() => pixel(cv, p640, { outline: true })),
      pixel2048: time(() => pixel(cv, p2048, {})),
      pixel2048max: time(() => pixel(cv, p2048, { pixelSize: 2, colors: 32, outline: true }), 3),
      ascii640: time(() => ascii(cv, p640, {})),
      ascii2048: time(() => ascii(cv, p2048, { columns: 200 })),
    };
    const r = pixel(cv, p2048, {});
    check(r.width === 2048 && r.height === 1536 && distinctColors(r.rgba) <= 16, '2048x1536 default: size kept, <= 16 colours');
    check(t.pixel2048 < 2000, `2048x1536 pixel default under 2 s (worker job timeout is 20 s)`);
    console.log('TIMINGS (median ms, Node ' + process.version + '):', JSON.stringify(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, +v.toFixed(1)]))));
  }

  console.log(failures ? `\n${failures} FAILED` : '\nPASS pipelines.node.js');
  process.exit(failures ? 1 : 0);
}).catch((e) => { console.error('FAIL (crash):', e); process.exit(1); });
