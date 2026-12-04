// Stand-in for the OpenCV worker: inverts colours and returns a PNG Blob made with OffscreenCanvas.
// The real app does the OpenCV pipeline here (see knowledge/wasm-expert/examples/03-opencv-worker).
self.onmessage = async (e) => {
  try {
    const t0 = performance.now();
    const { width, height, buf } = e.data;
    const px = new Uint8ClampedArray(buf);
    for (let i = 0; i < px.length; i += 4) { px[i] = 255 - px[i]; px[i + 1] = 255 - px[i + 1]; px[i + 2] = 255 - px[i + 2]; }
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext('2d').putImageData(new ImageData(px, width, height), 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    self.postMessage({ ok: true, result: { blob, ms: performance.now() - t0 } });
  } catch (err) {
    self.postMessage({ ok: false, error: String(err.message || err) });
  }
};
