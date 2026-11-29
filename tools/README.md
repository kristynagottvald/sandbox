# Home page clips

Every tile on the home page plays a 6 second looping clip (`<app>/thumb.webp`) and shows `<app>/thumb.png` when it is not playing, with reduced motion on, or while the clip loads. The still is the clip's first frame, which is also where the clip loops, so the tile fades between the two without a visible cut.

`record-clips.js` makes the clips. It opens each app in headless Chromium, runs a short scripted interaction the way a visitor would, records the page, crops it to 16:9 and encodes it as a 960x540 animated WebP at 12 fps, and saves its first frame as `thumb.png`. The last half second cross-fades into the first so the loop has no jump.

```bash
node tools/record-clips.js                       # every app
node tools/record-clips.js blog-banner-studio    # one app
```

- Needs Node, Playwright and ffmpeg built with libwebp. With a global Playwright install, run it as `NODE_PATH=$(npm root -g) node tools/record-clips.js`.
- `P5_LIB=/path/to/p5.min.js` serves p5 locally for Stop Building Demos on a machine that cannot reach cdnjs.
- Re-record an app's clip whenever its look changes.

## Adding an app

Add an entry to the `APPS` table in `record-clips.js`:

- `vp`: the viewport, `[width, height]`. The apps have a 72px nav bar on top, so 1280x792 gives a 1280x720 stage.
- `crop`: `[x, y, w, h]` in css pixels, 16:9, the part of the page that goes in the tile. An optional `setup(page)` can measure it and return the rectangle instead.
  The encoder pulls the crop in 8px on each side (keeping 16:9), so the video codec's smear of the hard edges just outside it, like the nav bar's bottom rule, never shows as a hairline on the tile.
- `run(page)`: the timeline of actions, in milliseconds after the page is ready. Apps that animate on their own just wait. The clip is about 6.5 seconds long, and the start of the clip is the page before the first action, so leave the first 700ms or so alone.
- `q`: optional WebP quality (default 62); lower it for grainy apps to keep the clip small.
- `http`: serve the repo over a local http server instead of file:// (for apps that embed another app in an iframe).
- `ready`: extra milliseconds to wait before recording, for apps that need time to start.

Then add the app to `apps.json` with `thumbnail` (`thumb.png`) and `preview` (`thumb.webp`).

## Fitting the Wave creature models to the photos

`wave-file-without-fear/index.html` builds its four 3D paper creatures from the `SPECS` table (key points in pixels of the Figma photos in `wave-file-without-fear/img/creature-*.webp`). `fit-origami.js` adjusts those points, limb widths and panel folds with a bounded random search to maximise the silhouette overlap between the folded 3D sheet and the photo, in the hero's camera view. Run it once per creature (about 3 minutes for 1800 iterations), then paste the numbers from the `fit_<name>.json` it writes into `SPECS`.
