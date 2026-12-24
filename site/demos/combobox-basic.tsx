import { Combobox } from "@standarui/react/combobox";
import type { ReactNode } from "react";

export function ComboboxBasic(): ReactNode {
  return (
    <div data-demo="combobox">
      <Combobox
        aria-label="Country"
        placeholder="Search a country"
        options={[
          {
            id: "africa",
            label: "Africa",
            options: [
              { value: "ci", label: "Côte d'Ivoire", keywords: ["ivory coast"] },
              { value: "re", label: "Réunion", keywords: ["bourbon"] },
              { value: "sn", label: "Sénégal" },
            ],
          },
          {
            id: "asia",
            label: "Asia",
            options: [
              { value: "ae", label: "Émirats arabes unis", keywords: ["uae", "dubai"] },
              { value: "jp", label: "Japan", keywords: ["nippon"] },
              { value: "vn", label: "Viêt Nam" },
            ],
          },
        ]}
      />
      <Combobox
        aria-label="Model"
        placeholder="Pick or type a model"
        allowCustomValue
        options={[
          { value: "compact", label: "Compact" },
          { value: "standard", label: "Standard" },
          { value: "large", label: "Large" },
        ]}
      />
    </div>
  );
}
