import { Sparkline } from "@standarui/react/sparkline";
import type { ReactNode } from "react";

const VALUES = [4, 7, 5, 9, null, 6, 11];

export function SparklineBasic(): ReactNode {
  return (
    <div data-demo="sparkline">
      <Sparkline label="Admissions, last 7 days" values={VALUES} />
      <Sparkline label="Admissions trend, last 7 days" values={VALUES} variant="line" />
    </div>
  );
}
