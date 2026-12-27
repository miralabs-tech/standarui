---
title: Select
description: A list opened from a button, for one value or several, with typeahead and a native form value
---

`Select` renders a trigger showing the chosen label and a list of options, and keeps a hidden native `<select>` so the value takes part in forms. Options are plain data: a `value` and a `label`.

```demo select-basic
```

## Several values

With `multiple`, the value is an array of strings, each chosen row carries a check, and choosing a chosen row again removes it.

```tsx
<Select
  multiple
  label="Fruit"
  placeholder="Pick fruits"
  cancelLabel="Done"
  options={[
    { value: "apple", label: "Apple" },
    { value: "banana", label: "Banana" },
  ]}
  defaultValue={["apple"]}
  onValueChange={({ value }) => console.log(value)}
/>
```

- The list stays open after a choice; `closeOnSelect` set to `true` closes it. Tab and Alt+ArrowUp close without changing the value.
- The trigger shows the chosen labels joined by ", ", in the order of the value. To show something else, pass children to the value text: `` parts={{ valueText: { children: `${value.length} selected` } }} `` with a controlled `value`, or `<SelectValueText>` with children when composing the parts.
- In the sheet presentation the cancel button only closes, since each choice is already applied: label it "Done".
- With `name`, the form submits every chosen value.

## The closed list

The list stays in the page while it is closed, so that the trigger can read the chosen label from it. Your stylesheet hides it:

```css
[data-part~="select:backdrop"][data-state="closed"],
[data-part~="select:positioner"][data-state="closed"] {
  display: none;
}
```

With `keepMounted={false}`, the list is in the page only while it is open, and the rule is not needed.

On a touch screen the list opens as a sheet, which your stylesheet places: see [Sheets on a touch screen](../start/theming.md#sheets-on-a-touch-screen).

## Props

```props select
```
