# Enough Shorts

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
- The block survives refreshes and browser restarts.
- Settings can be changed during a block, with the PIN if one is set. Turning blocking
  off lifts the block. A new limit or length applies to the next one.
- The counter resets when a block ends, at local midnight, and after a break from
  Shorts as long as the block length. A Short that is still playing is not a break.
- **Block area:** "Video only" covers just the Short, "Full page" covers everything. If the
  video can't be found for 3 seconds, the full page is covered.
- Regular YouTube videos are never counted or blocked.

## Unlock PIN

Optional, 4 to 8 digits, set up once on the settings page. After that, the key button
at the top of the page opens a window to change or remove it. With a PIN set:

- **Unlock with PIN** on the block screen ends the block and restarts the counter.
- Changing any setting during a block needs the PIN.
- Changing or removing the PIN needs the current one.

Only a salted hash is stored. A forgotten PIN can't be recovered: the block still
ends on time, and reinstalling the extension clears the PIN, settings and totals.

## Totals

- **Active period:** Shorts watched since the last reset, against the limit in the settings.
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

    node --test test/logic.test.js test/pin.test.js
