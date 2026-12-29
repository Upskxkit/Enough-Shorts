# Shorts Blocker

Browser extension (Brave, Edge, Chrome) that covers YouTube Shorts with a block
screen after N Shorts, for M minutes. No build step, no dependencies.

## Install

1. Open `brave://extensions` or `edge://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and pick this folder.
4. Refresh any YouTube tabs that were already open.

Click the extension icon to open the settings.

## Rules

- A Short counts once, after about 2 seconds on screen. Quick skips don't count.
- The block starts when Short N+1 comes on screen. The counter is shared by all tabs.
- The block survives refreshes and browser restarts. Settings are locked while it runs.
- The counter resets when a block ends, and at local midnight.
- Regular YouTube videos are never counted or blocked.

## Totals

- **Active period:** Shorts watched since the last block or midnight, against the limit in the settings.
- **Last 7 and 30 days:** today included. Only a number per day is stored, in the
  browser, and days older than 30 are deleted. A Short watched again in a new
  active period counts again.
- **Number on the icon:** Shorts left before the block, or the time left during one.

The `alarms` permission keeps that number current when no YouTube tab is open.

## Known limits

- Removing or disabling the extension bypasses the block.
- Private windows are not covered unless the extension is allowed there.
- A Short opened as `/watch?v=...` is treated as a regular video.

## Tests

    node --test test/logic.test.js
