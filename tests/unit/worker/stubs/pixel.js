/* Stub pixel pipeline for worker tests (same contract shape as public/js/pipelines/pixel.js).
 * settings.hang -> busy loop (job timeout test); settings.fail -> JS throw; settings.cvFail -> numeric OpenCV throw;
 * settings.leak -> deliberately skip delete() (proves the heap check can detect a leak). */
self.Pipelines = self.Pipelines || {};
self.Pipelines.pixel = function (cv, img, settings) {
  if (settings.hang) { for (;;) { /* never returns */ } }
  if (settings.fail) throw new Error('stub pipeline failed on purpose');
  const src = cv.matFromImageData(img);
  const gray = new cv.Mat();
  const out = new cv.Mat();
  try {
    if (settings.cvFail) { const one = new cv.Mat(4, 4, cv.CV_8UC1); try { cv.cvtColor(one, gray, cv.COLOR_RGBA2GRAY); } finally { one.delete(); } }
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.cvtColor(gray, out, cv.COLOR_GRAY2RGBA);
    return { rgba: new Uint8ClampedArray(out.data), width: out.cols, height: out.rows, palette: ['#000000', '#ffffff'] };
  } finally {
    if (!settings.leak) { src.delete(); gray.delete(); out.delete(); }
  }
};
