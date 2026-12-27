import * as board from "@standarui/core/board";
import type { ReactNode } from "react";
import { createPart, type PartProps } from "../../create-part";
import { useIntentScopeHost } from "../../nav";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";

export type BoardApi = board.BoardApi<ReactPropTypes>;

const BoardContext = createPartContext<BoardApi>("Board");
const ColumnContext = createPartContext<string>("BoardColumn");
const SlotContext = createPartContext<{ readonly props: PartProps<"li"> | undefined }>("BoardList");
const CardContext = createPartContext<string>("BoardCard");

export interface UseBoardProps extends board.BoardMachineProps, MachineRuntimeProps {}

export function useBoard(props: UseBoardProps): BoardApi {
  const host = useIntentScopeHost();

  return board.connect(
    useMachine(board.machine, {
      ...props,
      intents: props.intents === undefined ? host : props.intents,
    }),
    normalizeProps,
  );
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "columns",
  "moveLabel",
  "onMove",
  "announceMove",
  "disabled",
  "intents",
] as const;

export interface BoardRootProps extends UseBoardProps, PartProps<"div", UseBoardProps> {}

export function BoardRoot(props: BoardRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useBoard(machineProps);

  return (
    <BoardContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "div",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </BoardContext.Provider>
  );
}

export interface BoardColumnProps extends PartProps<"section"> {
  /** The `key` of the column in `columns`. */
  readonly columnKey: string;
}

export function BoardColumn(props: BoardColumnProps): ReactNode {
  const { columnKey, render, asChild, children, ...elementProps } = props;
  const api = BoardContext.usePart("BoardColumn");
  const node = useRender({
    render,
    asChild,
    element: "section",
    props: api.getColumnProps({ key: columnKey }),
    elementProps,
    children,
  });

  return <ColumnContext.Provider value={columnKey}>{node}</ColumnContext.Provider>;
}

export function BoardColumnTitle(props: PartProps<"h3">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = BoardContext.usePart("BoardColumnTitle");
  const key = ColumnContext.usePart("BoardColumnTitle");

  return useRender({
    render,
    asChild,
    element: "h3",
    props: api.getColumnTitleProps({ key }),
    elementProps,
    children,
  });
}

const Slot: (props: PartProps<"li">) => ReactNode = createPart(BoardContext, {
  name: "BoardList",
  element: "li",
  props: (api) => api.getSlotProps(),
});

export interface BoardListProps extends PartProps<"ul"> {
  /** Goes on the slot shown where the lifted card would land in this column. */
  readonly slotProps?: PartProps<"li"> | undefined;
}

export function BoardList(props: BoardListProps): ReactNode {
  const { slotProps, render, asChild, children, ...elementProps } = props;
  const api = BoardContext.usePart("BoardList");
  const key = ColumnContext.usePart("BoardList");
  const atEnd = api.target?.column === key && api.target.before === null;
  const node = useRender({
    render,
    asChild,
    element: "ul",
    props: api.getListProps(),
    elementProps,
    children: (
      <>
        {children}
        {atEnd ? <Slot {...slotProps} /> : null}
      </>
    ),
  });

  return <SlotContext.Provider value={{ props: slotProps }}>{node}</SlotContext.Provider>;
}

export interface BoardCardProps extends PartProps<"li"> {
  /** The `key` of the card in `columns`. */
  readonly cardKey: string;
}

export function BoardCard(props: BoardCardProps): ReactNode {
  const { cardKey, render, asChild, children, ...elementProps } = props;
  const api = BoardContext.usePart("BoardCard");
  const slot = SlotContext.usePart("BoardCard");
  const node = useRender({
    render,
    asChild,
    element: "li",
    props: api.getCardProps({ key: cardKey }),
    elementProps,
    children,
  });

  return (
    <CardContext.Provider value={cardKey}>
      {api.target?.before === cardKey ? <Slot {...slot.props} /> : null}
      {node}
    </CardContext.Provider>
  );
}

function drawing(glyph: object): ReactNode {
  return (
    <svg {...glyph} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        d="M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BoardHandle(props: PartProps<"button">): ReactNode {
  const { render, asChild, children, ...elementProps } = props;
  const api = BoardContext.usePart("BoardHandle");
  const key = CardContext.usePart("BoardHandle");

  return useRender({
    render,
    asChild,
    element: "button",
    props: api.getHandleProps({ key }),
    elementProps,
    children: children ?? drawing(api.getGlyphProps()),
  });
}
