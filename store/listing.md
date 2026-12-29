# Chrome Web Store listing

Copy each part into the matching field of the developer dashboard.

## Store listing tab

**Title:** Enough Shorts: Limit and Break Timer (comes from the manifest)

**Summary:** Blocks YouTube Shorts for a while after you watch too many. (comes from the manifest)

**Category:** Well-being, or Productivity if it isn't offered

**Language:** English

**Description:**

Opened YouTube for one Short and lost an hour? Enough Shorts lets you watch the number you choose, then makes you take a break.

HOW IT WORKS
1. Choose how many Shorts you want to allow, for example 10.
2. Watch as usual. The number on the icon shows how many are left.
3. When you reach the limit, the next Short is paused and covered by your own message and a countdown.

FEATURES
• Your limit, your break length and your own message
• Cover only the video, or the whole page
• An optional PIN to end a break early or change settings during one
• Totals for the last 7 and 30 days
• The counter starts over after a block, at midnight, or when you take a long enough break yourself
• Light and dark settings page

Regular YouTube videos are never counted or blocked.

PRIVATE BY DESIGN
No account, no analytics, no ads. Everything stays in your browser.

GOOD TO KNOW
• Works on YouTube Shorts only
• A Short counts after about 2 seconds on screen
• Turning off or removing the extension ends the block

Enough Shorts is an independent project and is not affiliated with or endorsed by YouTube or Google.

**Images** (in `store/images`):

- Screenshots: `screenshot-1.jpg`, `screenshot-2.jpg`, `screenshot-3.jpg`
- Small promo tile: `promo-tile.jpg`
- Store icon: `icons/icon-128.png`

## Privacy tab

**Single purpose:**
Limits YouTube Shorts: it counts the Shorts watched and blocks them for a set time once the user's limit is reached.

**Why `storage` is needed:**
Saves the user's settings, the current count, daily totals, the end time of a block and a hash of the optional PIN in the browser, so they survive a page refresh or browser restart.

**Why `alarms` is needed:**
Updates the number on the extension icon when a block's minutes pass or the counter resets, including when no YouTube tab is open.

**Why access to www.youtube.com and m.youtube.com is needed:**
The content script must run on YouTube to recognise a Short from the page address, count it, pause it and cover it. It runs on no other site.

**Remote code:** No. All code is in the package.

**Data usage:** local-only data must be declared too. Read each definition in the dashboard; these fit:

- **Web history:** yes. IDs of Shorts watched are stored in the browser.
- **Authentication information:** yes, if its description mentions PINs. Only a salted hash of the optional PIN is stored.
- Everything else: no.

The three statements below the list are true for this extension: data is not sold, not used for anything unrelated, and not used for credit or lending decisions.

**Privacy policy URL:** the public address of `store/privacy-policy.md`

## Distribution tab

- **Visibility:** Unlisted at first, Public after some days of real use
- **Price:** Free
