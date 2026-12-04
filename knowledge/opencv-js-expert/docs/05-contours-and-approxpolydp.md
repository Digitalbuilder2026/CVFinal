# Contours: findContours, drawContours, approxPolyDP

**Sources:**
- OpenCV, *Contours: Getting Started*: https://docs.opencv.org/4.13.0/d5/daa/tutorial_js_contours_begin.html
- OpenCV, *Contour Features*: https://docs.opencv.org/4.13.0/dc/dcf/tutorial_js_contour_features.html

## What contours are (official)
- "a curve joining all the continuous points (along the boundary), having same color or intensity."
- "For better accuracy, use binary images. So before finding contours, apply threshold or canny edge detection."
- "Since opencv 3.2 source image is not modified by this function."
- "**finding contours is like finding white object from black background.** So remember, object to be found should be white and background should be black."

## Signatures
`cv.findContours(image, contours, hierarchy, mode, method, offset = new cv.Point(0, 0))`
- `image`: "source, an 8-bit single-channel image. Non-zero pixels are treated as 1's."
- `contours`: a `cv.MatVector`. `hierarchy`: a `cv.Mat` with "as many elements as the number of contours."
- `mode`: retrieval mode (`cv.RETR_EXTERNAL` keeps outer contours only). `method`: approximation.

`cv.drawContours(image, contours, contourIdx, color, thickness = 1, lineType = cv.LINE_8, hierarchy, maxLevel, offset)`
- "If [contourIdx] is negative, all the contours are drawn." "If [thickness] is negative, the contour interiors are drawn."

**Approximation method:** with `CHAIN_APPROX_NONE` "all the boundary points are stored". `cv.CHAIN_APPROX_SIMPLE` "removes all redundant points and compresses the contour, thereby saving memory." A straight line needs only its two end points.

`cv.approxPolyDP(curve, approxCurve, epsilon, closed)`
- `epsilon`: "the maximum distance between the original curve and its approximation." Common choice: `0.02 * cv.arcLength(cnt, true)`.
- `closed`: "If true, the approximated curve is closed."
- Also used: `cv.contourArea(cnt)`, `cv.arcLength(cnt, true)`, `cv.boundingRect(cnt)`.

## Memory
`contours` and `hierarchy` must be deleted, **and so must every `contours.get(i)`**, which is a new Mat each time. See the MatVector note in `02-mat-basics-and-delete.md`.

## Used for
- Example 01: count shapes and describe them by vertex count (4 = rectangle).
- Example 02: the largest 4-vertex contour is the page or poster for auto-crop.
