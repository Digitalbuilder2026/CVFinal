# Thresholding: simple, Otsu and adaptive

**Source:** OpenCV, *Image Thresholding*: https://docs.opencv.org/4.13.0/d7/dd0/tutorial_js_thresholding.html

## Simple
- "If pixel value is greater than a threshold value, it is assigned one value (may be white), else it is assigned another value (may be black)."
- `cv.threshold(src, dst, thresh, maxval, type)` with types `THRESH_BINARY`, `THRESH_BINARY_INV`, `THRESH_TRUNC`, `THRESH_TOZERO`, `THRESH_OTSU`, `THRESH_TRIANGLE`.
- "Input image should be single channel only in case of cv.THRESH_OTSU or cv.THRESH_TRIANGLE flags." Combine with `+`: `cv.THRESH_BINARY + cv.THRESH_OTSU`; the `thresh` argument is then ignored (pass 0).

## Adaptive
- A global value "may not be good in all the conditions where image has different lighting conditions in different areas … the algorithm calculate the threshold for a small regions of the image … better results for images with varying illumination."
- `cv.adaptiveThreshold(src, dst, maxValue, adaptiveMethod, thresholdType, blockSize, C)`
  - `src`: "source 8-bit single-channel image."
  - `adaptiveMethod`: `cv.ADAPTIVE_THRESH_MEAN_C` or `cv.ADAPTIVE_THRESH_GAUSSIAN_C`.
  - `thresholdType`: "must be either cv.THRESH_BINARY or cv.THRESH_BINARY_INV."
  - `blockSize`: "size of a pixel neighborhood … 3, 5, 7, and so on" (**odd**).
  - `C`: "constant subtracted from the mean or weighted mean … Normally, it is positive but may be zero or negative as well."

## Measured in our example 03
On a page lit from one side, a global threshold of 127 turned 4,240 paper pixels black. Adaptive (Gaussian, block 31, C 10) turned 0 black. Use adaptive for the "1-bit" style and for auto-crop under real lighting.
