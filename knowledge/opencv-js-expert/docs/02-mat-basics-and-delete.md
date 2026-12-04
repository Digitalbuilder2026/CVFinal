# cv.Mat, MatVector, data access and delete()

**Sources:**
- OpenCV, *Basic Operations on Images*: https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html
- OpenCV, *Using OpenCV.js* (delete note): https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
- Emscripten embind memory management: https://emscripten.org/docs/porting/connecting_cpp_and_javascript/embind.html#memory-management

## Properties
`src.cols`, `src.rows`, `src.size().width/height`, `src.depth()`, `src.channels()`, `src.type()`.
Official tip: "**src.type() is very important while debugging because a large number of errors in OpenCV.js code are caused by invalid data type.**"

## Constructors and factories (official list)
```js
new cv.Mat();                         // empty
new cv.Mat(size, type);
new cv.Mat(rows, cols, type);
new cv.Mat(rows, cols, type, new cv.Scalar());
cv.Mat.zeros(rows, cols, type); cv.Mat.ones(rows, cols, type); cv.Mat.eye(rows, cols, type);
cv.matFromArray(rows, cols, type, array);  // e.g. cv.matFromArray(2, 2, cv.CV_8UC1, [1, 2, 3, 4])
cv.matFromImageData(imgData);              // from canvas ImageData (works in a worker)
```
Copy with `src.clone()` or `src.copyTo(dst, mask)`. Convert with `src.convertTo(dst, rtype, alpha = 1, beta = 0)`.

## Typed-array views (official table)
| Property | C++ type | JS typed array | Mat type |
|---|---|---|---|
| `data` | uchar | Uint8Array | CV_8U |
| `data8S` | char | Int8Array | CV_8S |
| `data16U` | ushort | Uint16Array | CV_16U |
| `data16S` | short | Int16Array | CV_16S |
| `data32S` | int | Int32Array | CV_32S |
| `data32F` | float | Float32Array | CV_32F |
| `data64F` | double | Float64Array | CV_64F |

These are views into the Wasm heap. Copy what you need (`new Uint8ClampedArray(mat.data)`) before deleting the Mat, and don't keep views across calls that may grow the heap.

## MatVector (official snippet)
```js
let mat = new cv.Mat();
let matVec = new cv.MatVector();
matVec.push_back(mat);
let cnt = matVec.get(0);
mat.delete(); matVec.delete(); cnt.delete();
```
"**Don't forget to delete cv.Mat, cv.MatVector and cnt (the Mat you get from MatVector) when you don't want to use them any more.**"

## Why delete() matters
"You have to call delete method of cv.Mat to free memory allocated in Emscripten's heap." The JS garbage collector never frees it. Verified: 40 × 4 MB Mats without `delete()` grew the heap by 128 MB; with `delete()`, 0 MB. All three examples check that `cv.HEAPU8.length` stays the same across runs.

## Pattern
Create Mats at the top, put the work in `try`, and delete everything in `finally`, including Mats from `vec.get(i)` and from `getPerspectiveTransform`. Return plain JS values, never Mats. See `../examples/*.js`.
