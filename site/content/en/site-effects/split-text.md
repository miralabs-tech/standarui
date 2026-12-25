---
title: Split Text
description: A title appears word by word as it scrolls into view
---

A title is split into words or characters that rise and fade in one after the other as it scrolls into view. It is a React component, and a stylesheet.

```tsx
import { SplitText } from "@/standarui/react/site/split-text";

<SplitText render={<h2 />}>Every word rises into place</SplitText>;
```

Import the sheet once. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/split-text.css";
```

Add it with `standarui add split-text`.

```demo split-text-basic
```

## Words or characters

`by` is `"word"` by default: each word moves on its own. With `by="character"`, each character does, and a word still never breaks across two lines. An emoji or an accented letter stays whole. Splitting by character separates the joined letters of scripts such as Arabic.

Only spaces, tabs and line breaks separate words. A no-break space keeps what is on both sides of it in one word.

## Tuning

`--sui-split-text-distance` is how far each piece rises while it fades in. `--sui-split-text-end` is where in its crossing of the viewport the whole text is shown. Set them on `:root` for the whole page, or on one title.

```css
:root {
  --sui-split-text-distance: 24px;
}

.hero {
  --sui-split-text-end: 30%;
}
```

## Screen readers

A screen reader gets the whole text, once. The pieces are hidden from it.

## Short titles

Keep it for a short title. A title already on screen when the page opens is shown at once.

## Reduced motion, print and older browsers

Under reduced motion, from the system or from `data-motion="reduced"` on an ancestor, the whole text is shown at once. `data-motion="full"` turns the motion back on against the system preference. In print, and in a browser without scroll-driven animations, the text is simply there.

An ancestor with `overflow: hidden` captures the timeline, so the title no longer follows the page scroll. Use `overflow: clip`, which does not.

## Reference

```props split-text
```
