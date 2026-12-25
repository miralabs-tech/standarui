---
title: Particles
description: Dots that drift slowly behind a content, with a pause button
---

Dots that drift slowly on a canvas behind a content. It is a React component, and a stylesheet.

```tsx
import { Particles } from "@/standarui/react/site/particles";

<Particles pauseLabel="Pause">
  <h2>Lamps for every room</h2>
</Particles>;
```

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/particles.css";
```

Add it with `standarui add particles`. It brings `toggle`, which the pause button is made of.

```demo particles-basic
```

## The pause button

The dots have a pause button, and `pauseLabel` names it. It is required by WCAG 2.2.2: content that starts moving on its own and lasts more than five seconds needs a way to be paused. It stays pressed while the dots are paused.

`defaultPaused` starts the dots paused. With `paused`, the app owns the value, and `onPausedChange` tells it about each press.

## An icon

The children of `parts.trigger` replace the label on screen. The button keeps `pauseLabel` as its name.

```tsx
<Particles pauseLabel="Pause" parts={{ trigger: { children: <PauseIcon aria-hidden="true" /> } }}>
  {content}
</Particles>
```

## Where the button goes

The button is laid out in the flow, before the content. The app places it where it wants.

```css
.hero [data-particles-trigger] {
  position: absolute;
  inset-block-end: 16px;
  inset-inline-end: 16px;
}
```

## Tuning

`--sui-particles-gap` is the average space between two dots, at least 8px: the smaller it is, the more dots there are. `--sui-particles-size` is how wide the largest dots are. `--sui-particles-speed` is how far the fastest dots travel in one second.

```css
.hero {
  --sui-particles-gap: 40px;
  --sui-particles-size: 6px;
  --sui-particles-speed: 10px;
}
```

The dots take the text colour. Set `color` on the canvas to give them their own.

```css
.hero [data-particles-canvas] {
  color: #7c5cff;
}
```

## What it costs

The dots are drawn only while they are on screen and moving.

## Reduced motion and print

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, and in print, the dots are a still image, and the button is not shown. `data-motion="full"` turns the motion back on against the system preference.

## Reference

```props particles
```
