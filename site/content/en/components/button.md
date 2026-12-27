---
title: Button
description: A native button with a loading state that keeps its width and announces itself
---

`Button` renders a native `<button>` by default and infers `nativeButton` from what is actually rendered, so a substituted link keeps the right semantics. While `loading` is on, activation is refused, a `type="submit"` button does not send its form, the label keeps its width and `aria-busy` says so.

```demo button-basic
```

Give `action` a function that returns a promise and the button stays pending until it settles, then `done` for `doneDuration`, announcing `doneText`. A rejection returns it to idle and still reaches `unhandledrejection`. The indicator appears only after `loadingDelay` and then stays at least `loadingMinDuration`; the refusal is immediate and lasts until the indicator goes, so a second press or Enter in a field does not send the form twice. With `doneText`, stack the `label` and `done-label` parts in one grid cell, and hide them with `opacity` so the accessible name stays.

```demo button-action
```

## Props

```props button
```
