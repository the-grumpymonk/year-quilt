# Year Quilt

A quilt that grows one square every day. (Working name. Version 2: new square rules, palettes, a phone app and a shared family quilt.)

**On this computer:** choose **Year Quilt** in the app launcher.
**On a phone:** built and tested here, but **not online yet**. See `DEPLOY.md` for the one thing Ric needs to do.

## How a day becomes a square
| What happened | What it changes |
| --- | --- |
| Temperature | The shade, from the coolest to the warmest of five fabrics |
| Weather | The pattern: rain is slanted strips, wind a pinwheel, snow a snowball, and so on |
| How it felt | A small accent color |
| What filled the day | Small, quiet prints |
| A milestone, "a day to remember" or "a hard day" | A border (a different one for each), a different background and more contrast |
| A loss, or a slip | Gold stitching that holds the square together |

Everyday squares share one background fabric, so the quilt reads as one piece. The date only turns the pattern and picks the print size. The same answers and palette always make the same square. Tap a square to see **Why it looks like this**: those lines are written by the same rules that draw it.

**Colors** has six palettes for the whole quilt: Hearth, Harbor, Orchard, Dusk, Prairie and Winter Berry. Changing it never changes your answers.

Look at the quilt **Hanging** (moving cloth), **Flat** (drag, pinch, tap) or as a **List** (best with a screen reader).

Days you miss stay as chalk outlines. The sobriety thread is blue; a slip is mended in gold and the thread goes on. "See a sample year" is made up and never saved.

## The family quilt (phone version)
- One quilt, two people, each on their own phone. If both answer a day, its square is two halves joined corner to corner.
- Join with a private invite: a link or a barcode.
- **Just you, unless you choose to share it:** every written line and everything about sobriety. You can also keep a whole day back. The family quilt gives no sign of it.
- Squares are scrambled on the phone before they are sent. The website holding them can't read them.
- Works without a connection and catches up later.
- There is no password reset. If every phone and the invite are lost, the family quilt is lost. **More, Save a copy** makes a file that brings it all back. That file is not scrambled, so keep it private.

## Where your entries are
- **This computer:** only in `~/.local/share/year-quilt/year-quilt.json`. The `backups` folder beside it keeps two copies for each day you make a change. This quilt is never sent anywhere and is separate from the phone's. To take it to a phone: **More, Save a copy** here, then bring that file back in on the phone.
- **A phone:** inside the app on that phone. Family squares are also on the family shelf, scrambled.
- The weather site, open-meteo.com, gets only a map position rounded to 0.1 degree and a date.

## How to undo the setup
1. Remove the launcher entry: `~/.local/share/applications/year-quilt.desktop`
2. Stop the small server: `pkill -f year-quilt/server.py` (it also stops when the computer restarts)
3. Take the "year-quilt" entry out of `~/apps/ai-studio/projects.json`
4. The app is this folder. Your entries are in `~/.local/share/year-quilt/`. Keep those if you might want them.

## Not done yet
- Not online, and never tried on a real phone. `DEPLOY.md` has the list to check.
- One milestone per day. Two people per family quilt.
- No reminders.
- The framed wall screen and ordering a real quilt are later stages. Squares are built only from squares, triangles and strips in named fabrics, so a real quilter could follow them. Gold and threads would be stitched on top.

## For whoever works on it next
- **Rules and drawing:** `web/js/square.js` (answers to squares, palettes, the reasons), `draw.js`, `cloth.js` (physics), `view.js` (hanging), `flat.js`, `sample.js`.
- **Screens:** `core.js` (shared parts), `day.js` (one day), `more.js` (colors, family, copies), `app.js`.
- **Keeping and sharing:** `store.js` (computer or phone), `family.js` (sync), `box.js` (scrambling), `qr.js`.
- **Servers:** `server.py` is this computer's private one. `worker/sync.js` is the family shelf; `worker/index.js` runs it at Cloudflare and `worker/local.mjs` runs it here for tests.
- After changing anything in `web/`, run `node tools/stamp.mjs`, or phones won't see the change.
- `tests/all.sh` runs every check with throwaway data, about a minute. Run `node tests/speed.mjs --use-angle=gl-egl --enable-gpu --ignore-gpu-blocklist` by itself to measure speed. `node tools/look.mjs` draws sheets of squares.
- Try the phone version here: `YQ_SYNC_DATA=$(mktemp -d) node worker/local.mjs`, then open http://127.0.0.1:48100
- Never commit entries. Never test against the real data folder: set `YEAR_QUILT_DATA` and `YEAR_QUILT_PORT`.
