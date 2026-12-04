/**
 * Pixel-art pipeline (classic script; loaded by the worker with importScripts('pipelines/pixel.js')).
 * No DOM, no import/export. Attaches to self.Pipelines.pixel, and to module.exports in Node.
 *
 * Steps (what happens to the pixels):
 *  1. RGBA -> RGB. If the photo has transparency, colours are premultiplied by alpha first, so that
 *     area-averaging does not pull edge blocks towards the (usually black) colour of invisible pixels.
 *  2. Shrink by `pixelSize` with INTER_AREA: each output pixel is the average of one block, which
 *     removes noise and aliasing (no pre-blur needed).
 *  3. Colour quantization with cv.kmeans (K = colors, or colors - 1 when the outline takes one slot).
 *     The RNG is seeded and training is capped at MAX_TRAIN samples, so the result is repeatable and
 *     the cost does not grow with the photo; every block is then assigned to its nearest centre.
 *  4. Optional outline: Canny on the gray version of the quantized small image; palette boundaries
 *     are clean steps, so Canny fires exactly where two colour regions meet. Edge pixels get one
 *     dark outline colour.
 *  5. Nearest-neighbour upscale by the integer factor `pixelSize` (hard square pixels), cropped to the
 *     input size. Output alpha: 255 for opaque inputs; for transparent inputs, each block is either
 *     fully opaque or fully transparent (alpha >= 128 -> 255), which is how pixel art handles alpha.
 *
 * Contract v1: pixel(cv, {data,width,height}, {pixelSize 2..32 = 8, colors 2..32 = 16, outline = false})
 *   -> { rgba: Uint8ClampedArray (width*height*4), width, height, palette: string[] ('#rrggbb') }
 * Every Mat is deleted in `finally`; only plain data is returned.
 */
