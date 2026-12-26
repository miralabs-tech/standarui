---
title: Pagination
description: API of the Pagination component: props, anatomy and CSS variables.
---

Reference for the `Pagination` component: its props, its parts and the CSS variables it exposes.

## Jumping to a page

An ellipsis is not a control. To reach a page it hides, add your own field and pass its value to `api.setPage`, which keeps the page between 1 and `api.totalPages`. `<Pagination>` takes no children, so build the bar from its parts:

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
      <button type="submit">Go</button>
    </form>
  );
}

export function Results(): ReactNode {
  return (
    <PaginationRoot count={480}>
      <PaginationPrevTrigger>Previous</PaginationPrevTrigger>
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
            <PaginationNextTrigger>Next</PaginationNextTrigger>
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
