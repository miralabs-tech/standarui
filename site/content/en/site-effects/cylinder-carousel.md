---
title: Cylinder Carousel
description: Slides standing on a cylinder that turns one step at a time
---

Slides standing on a cylinder that turns one step at a time. It is a React component, and a stylesheet.

```tsx
import { CylinderCarousel } from "@/standarui/react/site/cylinder-carousel";

<CylinderCarousel label="Products" prevLabel="Previous" nextLabel="Next">
  {products.map((product) => (
    <ProductCard key={product.id} product={product} />
  ))}
</CylinderCarousel>;
```

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/cylinder-carousel.css";
```

Add it with `standarui add cylinder-carousel`. It brings `button`, which the two buttons are made of.

```demo cylinder-carousel-basic
```

## Turning it

Each child is a slide. The two buttons turn the cylinder by one slide, and the last slide is followed by the first without turning back. `prevLabel` and `nextLabel` name them, and `label` names the carousel.

The left and right arrow keys turn it too, except in a text field, and so do the left and right moves of a gamepad. A click on a slide seen on a side brings it to the front and does nothing else. A slide that takes the focus from the keyboard or a gamepad comes to the front.

It never turns on its own.

## Controlled use

`defaultIndex` chooses the slide that faces first, from 0. With `index`, the app owns the value, and `onIndexChange` tells it which slide was asked for. A new `index` is reached by the shortest way.

## Icons

The children of `parts.prev` and `parts.next` replace the labels on screen. The buttons keep `prevLabel` and `nextLabel` as their names.

```tsx
<CylinderCarousel
  label="Products"
  prevLabel="Previous"
  nextLabel="Next"
  parts={{
    prev: { children: <PreviousIcon aria-hidden="true" /> },
    next: { children: <NextIcon aria-hidden="true" /> },
  }}
>
  {slides}
</CylinderCarousel>
```

## Screen readers

A screen reader gets a list with every slide, including those behind. The slide that faces is marked as current.

## Tuning

`--sui-cylinder-carousel-width` is how wide a slide is, and `--sui-cylinder-carousel-gap` the space between two slides. `--sui-cylinder-carousel-duration` is how long one step takes. `--sui-cylinder-carousel-perspective` is how far the eye is: a smaller value makes a deeper cylinder.

The carousel takes the width it is given and cuts what goes past it, so give it room for the sides.

```css
.products {
  --sui-cylinder-carousel-width: 280px;
  --sui-cylinder-carousel-duration: 900ms;
}
```

## Use at least five slides

With fewer than five slides, the sides stay empty.

## Right-to-left

In a right-to-left page the next slide is on the left, and the arrow keys and gamepad moves follow.

## Reduced motion, print and before the code runs

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, in print, and before the code runs, the slides are a plain list that wraps, without the two buttons. `data-motion="full"` turns the motion back on against the system preference.

## Reference

```props cylinder-carousel
```
