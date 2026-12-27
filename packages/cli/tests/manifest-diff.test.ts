import { describe, expect, it } from "vitest";
import {
  type ComponentManifest,
  diffManifests,
  type ManifestComponent,
  renderDiff,
  restrictDiff,
} from "../src/manifest-diff";

function component(props: string[]): ManifestComponent {
  return {
    scope: null,
    parts: [],
    imports: [],
    composed: false,
    api: null,
    props: { Props: props },
    aliases: {},
    flows: {},
  };
}

function manifest(version: string, shapes: Record<string, string[]>): ComponentManifest {
  return {
    schema: 1,
    version,
    components: Object.fromEntries(
      Object.entries(shapes).map(([name, props]) => [name, component(props)]),
    ),
  };
}

describe("restrictDiff", () => {
  const before = manifest("0.0.0", { select: ["a?", "b"], tabs: ["x", "y"], menu: ["m"] });
  const after = manifest("0.0.1", { select: ["a?"], tabs: ["x"], toast: ["t"] });
  const full = diffManifests(before, after, []);

  it("is breaking before the restriction", () => {
    expect(full.breaking).toBe(true);
    expect(Object.keys(full.changed)).toEqual(["select", "tabs"]);
    expect(full.components.removed).toEqual(["menu"]);
    expect(full.components.added).toEqual(["toast"]);
  });

  it("keeps only the installed components", () => {
    const kept = restrictDiff(full, new Set(["select"]));
    expect(Object.keys(kept.changed)).toEqual(["select"]);
    expect(kept.components).toEqual({ added: [], removed: [], renamed: [] });
    expect(kept.breaking).toBe(true);
  });

  it("is not breaking when the installed components did not break", () => {
    const kept = restrictDiff(full, new Set(["button"]));
    expect(kept.breaking).toBe(false);
    expect(kept.changed).toEqual({});
  });

  it("reports an installed component that left the registry", () => {
    const kept = restrictDiff(full, new Set(["menu"]));
    expect(kept.components.removed).toEqual(["menu"]);
    expect(kept.breaking).toBe(true);
  });

  it("reports the new name of an installed component", () => {
    const renamed = diffManifests(
      manifest("0.0.0", { select: ["a"] }),
      manifest("0.0.1", { picker: ["a"] }),
      [{ since: "0.0.1", kind: "component", from: "select", to: "picker" }],
    );
    expect(renderDiff(restrictDiff(renamed, new Set(["select"])))).toContain(
      "composant renommé : `select` → `picker`",
    );
  });
});

describe.each(["effects", "site"] as const)("API changes of %s", (section) => {
  const withEffects = (
    entries: Record<string, { options?: string[]; attributes?: string[]; reads?: string[] }>,
  ): ComponentManifest => ({
    ...manifest("0.0.0", {}),
    [section]: Object.fromEntries(
      Object.entries(entries).map(([name, entry]) => [
        name,
        { api: `${name}.json`, styles: `site/${name}.css`, ...entry },
      ]),
    ),
  });
  const before = withEffects({
    magnetic: { options: ["max", "strength"], attributes: ["data-magnetic"] },
    shake: { reads: ["--sui-shake-duration"] },
    tilt: {},
  });
  const after = withEffects({
    magnetic: { options: ["strength"], attributes: ["data-magnetic"] },
    shake: { reads: ["--sui-shake-duration", "--sui-shake-distance"] },
    spotlight: {},
  });
  const full = diffManifests(before, after, []);

  it("reports them like those of a component", () => {
    expect(full.breaking).toBe(true);
    expect(renderDiff(full)).toBe(
      [
        "**Rupture**",
        "",
        "## magnetic",
        "",
        "- option retirée : `max`",
        "",
        "## shake",
        "",
        "- lecture ajoutée : `--sui-shake-distance`",
        "",
        "## spotlight",
        "",
        "- effet ajouté",
        "",
        "## tilt",
        "",
        "- effet retiré",
        "",
      ].join("\n"),
    );
  });

  it("keeps only the installed effects", () => {
    const kept = restrictDiff(full, new Set(["shake"]));
    expect(kept.breaking).toBe(false);
    expect(renderDiff(kept)).toBe("## shake\n\n- lecture ajoutée : `--sui-shake-distance`\n");
    expect(restrictDiff(full, new Set(["magnetic"])).breaking).toBe(true);
    expect(restrictDiff(full, new Set(["tilt"])).breaking).toBe(true);
  });
});
