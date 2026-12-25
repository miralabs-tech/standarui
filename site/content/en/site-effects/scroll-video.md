---
title: Scroll Video
description: A video whose time follows the scroll
---

A video stays on the screen while its section scrolls, and its time follows the scroll. It is a function given to the `ref` of the section, and a stylesheet.

```tsx
import { scrollVideo } from "@/standarui/core/site/scroll-video";

<section ref={scrollVideo} data-scroll-video>
  <div>
    <video src="/lamp.mp4" poster="/lamp.webp" muted playsInline preload="none" />
  </div>
</section>;
```

Write `data-scroll-video` yourself: the section then has its full height before the code runs, and the page does not jump. The first child of the section stays on the screen, and holds the video.

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/scroll-video.css";
```

Add it with `standarui add scroll-video`. An element that already has a ref takes `ref={composeRefs(mine, scrollVideo)}`, with `composeRefs` from the React root entry; on a component that renders often, keep the composed ref in a `useMemo`, or the effect is reinstalled on each render.

```demo scroll-video-basic
```

## Preparing the video

The video asks the browser to jump at each scroll step, so it needs a key frame every 10 frames.

```sh
ffmpeg -i lamp.mov -an -c:v libx264 -crf 23 -g 10 -bf 0 -pix_fmt yuv420p -movflags +faststart lamp.mp4
```

An ordinary file jumps 3 to 10 times slower: we measured 22 to 32 ms a jump with this command, against 104 to 345 ms. Use H.264 in MP4: it is the one format that Chromium, Firefox and WebKit all played here.

## The server

The server must answer range requests. Most hosts do. Otherwise Chromium shows the first frame only.

## Loading

With `preload="none"`, the file is fetched only when the section is one screen away, and never under reduced motion. Safari may fetch it earlier.

## Tuning

`--sui-scroll-video-height` is how tall the video is on the screen. `--sui-scroll-video-length` is how far the page scrolls while the video plays, in heights of the video. Set them on `:root` for the whole page, or on one section.

```css
:root {
  --sui-scroll-video-height: 80vh;
}

.hero {
  --sui-scroll-video-length: 5;
}
```

## What it is for

The video is decoration. Never make it the only place of an information: give the section a text.

## Reduced motion and print

Under reduced motion and in print, the section takes one height and shows the poster. Give the video a poster: the file is not fetched, and nothing is shown without one. `data-motion="reduced"` on an ancestor, or the system preference, does it, and `data-motion="full"` turns the effect back on against the system preference.

An ancestor with `overflow: hidden` captures the section, and the video no longer stays on the screen. Use `overflow: clip`.

## Reference

```props scroll-video
```
