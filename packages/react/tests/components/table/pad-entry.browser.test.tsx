import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TableBody,
  TableCell,
  TableGrid,
  TableRoot,
  type TableRootProps,
  TableRow,
  TableRowCheckbox,
} from "../../../src/components/table/table";
import { focusedText, mountFromOrigin, type OriginPlace, pad } from "../../pad.harness";
import { type Mounted, realKey, settle, unmountAll } from "../../render-harness";

afterEach(() => unmountAll());

const ITEMS = Array.from({ length: 8 }, (_, index) => ({
  value: `r${index + 1}`,
  label: `Row ${index + 1}`,
}));

interface SceneProps {
  readonly selected?: string | undefined;
  readonly checkboxes?: boolean | undefined;
  readonly onValueChange?: TableRootProps["onValueChange"];
}

function table({ selected, checkboxes, onValueChange }: SceneProps): React.ReactNode {
  return (
    <TableRoot
      label="Rows"
      items={ITEMS}
      selectionMode="single"
      defaultValue={selected === undefined ? [] : [selected]}
      onValueChange={onValueChange}
    >
      <TableGrid>
        <TableBody>
          {(row) => (
            <TableRow value={row.value}>
              {checkboxes === true ? (
                <TableCell column="select">
                  <TableRowCheckbox />
                </TableCell>
              ) : null}
              <TableCell column="name" header style={{ width: 160, height: 32 }}>
                {row.node.label}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </TableGrid>
    </TableRoot>
  );
}

function focused(): string {
  const node = document.activeElement;
  const row = node?.closest<HTMLElement>("tr[data-value]") ?? null;
  if (row === null) return node?.getAttribute("data-testid") ?? focusedText() ?? "nothing";
  const name = `row ${row.dataset.value?.slice(1)}`;
  return node === row ? name : `${node?.tagName.toLowerCase()} of ${name}`;
}

function selection(view: Mounted): (string | undefined)[] {
  return [...view.container.querySelectorAll<HTMLElement>('tr[aria-selected="true"]')].map(
    (row) => row.dataset.value,
  );
}

async function mountTable(props: SceneProps, place?: OriginPlace) {
  return mountFromOrigin(table(props), place);
}

async function press(intent: Parameters<typeof pad>[0]): Promise<void> {
  await pad(intent);
  await settle();
}

describe("the d-pad of the gamepad, entering a table where Tab enters", () => {
  it("P1: lands on the selected row, not on the nearest one", async () => {
    await mountTable({ selected: "r5" });
    await press("moveDown");
    expect(focused()).toBe("row 5");
  });

  it("P2: entering alone leaves the selection alone", async () => {
    const onValueChange = vi.fn();
    const { view } = await mountTable({ selected: "r5", onValueChange });
    await press("moveDown");
    expect(focused()).toMatch(/^row \d+$/);
    expect({ selected: selection(view), calls: onValueChange.mock.calls }).toEqual({
      selected: ["r5"],
      calls: [],
    });
  });

  it("P3: one moveDown after a d-pad entry selects and focuses what it does after a Tab entry", async () => {
    const first = await mountTable({ selected: "r5" });
    await realKey("{Tab}");
    await press("moveDown");
    const afterTab = { focus: focused(), selected: selection(first.view) };
    first.view.unmount();

    const second = await mountTable({ selected: "r5" });
    await press("moveDown");
    await press("moveDown");
    expect({ focus: focused(), selected: selection(second.view) }).toEqual(afterTab);
  });

  it("P4: comes back to the row it left, not to the row it first entered", async () => {
    const { origin } = await mountTable({}, "before");
    await press("moveRight");
    expect(focused()).toBe("row 1");
    await press("moveDown");
    await press("moveDown");
    await press("moveDown");
    expect(focused()).toBe("row 4");
    await press("moveLeft");
    expect(document.activeElement).toBe(origin);
    await press("moveRight");
    expect(focused()).toBe("row 4");
  });

  it("P5: with row checkboxes, a first entry lands on the selected row, the only row the engine keeps", async () => {
    const first = await mountTable({ selected: "r5", checkboxes: true });
    await realKey("{Tab}");
    const byTab = focused();
    expect(byTab).toBe("row 5");
    first.view.unmount();

    await mountTable({ selected: "r5", checkboxes: true });
    await press("moveDown");
    expect(focused()).toBe(byTab);
  });

  it("P6: with row checkboxes, comes back to the row it left", async () => {
    const { origin } = await mountTable({ selected: "r5", checkboxes: true }, "before");
    await press("moveRight");
    expect(focused()).toBe("row 5");
    await press("moveDown");
    expect(focused()).toBe("row 6");
    await press("moveLeft");
    expect(document.activeElement).toBe(origin);
    await press("moveRight");
    expect(focused()).toBe("row 6");
  });

  it("K1: a real Tab from before the table lands on the selected row", async () => {
    await mountTable({ selected: "r5" });
    await realKey("{Tab}");
    expect(focused()).toBe("row 5");
  });
});
