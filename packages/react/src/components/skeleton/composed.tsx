import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import {
  SkeletonContent,
  type SkeletonContentProps,
  SkeletonPlaceholder,
  SkeletonRoot,
  SkeletonStatus,
  type SkeletonStatusProps,
  type UseSkeletonProps,
} from "./skeleton";

export interface SkeletonParts {
  readonly content?: Omit<SkeletonContentProps, "children"> | undefined;
  readonly placeholder?: PartProps<"div"> | undefined;
  readonly status?: SkeletonStatusProps | undefined;
}

export interface SkeletonComposedProps
  extends UseSkeletonProps,
    Omit<PartProps<"div", UseSkeletonProps>, "children" | "placeholder"> {
  /** The stand-in drawn while loading, usually a few `SkeletonBlock`. */
  readonly placeholder?: ReactNode;
  /** The content. A function is only called once `ready`. */
  readonly children?: ReactNode | (() => ReactNode);
  readonly parts?: SkeletonParts | undefined;
}

export function Skeleton(props: SkeletonComposedProps): ReactNode {
  const { placeholder, children, parts, ...root } = props;

  return (
    <SkeletonRoot {...root}>
      <SkeletonContent {...parts?.content}>{children}</SkeletonContent>
      <SkeletonPlaceholder {...parts?.placeholder}>{placeholder}</SkeletonPlaceholder>
      {root.label === undefined ? null : <SkeletonStatus {...parts?.status} />}
    </SkeletonRoot>
  );
}
