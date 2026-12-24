---
title: Hold Button
description: A button that confirms only after being held
---

`HoldButton` calls `onConfirm` once, after the pointer, Enter or Space has been held for `duration`. Releasing earlier, leaving the button, losing focus or pressing Escape cancels. A screen reader, voice control or a gamepad cannot hold: the first activation arms the button and announces `confirmAgainText`, a second one within `armedDuration` confirms. The `gauge` part is yours to fill with a CSS transition, using `--sui-hold-button-duration` and `--sui-hold-button-release`. Keep it filling under reduced motion: it informs.

```demo hold-button-basic
```

## Props

```props hold-button
```
