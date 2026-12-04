# imread / imshow and RGBA channel order

**Source:** OpenCV, *Getting Started with Images*: https://docs.opencv.org/4.13.0/df/d24/tutorial_js_image_display.html

- "We use **cv.imread (imageSource)** to read an image from html canvas or img element." It returns a "mat with channels stored in **RGBA order**."
- "It is different from native OpenCV because images returned and shown by the native **imread** and **imshow** have the channels stored in BGR order."
- **cv.imshow (canvasSource, mat)** "may scale the mat, depending on its depth":
  - "If the mat is 8-bit unsigned, it is displayed as is."
  - "If the mat is 16-bit unsigned or 32-bit integer, the pixels are divided by 256."
  - "If the mat is 32-bit floating-point, the pixel values are multiplied by 255."
- Official pattern: `let img = cv.imread(imageSource); cv.imshow(canvasOutput, img); img.delete();`

## For this app
- `imread` and `imshow` need the DOM, so they **can't run in our Web Worker**. In the worker, use `cv.matFromImageData({data, width, height})` for input. For output, copy `dst.data` into an `ImageData` → `OffscreenCanvas.putImageData` → `convertToBlob`.
- Always use `COLOR_RGBA2GRAY` / `COLOR_RGBA2RGB`, never the `BGR` variants used in C++ and Python tutorials.
- `imencode`/`imdecode` are not in the 4.13 opencv.js build (verified), so encode PNGs with canvas.
