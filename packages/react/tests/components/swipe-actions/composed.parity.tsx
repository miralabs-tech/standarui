import { SwipeActions } from "../../../src/components/swipe-actions/composed";
import {
  SwipeActionsContent,
  SwipeActionsGroup,
  SwipeActionsMenu,
  SwipeActionsRoot,
} from "../../../src/components/swipe-actions/swipe-actions";
import type { ParityCase } from "../../composed.harness";

const ACTIONS = [
  { key: "archive", label: "Archive", side: "start" },
  { key: "delete", label: "Delete", side: "end", destructive: true },
] as const;

export const parity: readonly ParityCase[] = [
  {
    name: "swipe-actions",
    composed: (
      <SwipeActions id="report" menuLabel="Actions for Report.pdf" actions={ACTIONS}>
        Report.pdf
      </SwipeActions>
    ),
    parts: (
      <SwipeActionsRoot id="report" menuLabel="Actions for Report.pdf" actions={ACTIONS}>
        <SwipeActionsGroup side="start" />
        <SwipeActionsGroup side="end" />
        <SwipeActionsContent>
          Report.pdf
          <SwipeActionsMenu />
        </SwipeActionsContent>
      </SwipeActionsRoot>
    ),
  },
];
