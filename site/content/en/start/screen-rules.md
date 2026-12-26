---
title: Screen rules
description: What the library cannot check for you, because it depends on the whole screen
sidebar:
  order: 7
---

The tests of this repository check each component on its own: its keys, its roles, its focus. They cannot see your screen. These five rules are yours to keep, because no component knows what sits next to it.

## One main action per group

In a dialog, a form or a toolbar, one button stands out and the others step back. Two accented buttons side by side leave the reader to guess which one matters.

- `variant` on [Button](../components/button.md) only writes an attribute for your stylesheet: nothing stops two buttons of a group from having the strongest one.
- Do not rely on color alone. The label says what the button does: "Delete the file", not "OK".

## A long list keeps its order

People remember where a row was. A list that reorders itself between two visits has to be read again from the top.

- Sort by something the reader knows, such as the name or the date, and keep it until they change it. [Table](../components/table.md) never sorts by itself: it reports the request, and you give the order.
- Put recent or suggested rows in a group of their own, above the list, instead of moving them inside it.
- Do not cut a list at a fixed number of rows. Past a screenful, add a way to search: typing already moves through [Select](../components/select.md) and [Menu](../components/menu.md), and [Combobox](../components/combobox.md) filters.

## The choice stays visible

What was chosen can be read without opening anything.

- A closed control shows its value, not only its name.
- Active filters are listed next to the results they change, each with a way to remove it.
- When a choice affects something further down the page, repeat it there.

## A task has a clear end

The reader knows that it worked, or what to do next.

- Say what happened, in place: `action` and `doneText` on [Button](../components/button.md) follow the promise you return, and [Steps](../components/steps.md) marks a step `done` or `failed`.
- An error names the cause and offers a way out: try again, change the value, or go back. A [Toast](../components/toast.md) of type `error` stays until it is dismissed: do not give it a `duration`.
- An empty screen says why it is empty and what to do first: [Empty State](../components/empty-state.md).

## No animation on a frequent action

An animation that is pleasant once is a delay the hundredth time. What people do all day, above all from the keyboard, answers at once.

- Leave out the entry and exit animations of a surface opened by a shortcut, such as [Command Palette](../components/command-palette.md): your stylesheet writes them, so it can write none.
- `selectionFlash={false}` on Select closes the list without the short blink that confirms a choice.
- `data-motion="none"` on an element only stops what the library drives, such as its smooth scrolls, its effects and its collapse animations. The animations written in your sheet go on unless the sheet reads the attribute too.
- Keep movement for what is rare, or for what shows where something came from.
