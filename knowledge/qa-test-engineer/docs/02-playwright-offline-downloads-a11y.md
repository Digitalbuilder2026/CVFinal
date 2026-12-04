# Offline, downloads and accessibility scans (Playwright docs)

**Sources:**
- Playwright, `BrowserContext.setOffline`: https://playwright.dev/docs/api/class-browsercontext#browser-context-set-offline
- Playwright, *Downloads*: https://playwright.dev/docs/downloads
- Playwright, *Accessibility testing*: https://playwright.dev/docs/accessibility-testing

## Offline
- `context.setOffline(offline)`: "Whether to emulate network being offline for the browser context."
- "Offline emulation affects HTTP requests, such as page navigations, `fetch()` and `XMLHttpRequest`." That is what our service-worker test needs.
- Recipe (QA example 03): visit online → `await navigator.serviceWorker.ready` → reload until `navigator.serviceWorker.controller` is set → `setOffline(true)` → reload → assert the page rendered.

## Downloads (Export PNG / TXT, acceptance A5)
- "For every attachment downloaded by the page, `page.on('download')` event is emitted."
- "Downloaded files are deleted when the browser context that produced them is closed."
- Pattern from the docs:
  ```js
  // Start waiting for download before clicking. Note no await.
  const downloadPromise = page.waitForEvent('download');
  await page.getByText('Download file').click();
  const download = await downloadPromise;
  await download.saveAs('/path/to/save/at/' + download.suggestedFilename());
  ```
  Then assert that `suggestedFilename()` ends with `.png` or `.txt` and that the saved file size is > 0.

## Accessibility
- Playwright plus `@axe-core/playwright` catches, for example, "Text that would be hard to read … due to poor color contrast", "UI controls and form elements without labels", and "Interactive elements with duplicate IDs".
- Disclaimer from the docs: "many accessibility problems can only be discovered through manual testing." Pair axe with Wren's manual review (`knowledge/ux-designer-apple-hig/examples/03-accessibility-review.md`).
- Usage: `const results = await new AxeBuilder({ page }).analyze(); expect(results.violations).toEqual([]);`