(function () {
  'use strict';

  const MAX_TRAIN = 20000; // k-means training samples; ~256x192 blocks at most in practice
  const SEED = 0x2840; // fixed RNG seed: same photo + settings -> same palette

  function clampInt(v, lo, hi, dflt) {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
  }

  /** OpenCV.js throws plain numbers (pointers); turn them into readable Errors. */
  function toError(cv, e) {
    if (typeof e === 'number' && cv && typeof cv.exceptionFromPtr === 'function') {
      try { return new Error('OpenCV: ' + cv.exceptionFromPtr(e).msg); } catch (_) { /* fall through */ }
    }
    return e instanceof Error ? e : new Error(String(e));
  }

  const hex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

  /**
   * Turn a photo into retro pixel art.
   * @param {object} cv  Initialised OpenCV.js runtime.
   * @param {{data: Uint8ClampedArray|Uint8Array, width: number, height: number}} imageData RGBA input.
   * @param {{pixelSize?: number, colors?: number, outline?: boolean}} [settings]
   * @returns {{rgba: Uint8ClampedArray, width: number, height: number, palette: string[]}}
   * @throws {Error} on invalid input or an OpenCV failure (numeric errors are decoded).
   */
  function pixel(cv, imageData, settings) {
    const s = settings || {};
    const pixelSize = clampInt(s.pixelSize, 2, 32, 8);
    const colors = clampInt(s.colors, 2, 32, 16);
    const outline = !!s.outline;
    const W = (imageData && imageData.width) | 0, H = (imageData && imageData.height) | 0;
    if (!(W > 0 && H > 0) || !imageData.data || imageData.data.length !== W * H * 4) {
      throw new Error('pixel: expected RGBA image data of width*height*4 bytes');
    }

    const sw = Math.ceil(W / pixelSize), sh = Math.ceil(H / pixelSize), n = sw * sh;
    const src0 = imageData.data;

    // Is there any transparency? (One cheap pass; most photos are opaque.)
    let hasAlpha = false;
    for (let i = 3; i < src0.length; i += 4) if (src0[i] !== 255) { hasAlpha = true; break; }

    let src = null, small = null, samples = null, labels = null, centers = null;
    let gray = null, edges = null, smallRgba = null, big = null;
    try {
      // ---- 1-2. RGBA -> RGB, shrink with INTER_AREA ----
      let input = imageData;
      if (hasAlpha) {
        const pm = new Uint8ClampedArray(src0.length);
        for (let i = 0; i < src0.length; i += 4) {
          const a = src0[i + 3];
          pm[i] = (src0[i] * a + 127) / 255; pm[i + 1] = (src0[i + 1] * a + 127) / 255;
          pm[i + 2] = (src0[i + 2] * a + 127) / 255; pm[i + 3] = a;
        }
        input = { data: pm, width: W, height: H };
      }
      src = cv.matFromImageData(input); // CV_8UC4, RGBA
      small = new cv.Mat();
      cv.resize(src, small, new cv.Size(sw, sh), 0, 0, cv.INTER_AREA);
      src.delete(); src = null; // free the full-size copy early (up to 16 MB at 2048x2048)

      // Copy block colours out of the heap now (views die when the heap grows).
      const sd = small.data;
      const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
      const A = new Uint8Array(n); // 0 or 255 per block
      // Visible blocks: all of them for opaque photos (idx = null, block t is index t); otherwise a
      // compact index list, so the k-means and assignment loops skip transparent blocks.
      let idx = null, nVis = n;
      if (!hasAlpha) {
        for (let i = 0; i < n; i++) { R[i] = sd[i * 4]; G[i] = sd[i * 4 + 1]; B[i] = sd[i * 4 + 2]; A[i] = 255; }
      } else {
        idx = new Uint32Array(n); nVis = 0;
        for (let i = 0; i < n; i++) {
          const a = sd[i * 4 + 3];
          let r = sd[i * 4], g = sd[i * 4 + 1], b = sd[i * 4 + 2];
          if (a > 0) { r = Math.min(255, (r * 255) / a); g = Math.min(255, (g * 255) / a); b = Math.min(255, (b * 255) / a); }
          R[i] = r; G[i] = g; B[i] = b;
          A[i] = a >= 128 ? 255 : 0;
          if (A[i]) idx[nVis++] = i;
        }
      }
      small.delete(); small = null;

      const out = new Uint8ClampedArray(W * H * 4); // all transparent until filled
      if (nVis === 0) {
        return { rgba: out, width: W, height: H, palette: [] }; // nothing visible: degrade gracefully
      }

      // ---- 3. k-means colour quantization ----
      const kWanted = outline ? Math.max(1, colors - 1) : colors;
      const stride = Math.max(1, Math.ceil(nVis / MAX_TRAIN));
      const nTrain = Math.ceil(nVis / stride);
      const K = Math.min(kWanted, nTrain);
      samples = new cv.Mat(nTrain, 3, cv.CV_32F);
      const f = samples.data32F;
      for (let t = 0; t < nTrain; t++) {
        const i = idx ? idx[t * stride] : t * stride;
        f[t * 3] = R[i]; f[t * 3 + 1] = G[i]; f[t * 3 + 2] = B[i];
      }
      labels = new cv.Mat(); centers = new cv.Mat();
      cv.setRNGSeed(SEED);
      const criteria = new cv.TermCriteria(cv.TermCriteria_EPS + cv.TermCriteria_MAX_ITER, 10, 1.0);
      cv.kmeans(samples, K, labels, criteria, 3, cv.KMEANS_PP_CENTERS, centers);
      const cf = centers.data32F;
      // Rounded centre colours, flat: [r0,g0,b0, r1,g1,b1, ...] (integers, so Float32 is exact).
      const C = new Float32Array(K * 3);
      for (let j = 0; j < K * 3; j++) C[j] = Math.max(0, Math.min(255, Math.round(cf[j])));

      // Assign every visible block to its nearest centre (squared RGB distance; first index wins ties).
      const q = new Uint8ClampedArray(n * 4); // quantized small image, RGBA
      for (let t = 0; t < nVis; t++) {
        const i = idx ? idx[t] : t;
        const r = R[i], g = G[i], b = B[i];
        let best = 0, bestD = Infinity;
        for (let k = 0, o = 0; k < K; k++, o += 3) {
          const dr = r - C[o], dg = g - C[o + 1], db = b - C[o + 2];
          const d = dr * dr + dg * dg + db * db;
          if (d < bestD) { bestD = d; best = o; }
        }
        q[i * 4] = C[best]; q[i * 4 + 1] = C[best + 1]; q[i * 4 + 2] = C[best + 2]; q[i * 4 + 3] = 255;
      }

      // ---- 4. Optional outline ----
      if (outline) {
        smallRgba = new cv.Mat(sh, sw, cv.CV_8UC4);
        smallRgba.data.set(q);
        gray = new cv.Mat(); edges = new cv.Mat();
        cv.cvtColor(smallRgba, gray, cv.COLOR_RGBA2GRAY);
        cv.Canny(gray, edges, 50, 150); // quantized image has clean steps: no blur needed
        // Outline colour: the darkest palette colour, pushed towards black so it reads as a line.
        let d0 = 0;
        for (let o = 3; o < K * 3; o += 3) if (luma(C[o], C[o + 1], C[o + 2]) < luma(C[d0], C[d0 + 1], C[d0 + 2])) d0 = o;
        const oc = [C[d0], C[d0 + 1], C[d0 + 2]].map((v) => Math.round(v * 0.35));
        const e = edges.data;
        for (let i = 0; i < n; i++) {
          if (e[i] && A[i]) { q[i * 4] = oc[0]; q[i * 4 + 1] = oc[1]; q[i * 4 + 2] = oc[2]; }
        }
        gray.delete(); gray = null; edges.delete(); edges = null;
      }

      // Apply block alpha (transparent blocks stay 0,0,0,0) and collect the palette from what is
      // actually drawn: the outline can cover every block of a (blended edge) colour.
      const seen = new Map();
      for (let i = 0; i < n; i++) {
        if (!A[i]) { q[i * 4] = q[i * 4 + 1] = q[i * 4 + 2] = q[i * 4 + 3] = 0; continue; }
        const key = (q[i * 4] << 16) | (q[i * 4 + 1] << 8) | q[i * 4 + 2];
        if (!seen.has(key)) seen.set(key, [q[i * 4], q[i * 4 + 1], q[i * 4 + 2]]);
      }
      const finalPalette = [...seen.values()];

      // ---- 5. Nearest-neighbour upscale by the integer factor, crop to W x H ----
      if (!smallRgba) smallRgba = new cv.Mat(sh, sw, cv.CV_8UC4);
      smallRgba.data.set(q);
      big = new cv.Mat();
      const BW = sw * pixelSize, BH = sh * pixelSize;
      cv.resize(smallRgba, big, new cv.Size(BW, BH), 0, 0, cv.INTER_NEAREST);
      const bd = big.data;
      if (BW === W) out.set(bd.subarray(0, W * H * 4));
      else for (let y = 0; y < H; y++) out.set(bd.subarray(y * BW * 4, y * BW * 4 + W * 4), y * W * 4);

      finalPalette.sort((a, b) => luma(a[0], a[1], a[2]) - luma(b[0], b[1], b[2])); // dark -> light
      return { rgba: out, width: W, height: H, palette: finalPalette.map((c) => hex(c[0], c[1], c[2])) };
    } catch (e) {
      throw toError(cv, e);
    } finally {
      for (const m of [src, small, samples, labels, centers, gray, edges, smallRgba, big]) {
        if (m && !m.isDeleted()) m.delete();
      }
    }
  }

  const g = typeof self !== 'undefined' ? self : globalThis;
  g.Pipelines = g.Pipelines || {};
  g.Pipelines.pixel = pixel;
  if (typeof module !== 'undefined' && module.exports) module.exports = { pixel };
})();
