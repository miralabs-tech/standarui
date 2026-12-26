---
title: Field
description: API of the Field component: props, anatomy and CSS variables.
---

Reference for the `Field` component: its props, its parts and the CSS variables it exposes.

A required field hides its asterisk from screen readers, because the control already says `required`. A checkbox group and a color picker cannot say it: give `requiredText`, in your app's language, and it is what gets heard in place of the asterisk. In development, a warning tells you when it is missing.

```tsx
<Field required requiredText="required" label="Tint"><ColorPicker /></Field>
<Field group required requiredText="required" label="Toppings"><CheckboxGroup options={toppings} /></Field>
```

## Props

```props field
```
