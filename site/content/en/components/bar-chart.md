---
title: Bar Chart
description: Grouped bars that can be read with a keyboard or a gamepad
---

`BarChart` draws one group per row of `data` and one bar per series. `category` and `series[].key` are checked against the row type. The chart is one Tab stop: left and right go to the next group that has a bar, up and down change the series, Home and End reach the first and last group that has one, and the d-pad follows the same moves. When the current series is missing from a group, the nearest series is read. Hover, focus or a tap shows a tooltip, which Escape closes. The pointer does not have to aim at a bar: anywhere in the column of a group, it reads the nearest bar of that group, and a finger that slides sideways goes from one group to the next while a vertical slide still scrolls the page.

```demo bar-chart-basic
```

## Props

```props bar-chart
```
