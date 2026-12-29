# Enough Shorts privacy policy

Last updated: 29 December 2026

Enough Shorts limits how many YouTube Shorts are watched before a break. It has no
accounts, analytics, ads or servers. **Nothing it stores leaves the browser.**

## What is stored, and why

| Data | Why | How long |
|---|---|---|
| IDs of the Shorts watched in the active period, and when a Short was last on screen | To count each Short once and to know when a break is long enough | Until the counter resets: after a block, at midnight or after a long enough break. Old data is cleared the next time the extension updates the counter. |
| Number of Shorts watched per day, without video IDs | To show the 7-day and 30-day totals | Up to 30 days. Older days are removed the next time a Short is counted. |
| Start and end time of a block | To keep the block running after a refresh or restart | Until the counter resets |
| Settings, including the block screen text | To apply them | Until changed, or the extension is removed |
| A salted hash of the unlock PIN, if one is set. The PIN itself is not stored. | To check the PIN | Until the PIN is changed or removed, or the extension is removed |

Everything is kept in the browser's local extension storage on the device. Removing the
extension deletes it.

## What the extension can access

It runs only on `www.youtube.com` and `m.youtube.com`. It reads the page address to
recognise Shorts, and finds and pauses the video to cover it. It does not read YouTube
account details, comments or searches.

The unlock PIN is typed on the YouTube page itself, so use one that isn't used elsewhere.

## Sharing

No data is sold, shared or sent to anyone, including the developer. Use of the data
complies with the Chrome Web Store User Data Policy, including the Limited Use
requirements.

## Changes and contact

Changes to this policy will be published on this page with a new date.

Contact: [open an issue on GitHub](https://github.com/Upskxkit/Enough-Shorts/issues)
