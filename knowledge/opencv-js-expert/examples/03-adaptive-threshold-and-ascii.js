/**
 * Example 03: adaptive threshold under uneven lighting, then ASCII art from brightness.
 *
 * Shows:
 *  - why adaptiveThreshold beats a single global threshold when lighting changes across the photo;
 *  - blockSize must be odd (3, 5, 7, ...) and the input must be 8-bit single-channel;
 *  - the ASCII mapping: downscale with INTER_AREA to columns × rows, where rows ≈ columns × (h/w) × 0.5
 *    because characters are about twice as tall as they are wide.
 *
 * Official references:
 *  - Thresholding: https://docs.opencv.org/4.13.0/d7/dd0/tutorial_js_thresholding.html
 *  - Geometric transformations (resize, INTER_AREA for shrinking):
 *    https://docs.opencv.org/4.13.0/dd/d52/tutorial_js_geometric_transformations.html
 *  - Basic operations (Mat.data / data access): https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html
 *
 * Run the self-test:  OPENCV_JS=/path/to/opencv.js node 03-adaptive-threshold-and-ascii.js
 */
const RAMP = '@%#*+=-:. '; // dark → light

function binarize(cv, imageData, { blockSize = 31, C = 10 } = {}) {
  if (blockSize % 2 === 0 || blockSize < 3) throw new Error('blockSize must be odd and >= 3');
  const src = cv.matFromImageData(imageData), gray = new cv.Mat(), global = new cv.Mat(), adaptive = new cv.Mat();
  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.threshold(gray, global, 127, 255, cv.THRESH_BINARY);
    cv.adaptiveThreshold(gray, adaptive, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, blockSize, C);
    return { global: new Uint8Array(global.data), adaptive: new Uint8Array(adaptive.data), w: gray.cols, h: gray.rows };
  } finally { src.delete(); gray.delete(); global.delete(); adaptive.delete(); }
}

function toAscii(cv, imageData, { columns = 80, invert = false } = {}) {
  const cols = Math.max(10, Math.min(200, columns)); // cap at 200 so the DOM stays fast
  const rows = Math.max(1, Math.round(cols * (imageData.height / imageData.width) * 0.5));
  const ramp = invert ? [...RAMP].reverse().join('') : RAMP;
  const src = cv.matFromImageData(imageData), gray = new cv.Mat(), small = new cv.Mat();
  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.resize(gray, small, new cv.Size(cols, rows), 0, 0, cv.INTER_AREA);
    const d = small.data; // Uint8Array view into the Wasm heap: read it now
    const lines = [];
    for (let y = 0; y < rows; y++) {
      let line = '';
      for (let x = 0; x < cols; x++) line += ramp[Math.min(ramp.length - 1, Math.floor((d[y * cols + x] / 256) * ramp.length))];
      lines.push(line);
    }
    return { text: lines.join('\n'), columns: cols, rows };
  } finally { src.delete(); gray.delete(); small.delete(); }
}

if (typeof module !== 'undefined') module.exports = { binarize, toAscii, RAMP };

if (typeof require !== 'undefined' && require.main === module) {
  const { loadCv, syntheticImage, assert } = require('./_node-helpers.js');
  loadCv().then(({ cv }) => {
    // "Text on paper under a lamp": paper brightness falls from 250 (left) to 60 (right);
    // dark ink bars are 40 levels darker than the paper around them.
    const W = 300, H = 120;
    const paper = (x) => 250 - (190 * x) / W;
    const isInk = (x, y) => y > 50 && y < 70 && x % 30 < 10;
    const img = syntheticImage(W, H, (x, y) => Math.round(paper(x) - (isInk(x, y) ? 40 : 0)));

    const b = binarize(cv, img);
    const inkErrors = (mask) => { // count ink pixels classified as white (should be black)
      let e = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isInk(x, y) && mask[y * W + x] === 255) e++; return e;
    };
    const paperErrorsRight = (mask) => { // paper on the dark right half classified as black
      let e = 0; for (let y = 0; y < 40; y++) for (let x = W / 2; x < W; x++) if (mask[y * W + x] === 0) e++; return e;
    };
    console.log('global:   ink→white', inkErrors(b.global), ' dark paper→black', paperErrorsRight(b.global));
    console.log('adaptive: ink→white', inkErrors(b.adaptive), ' dark paper→black', paperErrorsRight(b.adaptive));
    assert(paperErrorsRight(b.global) > 1000, 'global threshold should fail on the dark side');
    assert(paperErrorsRight(b.adaptive) < 100 && inkErrors(b.adaptive) < inkErrors(b.global) + 200, 'adaptive should handle uneven light');
    let threw = false; try { binarize(cv, img, { blockSize: 30 }); } catch { threw = true; }
    assert(threw, 'even blockSize must be rejected');

    const grad = syntheticImage(200, 100, (x) => Math.round((x / 199) * 255)); // dark → light, left → right
    const a = toAscii(cv, grad, { columns: 40 });
    console.log(a.text.split('\n')[0]);
    assert(a.rows === 10 && a.columns === 40, 'rows = cols * h/w * 0.5');
    assert(a.text[0] === '@' && a.text.split('\n')[0].endsWith(' '), 'dark maps to @, light maps to space');
    console.log('PASS 03-adaptive-threshold-and-ascii');
  });
}
