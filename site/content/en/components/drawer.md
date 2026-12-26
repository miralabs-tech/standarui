---
title: Drawer
description: API of the Drawer component: props, anatomy and CSS variables.
---

Reference for the `Drawer` component: its props, its parts and the CSS variables it exposes.

Dragged past its highest detent, or below its lowest one when it is not `dismissible`, a drawer follows the finger with a growing resistance; under reduced motion it stops at the bound.

```demo drawer-basic
```

## Your stylesheet

The library gives the detents and the offset of the finger; your sheet places the content. For a bottom drawer:

```css
@property --sui-drag-offset {
  syntax: "<length>";
  inherits: false;
  initial-value: 0px;
}

[data-part~="drawer:content"][data-edge="bottom"] {
  height: calc(var(--sui-drawer-detent-max) * 80dvh);
  translate: 0
    calc((var(--sui-drawer-detent-max) - var(--sui-drawer-detent)) * 80dvh + var(--sui-drag-offset));
  transition: translate 200ms ease;
  touch-action: none;
}

[data-part~="drawer:content"][data-dragging],
[data-part~="drawer:content"][data-settling] {
  transition: none;
}
```

- Make the content as tall as its largest detent, and push it down by the difference with the current one. The drag distances are computed from that height.
- On release, the library animates `--sui-drag-offset` back to zero. Register the property with `@property`, so that it can be interpolated, and cut your own transition while the content has `data-settling`.
- Set `touch-action: none` on the content to drag it by finger from there. Without it, the browser starts scrolling before the library can hold the gesture.

The return reads its durations from `--sui-spring-smooth-duration`, `--sui-duration-300` and `--sui-duration-200`, according to the speed of the release, and its easings from `--sui-spring-smooth` and `--sui-ease-in`, on the content. Without them it lasts 520, 300 or 180 ms. It does not consult `prefers-reduced-motion`: shorten these durations in your sheet, or set them to `0ms` to skip the animation. For the resistance past a bound, a `data-motion` attribute (`full`, `reduced` or `none`) on the content or an ancestor wins over the system setting.

## Props

```props drawer
```
