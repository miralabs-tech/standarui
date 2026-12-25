---
title: Command Palette
description: Commands searched as you type, in a dialog
---

Typing filters the commands: every word is searched in the label and the `keywords`, whatever the case and the accents. Enter closes the palette, then calls `onSelect`. A command with a `secondaryLabel` has a second action, run by Alt+Enter, Alt+click or a gamepad button and received by `onSecondarySelect`: name it in the `footer` or in `renderOption`, because a touch screen has no gesture for it.

Results that come from a slow search are added to `options` when they arrive: set `busy` while you wait, append them after the commands you already have, and give them the query as a keyword so that they leave when it changes. If every result comes from your own search, pass `filter={null}`: nothing is highlighted until `busy` ends, so Enter never runs a result of the previous query.

The palette opens from its `trigger` or from `open`. It binds no shortcut of its own.

```demo command-palette-basic
```

## Props

```props command-palette
```
