---
title: Editable
description: A text that becomes a field and back
---

A press on the text opens the field with its content selected. Enter or leaving the field commits, Escape cancels, and the committed text is trimmed; an empty or unchanged text closes without calling `onCommit`. When `onCommit` returns a promise the field stays, read-only, until it settles: a rejection leaves it open with what was typed. With `editOnPress={false}` the text is not a button, and you open the field with `editing`, from a menu item for instance.

```demo editable-basic
```

## Props

```props editable
```
