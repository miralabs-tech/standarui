---
title: Morph View
description: Run a change of the view inside a view transition
---

`morphView(update)` is not a ref: it runs `update` inside `document.startViewTransition` when the browser has it and motion is allowed, and runs it directly otherwise. The promise settles when the transition is over, a second call skips the one that is running, and an error thrown by `update` reaches you.

React renders later, so wrap the state change in `flushSync`:

```tsx
import { morphView } from "@/standarui/core/effects/morph-view";
import { flushSync } from "react-dom";

await morphView(() => flushSync(() => setItems(next)));
```

Add it with `standarui add morph-view`.

For the change from one page of a site to the next, see [Page Transition](../site-effects/page-transition.md).

```demo morph-view-basic
```

## Stylesheet

The effect only writes states and channels. These lines make it visible:

```css
li {
  view-transition-name: var(--name);
}
```

## Reference

```props morph-view
```
