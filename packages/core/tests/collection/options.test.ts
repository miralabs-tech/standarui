import { describe, expect, it } from "vitest";
import {
  createOptionMatcher,
  filterEntries,
  flattenEntries,
  foldText,
  getOptionMove,
  isOptionGroup,
  moveOption,
  type OptionEntry,
  searchEntries,
} from "../../src/collection/options";

const reunion = { value: "re", label: "Réunion", keywords: ["île", "Bourbon"] };
const ivory = { value: "ci", label: "Côte d'Ivoire" };
const japan = { value: "jp", label: "Japan" };

const entries: readonly OptionEntry[] = [
  { id: "africa", label: "Africa", options: [reunion, ivory] },
  { id: "asia", label: "Asia", options: [japan] },
];

describe("options held as data", () => {
  it("folds case, accents and ligatures", () => {
    expect(foldText("Cœur BRÛLÉ")).toBe("coeur brule");
    expect(foldText("Æsir")).toBe("aesir");
  });

  it("finds every word in any order, in the label or the keywords", () => {
    expect(createOptionMatcher("ivoire cote")(ivory)).toBe(true);
    expect(createOptionMatcher("bourbon reu")(reunion)).toBe(true);
    expect(createOptionMatcher("ile")(reunion)).toBe(true);
    expect(createOptionMatcher("cote japan")(ivory)).toBe(false);
    expect(createOptionMatcher("   ")(japan)).toBe(true);
  });

  it("keeps a group only while one of its options stays, and hands back the objects", () => {
    const kept = filterEntries(entries, createOptionMatcher("bourbon"));
    expect(kept.map((entry) => (isOptionGroup(entry) ? entry.id : entry.value))).toEqual([
      "africa",
    ]);
    expect(flattenEntries(kept)[0]).toBe(reunion);
    expect(filterEntries([japan, ivory], createOptionMatcher("jap"))[0]).toBe(japan);
    expect(filterEntries(entries, createOptionMatcher("nothing"))).toEqual([]);
  });

  it("flattens groups and bare options in order", () => {
    expect(flattenEntries([japan, ...entries]).map((option) => option.value)).toEqual([
      "jp",
      "re",
      "ci",
      "jp",
    ]);
  });

  it("searches with the built-in filter, a custom one, or none", () => {
    expect(flattenEntries(searchEntries(entries, "bourbon", undefined))).toEqual([reunion]);
    expect(searchEntries(entries, "bourbon", null)).toBe(entries);
    expect(searchEntries(entries, "   ", undefined)).toBe(entries);
    const custom = searchEntries(entries, "Jap", (option, query) => option.label.startsWith(query));
    expect(flattenEntries(custom)).toEqual([japan]);
  });

  it("reads a move from a key or its gamepad twin", () => {
    const moves = ["ArrowDown", "moveDown", "ArrowUp", "moveUp", "PageDown", "pageDown"];
    expect(moves.map(getOptionMove)).toEqual([
      "next",
      "next",
      "prev",
      "prev",
      "pageDown",
      "pageDown",
    ]);
    expect(getOptionMove("PageUp")).toBe("pageUp");
    expect(getOptionMove("pageUp")).toBe("pageUp");
    expect(getOptionMove("Enter")).toBeNull();
    expect(getOptionMove("select")).toBeNull();
  });

  it("moves from nothing, wraps on request and clamps a page", () => {
    const options = Array.from({ length: 25 }, (_, index) => ({
      value: String(index),
      label: String(index),
    }));
    const at = (index: number) => options[index] ?? null;
    expect(moveOption(options, null, "next", true)).toBe(at(0));
    expect(moveOption(options, null, "prev", true)).toBe(at(24));
    expect(moveOption(options, at(24), "next", true)).toBe(at(0));
    expect(moveOption(options, at(0), "prev", true)).toBe(at(24));
    expect(moveOption(options, at(24), "next", false)).toBe(at(24));
    expect(moveOption(options, at(0), "prev", false)).toBe(at(0));
    expect(moveOption(options, at(2), "pageDown", true)).toBe(at(12));
    expect(moveOption(options, at(20), "pageDown", true)).toBe(at(24));
    expect(moveOption(options, at(3), "pageUp", true)).toBe(at(0));
    expect(moveOption(options, null, "pageUp", true)).toBe(at(0));
    for (const move of ["next", "prev", "pageDown", "pageUp"] as const) {
      expect(moveOption([], null, move, true)).toBeNull();
    }
  });
});
