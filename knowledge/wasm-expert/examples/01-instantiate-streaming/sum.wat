;; sum.wat: a tiny module that sums `len` bytes starting at `ptr` in its own linear memory.
;; Compile: npx -p wabt wat2wasm sum.wat -o sum.wasm   (or the wabt npm package, as scripts/run_knowledge_examples.js does)
(module
  (memory (export "memory") 1 16)            ;; 1 page = 64 KiB initial, 16 pages max
  (func (export "sum") (param $ptr i32) (param $len i32) (result i32)
    (local $i i32) (local $acc i32)
    (block $done
      (loop $next
        (br_if $done (i32.ge_u (local.get $i) (local.get $len)))
        (local.set $acc (i32.add (local.get $acc)
          (i32.load8_u (i32.add (local.get $ptr) (local.get $i)))))
        (local.set $i (i32.add (local.get $i) (i32.const 1)))
        (br $next)))
    (local.get $acc)))
