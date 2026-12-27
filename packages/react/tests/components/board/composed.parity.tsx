import {
  BoardCard,
  BoardColumn,
  BoardColumnTitle,
  BoardHandle,
  BoardList,
  BoardRoot,
} from "../../../src/components/board/board";
import { Board } from "../../../src/components/board/composed";
import type { ParityCase } from "../../composed.harness";

const move = (name: string): string => `Move ${name}`;

export const parity: readonly ParityCase[] = [
  {
    name: "board",
    composed: (
      <Board
        id="tasks"
        label="Tasks"
        columns={[{ key: "todo", label: "To do", items: ["Write"] }]}
        getKey={(task) => task}
        getLabel={(task) => task}
        moveLabel={move}
      >
        {(task) => task}
      </Board>
    ),
    parts: (
      <BoardRoot
        id="tasks"
        aria-label="Tasks"
        columns={[{ key: "todo", label: "To do", items: [{ key: "Write", label: "Write" }] }]}
        moveLabel={move}
      >
        <BoardColumn columnKey="todo">
          <BoardColumnTitle>To do</BoardColumnTitle>
          <BoardList>
            <BoardCard cardKey="Write">
              <BoardHandle />
              Write
            </BoardCard>
          </BoardList>
        </BoardColumn>
      </BoardRoot>
    ),
  },
];
