---
title: Pagination
description: API du composant Pagination : props, anatomie et variables CSS.
---

Référence du composant `Pagination` : ses props, ses parties et les variables CSS qu'il expose.

## Aller à une page

Une ellipse n'est pas un contrôle. Pour atteindre une page qu'elle cache, ajoutez votre propre champ et passez sa valeur à `api.setPage`, qui garde la page entre 1 et `api.totalPages`. `<Pagination>` ne prend pas d'enfants : composez donc la barre avec ses parties.

```tsx
import {
  type PaginationApi,
  PaginationContext,
  PaginationEllipsis,
  PaginationItem,
  PaginationNextTrigger,
  PaginationPrevTrigger,
  PaginationRoot,
} from "@standarui/react/pagination";
import type { FormEvent, ReactNode } from "react";

function JumpToPage({ api }: { api: PaginationApi }): ReactNode {
  function jump(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const field = event.currentTarget.elements.namedItem("page") as HTMLInputElement;
    if (field.value !== "") api.setPage(Number(field.value));
  }

  return (
    <form onSubmit={jump}>
      <label>
        Page <input name="page" type="number" min={1} max={api.totalPages} />
      </label>
      <button type="submit">Aller</button>
    </form>
  );
}

export function Results(): ReactNode {
  return (
    <PaginationRoot count={480}>
      <PaginationPrevTrigger>Précédent</PaginationPrevTrigger>
      <PaginationContext>
        {(api) => (
          <>
            {api.pages.map((entry, index) =>
              entry.type === "ellipsis" ? (
                <PaginationEllipsis
                  key={index < api.pages.length / 2 ? "gap-start" : "gap-end"}
                  index={index}
                />
              ) : (
                <PaginationItem key={entry.value} page={entry.value}>
                  {entry.value}
                </PaginationItem>
              ),
            )}
            <PaginationNextTrigger>Suivant</PaginationNextTrigger>
            <JumpToPage api={api} />
          </>
        )}
      </PaginationContext>
    </PaginationRoot>
  );
}
```

## Props

```props pagination
```
