# Year Quilt

A quilt that grows one square every day. (Working name. Stage 1: the first working prototype.)

**To open it:** choose **Year Quilt** in the app launcher.

## What it does
- Shows the whole year as hanging cloth. Day 1 is the knot in the center and the days wind outward. The last few days hang off the bottom left corner. Drag it, or click a square to open that day.
- Asks a few quick questions each day. The weather picks the fabrics, the feeling picks the pattern, what filled the day picks the prints, and a milestone gets its own special square. The date adds small variety, so two similar days still look different. The same day with the same answers always makes the same square.
- Days you miss stay as chalk outlines. Fill them in whenever you like.
- The sobriety thread is blue. A slip is mended in gold and the thread goes on. It never starts over.
- "See a sample year" shows a finished quilt of made-up days. It is never saved.

## Where your entries are
Only on this computer, in `~/.local/share/year-quilt/year-quilt.json`. The `backups` folder beside it keeps two copies for each day you make a change: how things were before that day's first change, and after the last one. If the main file is ever damaged, the app brings back the newest backup and keeps the damaged file too.

The only thing sent out is a weather request to open-meteo.com with a map position rounded to 0.1 degree and a date. The first time it opens, the app copies the place from Desktop Weather. Change it in Settings.

## How to undo the setup
1. Remove the launcher entry: `~/.local/share/applications/year-quilt.desktop`
2. Stop the small server: `pkill -f year-quilt/server.py` (it also stops when the computer restarts)
3. Take the "year-quilt" entry out of `~/apps/ai-studio/projects.json`
4. The app is this folder. Your entries are in `~/.local/share/year-quilt/`. Keep those if you might want them.

## Not done yet
- No way to load a saved copy back in from the app (the backup recovery above is automatic).
- One milestone per day.
- The framed wall screen and ordering a real quilt are later stages. Each square already stores its block name, fabric names and turn, and is built only from squares, triangles and strips, so a real quilter could follow it. The gold mends and threads would be stitched on top.

## For whoever works on it next
- `server.py` (Python, nothing to install), `web/js/square.js` (answers to squares, 30 fabrics, block shapes), `draw.js` (painting), `cloth.js` (the physics), `view.js` (3D view), `app.js` (screens), `sample.js` (made-up year).
- `tests/all.sh` runs every check with throwaway data, about 40 seconds. `node tests/speed.mjs --use-angle=gl-egl --enable-gpu --ignore-gpu-blocklist` measures speed on the graphics chip.
- Never commit entries. Never test against the real data folder: set `YEAR_QUILT_DATA` and `YEAR_QUILT_PORT`.
