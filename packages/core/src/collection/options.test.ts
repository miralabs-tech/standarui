import { describe, expect, it } from "vitest";
import {
  createOptionMatcher,
  filterEntries,
  flattenEntries,
  foldText,
  isOptionGroup,
  type OptionEntry,
} from "./options";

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
});
