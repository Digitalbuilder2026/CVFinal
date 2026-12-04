# Canny edge detection

**Source:** OpenCV, *Canny Edge Detection*: https://docs.opencv.org/4.13.0/d7/de1/tutorial_js_canny.html

## The four stages (official theory)
1. **Noise reduction:** "edge detection is susceptible to noise in the image, first step is to remove the noise in the image with a 5x5 Gaussian filter."
2. **Intensity gradient:** a Sobel kernel in x and y gives the gradient magnitude and direction. "Gradient direction is always perpendicular to edges."
3. **Non-maximum suppression:** every pixel is checked to see whether "it is a local maximum in its neighborhood in the direction of gradient." The result is "a binary image with 'thin edges'."
4. **Hysteresis thresholding:** "Any edges with intensity gradient more than maxVal are sure to be edges and those below minVal are sure to be non-edges." Edges in between are kept only if "they are connected to 'sure-edge' pixels." "So it is very important that we have to select minVal and maxVal accordingly." This stage "also removes small pixels noises on the assumption that edges are long lines."

## Signature
`cv.Canny(image, edges, threshold1, threshold2, apertureSize = 3, L2gradient = false)`
- `image`: "8-bit input image."
- `edges`: "output edge map; single channels 8-bit image, which has the same size as image."
- `threshold1`, `threshold2`: "first/second threshold for the hysteresis procedure."
- `apertureSize`: "aperture size for the Sobel operator."
- `L2gradient`: if true, uses the exact √(Gx²+Gy²); otherwise |Gx|+|Gy|.

## Practical rules for this app
- Convert RGBA to gray first; blur lightly (5×5) before Canny on photos.
- Start with t1:t2 ≈ 1:2 to 1:3 (e.g. 50/150). (Canny thresholds are internal to the pipelines; v1 has no "Edge strength" slider.)
- Edges drive the pixel-art outline and the ASCII edge characters. For finding shapes, feed Canny's output (or a threshold) into `findContours`. See `../examples/01-canny-contours.js`.
