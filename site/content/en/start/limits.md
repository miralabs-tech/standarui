---
title: Limits
description: What copying the code means for tests, git, nav, styles and accessibility
sidebar:
  order: 6
---

## Limits

- **A modified copy leaves the coverage of this repository's tests.** The parity, axe and size-budget checks run on the sources in the standarui repository, not on your edited files. `update` merges your edits, it does not test them.
- **`diff` and `update` need git**, for the merge (`git merge-file`) and the diff. Without git on the `PATH` they stop with an error.
- **`@standarx/nav` stays an npm dependency.** It carries one state per document (the input modality tracker and the `NavProvider` context), so a second copy would break it.
- **No style is provided.** You write the CSS that reads the `data-scope` and `data-part` attributes and the `--sui-*` properties.
- **`--yes` has no effect.** `init` never prompts; the flag is accepted so that scripts can pass it.

## Arrow keys in app mode

By default, `spatialPlugin()` does not move the focus on a keyboard arrow. With `spatialPlugin({ mode: "app" })`, it does:

- an arrow moves the focus to the neighbour in that direction on screen, and when the focus moves, the browser's own action (scrolling, moving a native control) is cancelled;
- a component that answers an arrow itself keeps it. A radio group leaves it to the browser between two radios, and at an end lets the focus leave the group. With nothing beyond that end, the value stays;
- a slider and a splitter handle keep the two arrows of their own axis, even at a bound, and the two others move the focus on;
- a date segment keeps up and down, which change it, and on a read-only field they move the focus on. Left and right walk the segments, and leave the field from the first or the last one;
- the saturation and brightness area of the color picker keeps an arrow while it can change the color; at the bound that arrow points to, it moves the focus on;
- in a text field, the arrows stay with the caret. With `allowVerticalInText` on the provider, up and down leave the field too.

With a d-pad, `radio-group` and `toggle-group` are still entered on the nearest item, not on the chosen one, while the other composites are entered where Tab enters.

## Accessibility

Components follow the patterns of the WAI-ARIA Authoring Practices Guide, and the repository's tests run axe on them. The focus ring and the `data-snav-*` attributes belong to `@standarx/nav` and are not copied: see its [focus ring](https://github.com/StandarX-miralabs-tech/standarnav/blob/main/docs/en/focus-ring.md) (six `--snav-focus-ring-*` properties) and its [attributes](https://github.com/StandarX-miralabs-tech/standarnav/blob/main/docs/en/attributes.md).
