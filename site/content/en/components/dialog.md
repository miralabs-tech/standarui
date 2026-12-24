---
title: Dialog
description: A modal surface that traps focus, locks scrolling and names itself from its title
---

`Dialog` places the trigger, the backdrop and the surface in one element. The title is required because it is the accessible name of the surface; a description and a row of actions are optional.

```demo dialog-basic
```

The surface publishes `--sui-transform-origin`, the centre of the element that opened it, and `data-origin="trigger"`, so a stylesheet can grow it from that button.

## Props

```props dialog
```
