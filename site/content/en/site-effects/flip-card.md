---
title: Flip Card
description: A card that turns over to show its back, with its button
---

A card that turns over to show its back. It is a React component, and a stylesheet.

```tsx
import { FlipCard } from "@/standarui/react/site/flip-card";

<FlipCard flipLabel="Details" front={<h3>Desk lamp</h3>} back={<p>Brushed steel.</p>} />;
```

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/flip-card.css";
```

Add it with `standarui add flip-card`. It brings `toggle`, which the button is made of.

```demo flip-card-basic
```

## The button

The button turns the card, and `flipLabel` names it. It stays pressed while the back shows. It sits outside the faces, so it keeps the focus when the card turns.

`defaultFlipped` starts the card on its back. With `flipped`, the app owns the value, and `onFlippedChange` tells it about each press.

## An icon

The children of `parts.trigger` replace the label on screen. The button keeps `flipLabel` as its name.

```tsx
<FlipCard
  flipLabel="Details"
  front={front}
  back={back}
  parts={{ trigger: { children: <TurnIcon aria-hidden="true" /> } }}
/>
```

## The hidden face

The face that does not show is `inert`: a screen reader does not read it, and it cannot be focused or clicked.

## Tuning

`--sui-flip-card-duration` is how long the card takes to turn. `--sui-flip-card-perspective` is how far the eye is: a smaller value makes a deeper turn. The card is as tall as its taller face.

```css
.product {
  --sui-flip-card-duration: 900ms;
  --sui-flip-card-perspective: 600px;
}
```

## Give both faces a background

The faces lie one over the other. Give both a background of their own, through `parts.front` and `parts.back` or through their `data-flip-card-front` and `data-flip-card-back` attributes.

## Reduced motion and print

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, the card does not turn: the two faces cross-fade in place. In print, the face that shows is printed flat. `data-motion="full"` turns the motion back on against the system preference.

## Reference

```props flip-card
```
