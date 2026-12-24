import * as numberTicker from "@standarui/core/number-ticker";
import type { ReactNode } from "react";
import type { PartProps } from "../../create-part";
import { normalizeProps, type ReactPropTypes } from "../../normalize-props";
import { createPartContext } from "../../part-context";
import { splitProps } from "../../split-props";
import { type MachineRuntimeProps, useMachine } from "../../use-machine";
import { useRender } from "../../use-render";

export type NumberTickerApi = numberTicker.NumberTickerApi<ReactPropTypes>;

const NumberTickerContext = createPartContext<NumberTickerApi>("NumberTicker");

export interface UseNumberTickerProps
  extends numberTicker.NumberTickerMachineProps,
    MachineRuntimeProps {}

export function useNumberTicker(props: UseNumberTickerProps): NumberTickerApi {
  return numberTicker.connect(useMachine(numberTicker.machine, props), normalizeProps);
}

const MACHINE_PROPS = [
  "id",
  "ids",
  "getRootNode",
  "dir",
  "value",
  "locale",
  "formatOptions",
  "announce",
] as const;

export interface NumberTickerRootProps
  extends UseNumberTickerProps,
    PartProps<"span", UseNumberTickerProps> {}

export function NumberTickerRoot(props: NumberTickerRootProps): ReactNode {
  const [machineProps, rest] = splitProps(props, MACHINE_PROPS);
  const { render, asChild, children, ...elementProps } = rest;
  const api = useNumberTicker(machineProps);

  return (
    <NumberTickerContext.Provider value={api}>
      {useRender({
        render,
        asChild,
        element: "span",
        props: api.getRootProps(),
        elementProps,
        children,
      })}
    </NumberTickerContext.Provider>
  );
}

function Digit(props: { readonly api: NumberTickerApi; readonly digit: number }): ReactNode {
  const { api, digit } = props;

  return useRender({
    element: "span",
    props: api.getDigitProps({ digit }),
    children: api.cells.map((cell) => (
      <span key={cell} {...api.getCellProps()}>
        {cell}
      </span>
    )),
  });
}

export type NumberTickerVisualProps = Omit<PartProps<"span">, "children" | "asChild">;

export function NumberTickerVisual(props: NumberTickerVisualProps): ReactNode {
  const { render, ...elementProps } = props;
  const api = NumberTickerContext.usePart("NumberTickerVisual");

  return useRender({
    render,
    element: "span",
    props: api.getVisualProps(),
    elementProps,
    children: api.glyphs.map((glyph) =>
      glyph.digit === null ? (
        <span key={glyph.key} {...api.getSymbolProps()}>
          {glyph.text}
        </span>
      ) : (
        <Digit key={glyph.key} api={api} digit={glyph.digit} />
      ),
    ),
  });
}

export type NumberTickerValueProps = Omit<PartProps<"span">, "children" | "asChild">;

export function NumberTickerValue(props: NumberTickerValueProps): ReactNode {
  const { render, ...elementProps } = props;
  const api = NumberTickerContext.usePart("NumberTickerValue");

  return useRender({
    render,
    element: "span",
    props: api.getValueProps(),
    elementProps,
    children: api.text,
  });
}
