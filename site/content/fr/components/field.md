---
title: Field
description: API du composant Field : props, anatomie et variables CSS.
---

Référence du composant `Field` : ses props, ses parties et les variables CSS qu'il expose.

Un champ obligatoire cache son astérisque aux lecteurs d'écran, parce que le contrôle dit déjà `required`. Un groupe de cases à cocher et un sélecteur de couleur ne peuvent pas le dire : donnez `requiredText`, dans la langue de votre application, et c'est ce texte qui est lu à la place de l'astérisque. En développement, un avertissement signale son absence.

```tsx
<Field required requiredText="obligatoire" label="Tint"><ColorPicker /></Field>
<Field group required requiredText="obligatoire" label="Toppings"><CheckboxGroup options={toppings} /></Field>
```

## Props

```props field
```
