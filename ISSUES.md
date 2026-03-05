# Issues

## Open

### #1 — Add "Clear all artifacts" / bulk delete functionality
**Priority:** Low
**Context:** After ingesting a folder, all artifacts persist in the DB across page refreshes. There's no way to clear them all at once — only one-by-one delete via the x button on each card. Need a "Clear all" or "Reset" button, and possibly a way to delete by ingestion batch.

### #2 — Browser uploads don't preserve real file modification dates
**Priority:** High
**Context:** When files are uploaded via "browse folders" (webkitdirectory) or drag-and-drop, the browser's `File.lastModified` often returns the upload time instead of the real filesystem modification time. This causes all artifacts to show today's date, which breaks temporal clustering (PELT) since it relies on `file_modified_at` to place artifacts on the timeline.
**Workaround:** Use the local path input (`~/Desktop/semantic science exmaple 1`) which reads `stat.st_mtime` from the filesystem directly.
**Fix options:**
1. Clear existing artifacts (#1), re-ingest via local path input to get correct dates
2. Add a `POST /artifacts/fix-dates` endpoint (already stubbed) that backfills dates from original files on the host mount
3. Long-term: prefer local path ingestion over browser uploads, or find a way to pass reliable timestamps from the browser
