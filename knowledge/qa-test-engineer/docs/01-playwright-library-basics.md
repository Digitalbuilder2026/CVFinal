# Playwright as a library: browser, context, page (Playwright docs)

**Sources:**
- Playwright, *Library*: https://playwright.dev/docs/library
- Playwright, `BrowserContext`: https://playwright.dev/docs/api/class-browsercontext
- Playwright, `Page`: https://playwright.dev/docs/api/class-page

## Library vs Test runner
- "Playwright Library provides unified APIs for launching and interacting with browsers, while Playwright Test provides all this plus a fully managed end-to-end Test Runner."
- "Under most circumstances, for end-to-end testing, you'll want to use `@playwright/test`." Our examples use the **library** (`require('playwright')`), so they run with plain `node` and no config. Switch to `@playwright/test` when the suite grows.

## Contexts are isolated profiles
- "Playwright allows creating isolated non-persistent browser contexts with `browser.newContext`. Non-persistent browser contexts don't write any browsing data to disk."
- So within one context, IndexedDB and the service worker survive `page.reload()`. A **new** context starts empty. QA example 02 checks both.

## Events for catching problems
- `page.on('console', msg => …)`: "Emitted when JavaScript within the page calls one of console API methods." Fail on `msg.type() === 'error'`.
- `page.on('pageerror', err => …)`: "Emitted when an uncaught exception happens within the page."

## Waiting without hanging
- `page.waitForFunction(fn, arg, { timeout })`: "Returns when the expression returns a truthy value." Always pass a timeout equal to the app's own timeout (20 s per job), so a hang becomes a clear test failure.

## Files
- `page.setInputFiles` is **discouraged**: "Use locator-based `Locator.setInputFiles` instead." For example:
  `await page.locator('#file').setInputFiles({ name, mimeType, buffer })`. Buffers mean the fixtures need no binary files in the repo.
