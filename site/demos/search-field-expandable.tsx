import { SearchField } from "@standarui/react/search-field";
import type { ReactNode } from "react";

export function SearchFieldExpandable(): ReactNode {
  return (
    <div data-demo="search-field">
      <SearchField
        expandable
        expandLabel="Search"
        label="Search files"
        placeholder="Search files"
        icon={
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path
              d="M11 11l3.500 3.500M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        }
      />
    </div>
  );
}
