# Custom headers on Netlify

**Source:** Netlify Docs, *Custom headers*: https://docs.netlify.com/manage/routing/headers/

## Two ways (use only one)
- "Save a plain text file called `_headers` to the publish directory of your site."
- "Add one or more `headers` tables to your Netlify configuration file. This method allows for more structured configuration."

## netlify.toml syntax
- "We use TOML's array of tables to specify each individual header rule." Keywords: "`for`: the path or URL where the headers will be added" and "`values`: a map of values to add to the response headers."
  ```toml
  [[headers]]
    for = "/*"
    [headers.values]
      X-Frame-Options = "DENY"
  ```
- "Header field names are case insensitive."
- Paths: "Wildcards (`*`) can be used at any place inside of a path segment to match any character." "Placeholders (`:placeholders`) can only be used at the start of a path segment." "Wildcards and placeholders cannot be within the same path segment."
- Multi-value headers in TOML use multi-line strings and are "collapsed into one header."

## Limitations (important for us)
- Custom headers "apply only to files Netlify serves from our own backing store." Not to proxies or functions (we have neither).
- Headers in `_headers` / `netlify.toml` "are global for all builds and cannot be scoped for specific branches or deploy contexts."
- These headers **can't** be set, because "Netlify's web servers need to set these headers to work properly": `Accept-Ranges`, `Age`, `Allow`, `Alt-Svc`, `Connection`, **`Content-Encoding`**, `Content-Length`, `Content-Range`, `Date`, `Location`, `Server`, `Set-Cookie`, `Trailer`, `Transfer-Encoding`, `Upgrade`.
  → We can't serve `opencv.js.gz` with `Content-Encoding: gzip` to make the browser unzip it. The worker unzips it with `DecompressionStream` instead.
