#!/usr/bin/env bash
# Example 03: fail the deploy check if any file in the publish folder is 10 MB or more.
# Netlify: "Files over 10 MB in size are not well-supported by our CDN and may fail to upload to our
# system, causing your entire deploy to fail."
#   https://docs.netlify.com/build/configure-builds/troubleshooting-tips/#large-files-or-sites
# Usage: bash 03-check-asset-sizes.sh [publish-dir]   (default: public)
set -euo pipefail
dir="${1:-public}"
limit=$((10 * 1000 * 1000))   # 10 MB; we fail at 10,000,000 bytes to stay safely under the limit
status=0
while IFS= read -r -d '' f; do
  size=$(wc -c < "$f")
  if [ "$size" -ge "$limit" ]; then
    echo "TOO BIG: $f ($size bytes). Gzip it (see opencv-4.13.0.js.gz) or split it." >&2
    status=1
  fi
done < <(find "$dir" -type f -print0)
[ "$status" -eq 0 ] && echo "OK: every file in $dir is under 10 MB"
exit "$status"
