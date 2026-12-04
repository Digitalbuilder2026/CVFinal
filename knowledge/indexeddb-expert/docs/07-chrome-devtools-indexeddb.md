# View and change IndexedDB data in Chrome DevTools

**Source:** Chrome for Developers, *View and change IndexedDB data*: https://developer.chrome.com/docs/devtools/storage/indexeddb (Kayce Basques; last updated 2019-03-18, UI names still match current Chrome)

## View
1. "Click the **Application** tab to open the **Application** panel. Expand the **IndexedDB** menu to see which databases are available."
   - An entry like `notes - https://mdn.github.io` "represents a database, where **notes** is the name of the database and **https://mdn.github.io** is the origin." Ours shows as `pixel-ascii-studio - https://<site>.netlify.app`.
2. "Click a database to see its origin and version number."
3. "Click an object store to see its key-value pairs."
   - "**Total entries** is the total number of key-value pairs in the object store."
   - "**Key generator value** is the next available key. This field is only shown when using key generators."
4. "Click a cell in the **Value** column to expand that value."
5. "Click an index … to sort the object store according to the values of that index."

## Refresh
"IndexedDB values in the **Application** panel do not update in real-time. Click **Refresh** when viewing an object store to refresh its data, or view a database and click **Refresh database** to refresh all data."

## Edit
"IndexedDB keys and values are not editable from the **Application** panel." Use a **Snippet** (stored JavaScript run in the page context) to edit data.

## Delete
- One entry: select it, then "Press the `Delete` key or click **Delete Selected**."
- All entries in a store: "Click **Clear object store**."
- A database: view it, then "Click **Delete database**."
- All IndexedDB storage: "Open the **Clear storage** pane. Make sure that the **IndexedDB** checkbox is enabled. Click **Clear site data**." (Current Chrome calls the pane **Storage**.)

## Use in this project
- QA check A8: the database is `pixel-ascii-studio`, version 1, with stores `projects`, `renders`, `settings`.
- A blocked upgrade (H6) shows up here as a database version lower than the app's `DB_VERSION`.
- The user-facing help text in the app links these exact steps.
