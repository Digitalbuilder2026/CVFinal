# Geometric transformations: resize and perspective warp

**Source:** OpenCV, *Geometric Transformations of Images*: https://docs.opencv.org/4.13.0/dd/d52/tutorial_js_geometric_transformations.html

## Scaling
- "Preferable interpolation methods are **cv.INTER_AREA** for shrinking and **cv.INTER_CUBIC** (slow) & **cv.INTER_LINEAR** for zooming."
- `cv.resize(src, dst, dsize, fx = 0, fy = 0, interpolation = cv.INTER_LINEAR)`. "Either dsize or both fx and fy must be non-zero."
- For pixel art, shrink with `INTER_AREA` (averages blocks) and enlarge with `INTER_NEAREST` (keeps hard pixel edges; not one of the zoom methods recommended above, chosen on purpose for the look).

## Perspective transformation (official)
- "you need a 3x3 transformation matrix. Straight lines will remain straight even after the transformation."
- "you need 4 points on the input image and corresponding points on the output image. Among these 4 points, 3 of them should not be collinear."
- `cv.getPerspectiveTransform(src, dst)`: "coordinates of quadrangle vertices in the source image" → "in the destination image." It returns a Mat, so **delete it**.
- `cv.warpPerspective(src, dst, M, dsize, flags = cv.INTER_LINEAR, borderMode = cv.BORDER_CONSTANT, borderValue = new cv.Scalar())`
  - `M`: "3 × 3 transformation matrix (cv.CV_64FC1 type)." `dsize`: "size of the output image."
  - `flags`: "cv.INTER_LINEAR or cv.INTER_NEAREST", plus optional `WARP_INVERSE_MAP`.

## Points as Mats
Build the 4-point inputs as `cv.matFromArray(4, 1, cv.CV_32FC2, [x0,y0, x1,y1, x2,y2, x3,y3])`, in the **same corner order** for source and destination (TL, TR, BR, BL). See `../examples/02-perspective-warp.js` (`orderCorners`).
