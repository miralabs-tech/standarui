import { type ReactNode, useState } from "react";
import { ToggleRoot, type ToggleRootProps } from "../components/toggle";
import type { PartProps } from "../create-part";
import { useRender } from "../use-render";

export interface FlipCardFlippedChangeDetails {
  readonly flipped: boolean;
}

export interface FlipCardParts {
  readonly front?: PartProps<"div"> | undefined;
  readonly back?: PartProps<"div"> | undefined;
  readonly trigger?: ToggleRootProps | undefined;
}

export interface FlipCardAttributes {
  /** The button that turns the card. */
  readonly "data-flip-card-trigger": "";
}

export interface FlipCardProps extends Omit<PartProps<"div">, "children" | "asChild"> {
  readonly front: ReactNode;
  readonly back: ReactNode;
  /** Names the button, which stays pressed while the back shows. */
  readonly flipLabel: string;
  /** Controlled: present means the app owns the value. */
  readonly flipped?: boolean | undefined;
  readonly defaultFlipped?: boolean | undefined;
  readonly onFlippedChange?: ((details: FlipCardFlippedChangeDetails) => void) | undefined;
  /** Props of the faces and of the button. The button's children replace the label on screen, for an icon. */
  readonly parts?: FlipCardParts | undefined;
}

function useFace(
  part: PartProps<"div"> | undefined,
  attribute: "data-flip-card-front" | "data-flip-card-back",
  hidden: boolean,
  content: ReactNode,
): ReactNode {
  const { render, asChild, children, ...elementProps }: PartProps<"div"> = part ?? {};
  return useRender({
    render,
    asChild,
    element: "div",
    props: { [attribute]: "", inert: hidden },
    elementProps,
    children: content,
  });
}

export function FlipCard(props: FlipCardProps): ReactNode {
  const {
    front,
    back,
    flipLabel,
    flipped,
    defaultFlipped,
    onFlippedChange,
    parts,
    render,
    ...elementProps
  } = props;
  const [own, setOwn] = useState(defaultFlipped ?? false);
  const turned = flipped ?? own;
  const trigger = parts?.trigger;
  const frontFace = useFace(parts?.front, "data-flip-card-front", turned, front);
  const backFace = useFace(parts?.back, "data-flip-card-back", !turned, back);

  return useRender({
    render,
    element: "div",
    props: { "data-flip-card": turned ? "back" : "front" },
    elementProps,
    children: (
      <>
        <div data-flip-card-faces="">
          {frontFace}
          {backFace}
        </div>
        <ToggleRoot
          {...trigger}
          aria-label={flipLabel}
          data-flip-card-trigger=""
          pressed={turned}
          onPressedChange={(details) => {
            trigger?.onPressedChange?.(details);
            setOwn(details.pressed);
            onFlippedChange?.({ flipped: details.pressed });
          }}
        >
          {trigger?.children ?? flipLabel}
        </ToggleRoot>
      </>
    ),
  });
}
