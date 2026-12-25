import type { BarChartMachineProps } from "@standarui/core/bar-chart";

interface Row {
  readonly day: string;
  readonly done: number;
  readonly planned: number | null;
  readonly note: boolean;
}

type Props = BarChartMachineProps<Row>;
type Expect<T extends true> = T;
type Accepts<Value, Target> = Value extends Target ? true : false;
type Refuses<Value, Target> = Value extends Target ? false : true;

export type BarChartKeys = [
  Expect<Accepts<"day", Props["category"]>>,
  Expect<Accepts<"done" | "planned", Props["series"][number]["key"]>>,
  Expect<Refuses<"note", Props["category"]>>,
  Expect<Refuses<"day", Props["series"][number]["key"]>>,
  Expect<Refuses<"missing", Props["series"][number]["key"]>>,
];
