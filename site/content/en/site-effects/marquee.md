---
title: Marquee
description: A strip whose content scrolls in a loop, with a pause button
---

A strip whose content scrolls in a loop. It is a React component, and a stylesheet.

```tsx
import { Marquee } from "@/standarui/react/site/marquee";

<Marquee pauseLabel="Pause">
  <a href="/news">News</a>
  <a href="/guides">Guides</a>
</Marquee>;
```

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/marquee.css";
```

Add it with `standarui add marquee`. It brings `toggle`, which the pause button is made of.

```demo marquee-basic
```

## The pause button

The strip has a pause button, and `pauseLabel` names it. It is required by WCAG 2.2.2: content that starts moving on its own and lasts more than five seconds needs a way to be paused. The button comes before the strip, so a keyboard user meets it first. It stays pressed while the strip is paused.

`defaultPaused` starts the strip paused. With `paused`, the app owns the value, and `onPausedChange` tells it about each press.

## Hover and focus

The strip also waits under the mouse, and while something in it has the focus. A link that takes the keyboard focus outside the window is brought into view.

## An icon

The children of `parts.trigger` replace the label on screen. The button keeps `pauseLabel` as its name.

```tsx
<Marquee pauseLabel="Pause" parts={{ trigger: { children: <PauseIcon aria-hidden="true" /> } }}>
  {items}
</Marquee>
```

## Tuning

`--sui-marquee-duration` is how long one loop takes: a longer content moves faster. `--sui-marquee-gap` is the space between two items, and between the end and the start of the loop.

```css
.partners {
  --sui-marquee-duration: 40s;
  --sui-marquee-gap: 48px;
}
```

## Right-to-left

Under `dir="rtl"`, the strip moves to the right.

## No id on the items

The items are rendered twice, so that the loop has no hole. The copy is hidden from screen readers and cannot be focused. A click on an item works wherever it is in the strip. Give the items no `id`.

## Reduced motion and print

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, and in print, nothing moves: the items wrap onto several lines, nothing is cut, and the button is not shown. `data-motion="full"` turns the motion back on against the system preference.

## Reference

```props marquee
```
