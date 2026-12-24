import { DistributionBar } from "@standarui/react/distribution-bar";
import type { ReactNode } from "react";

export function DistributionBarBasic(): ReactNode {
  return (
    <DistributionBar
      label="Patients"
      segments={[
        { key: "stable", label: "Stable", value: 1005 },
        { key: "serious", label: "Serious", value: 320 },
        { key: "critical", label: "Critical", value: 120 },
      ]}
    />
  );
}
