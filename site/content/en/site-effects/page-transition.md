---
title: Page Transition
description: The change from one page of a site to the next is animated by the browser
---

When the visitor follows a link to another page of your site, the browser fades the page they leave into the page they arrive on. There is no JavaScript and no attribute: a stylesheet.

Import the sheet on both pages. It imports the base shared by the site effects itself.

```ts
import "@/standarui/styles/site/page-transition.css";
```

Importing it on both pages, of the same origin, is all there is to do.

Add it with `standarui add page-transition`.

This documentation imports it, so follow a link of the menu to see it.

## Morph an element

An element that has the same `view-transition-name` on both pages moves and resizes from its place on the first page to its place on the second, such as a thumbnail that becomes a large image.

```css
.photo-42-thumbnail {
  view-transition-name: photo-42;
}

.photo-42-full {
  view-transition-name: photo-42;
}
```

Use each name once per page.

For a change inside one page, see [Morph View](../effects/morph-view.md).

## Turning it off for one page

Add this to the page, outside any `@layer`. A navigation from or to that page just changes the page.

```css
@view-transition {
  navigation: none;
}
```

## Tuning

`--sui-page-transition-duration` is how long the change takes, 300 ms by default. It is read on the `<html>` element, so set it on `:root`.

```css
:root {
  --sui-page-transition-duration: 200ms;
}
```

## Reduced motion and older browsers

Under reduced motion, from the system or from `data-motion="reduced"` on the `<html>` element, the page just changes. `data-motion="full"` on the same element turns the motion back on against the system preference. A browser that does not animate navigations, such as Firefox before version 162, just changes the page.

## Reference

```props page-transition
```
