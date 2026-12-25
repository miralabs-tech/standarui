import { ReorderList } from "../../../src/components/reorder-list/composed";
import {
  ReorderListHandle,
  ReorderListItem,
  ReorderListMoveDown,
  ReorderListMoveUp,
  ReorderListRoot,
} from "../../../src/components/reorder-list/reorder-list";
import type { ParityCase } from "../../composed.harness";

const up = (name: string): string => `Move ${name} up`;
const down = (name: string): string => `Move ${name} down`;

export const parity: readonly ParityCase[] = [
  {
    name: "reorder-list",
    composed: (
      <ReorderList
        id="tasks"
        items={["Write"]}
        getKey={(task) => task}
        getLabel={(task) => task}
        moveUpLabel={up}
        moveDownLabel={down}
      >
        {(task) => task}
      </ReorderList>
    ),
    parts: (
      <ReorderListRoot
        id="tasks"
        items={[{ key: "Write", label: "Write" }]}
        moveUpLabel={up}
        moveDownLabel={down}
      >
        <ReorderListItem itemKey="Write">
          <ReorderListHandle />
          Write
          <ReorderListMoveUp />
          <ReorderListMoveDown />
        </ReorderListItem>
      </ReorderListRoot>
    ),
  },
];
