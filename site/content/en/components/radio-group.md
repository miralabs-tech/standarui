---
title: Radio Group
description: API of the Radio Group component: props, anatomy and CSS variables.
---

Reference for the `Radio Group` component: its props, its parts and the CSS variables it exposes.

## Keyboard

The arrow keys are the browser's own: between two radios, the component leaves them to the native group, with a provider or without. Two things follow in WebKit:

- in a horizontal right-to-left group, the left and right arrows are not mirrored;
- the arrows do not wrap from one end of the group to the other.

Also in WebKit, Tab skips the whole group when its checked radio is disabled.

## Props

```props radio-group
```
