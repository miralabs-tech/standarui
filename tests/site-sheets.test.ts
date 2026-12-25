import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const dir = path.resolve(import.meta.dirname, "../packages/core/src/site");

const read = (file: string): string =>
  readFileSync(path.join(dir, file), "utf8").replace(/\r\n/g, "\n");

const stripComments = (text: string): string =>
  text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));

const declaredIn = (text: string): string[] =>
  [...stripComments(text).matchAll(/@property\s+(--sui-[\w-]+)/g)].map((m) => m[1] as string);

const writtenBy = (name: string): string[] =>
  [`${name}.ts`, `../../../react/src/site/${name}.tsx`]
    .filter((file) => existsSync(path.join(dir, file)))
    .flatMap((file) => {
      const source = read(file);
      const imported = [...source.matchAll(/from "(\.\.\/effects\/[\w-]+)"/g)].map((m) =>
        read(`${m[1]}.ts`),
      );
      return [source, ...imported];
    })
    .flatMap((source) => [...source.matchAll(/"(--sui-[\w-]+)"\s*:/g)])
    .map((m) => m[1] as string);

const commented = (text: string, offset: number): boolean => {
  const code = stripComments(text).slice(0, offset);
  const start = Math.max(...["{", "}", ";"].map((mark) => code.lastIndexOf(mark))) + 1;
  return text
    .slice(0, start + code.slice(start).search(/\S|$/))
    .trimEnd()
    .endsWith("*/");
};

function outsideLayer(code: string): string {
  let rest = code.replace(/@import[^;]*;/g, "").replace(/@property[^{]*\{[^}]*\}/g, "");
  for (;;) {
    const start = rest.indexOf("@layer sui.site {");
    if (start === -1) return rest.trim();
    let depth = 0;
    let end = rest.indexOf("{", start);
    for (; end < rest.length; end += 1) {
      if (rest[end] === "{") depth += 1;
      if (rest[end] === "}") depth -= 1;
      if (depth === 0) break;
    }
    rest = rest.slice(0, start) + rest.slice(end + 1);
  }
}

function endsOnCover(code: string): boolean {
  return [...code.matchAll(/animation-range(?:-end)?\s*:([^;}]*)/g)].some((match) => {
    let value = match[1] as string;
    while (/\([^()]*\)/.test(value)) value = value.replace(/\([^()]*\)/g, "");
    return value
      .split(",")
      .some((range) => range.match(/\b(cover|contain|entry|exit)\b/g)?.at(-1) === "cover");
  });
}

function problems(name: string, text: string, base: string): string[] {
  const found: string[] = [];
  const code = stripComments(text);
  const isBase = name === "base";
  if (!isBase && !text.startsWith('@import "./base.css";')) found.push("does not import base");
  const declared = new Set([...declaredIn(text), ...declaredIn(base), ...writtenBy(name)]);
  for (const match of code.matchAll(/var\(\s*(--sui-[\w-]+)/g)) {
    if (!declared.has(match[1] as string)) found.push(`reads undeclared ${match[1]}`);
  }
  for (const match of code.matchAll(/@property\s+(--[\w-]+)/g)) {
    if (!commented(text, match.index)) found.push(`no comment on ${match[1]}`);
  }
  const attributes = new Map<string, boolean>();
  for (const match of code.matchAll(new RegExp(`\\[(data-${name}[\\w-]*)`, "g"))) {
    const attribute = match[1] as string;
    attributes.set(attribute, (attributes.get(attribute) ?? false) || commented(text, match.index));
  }
  for (const [attribute, ok] of attributes) if (!ok) found.push(`no comment on ${attribute}`);
  if (code.includes("blur(")) found.push("uses blur(");
  if (code.includes(":dir(")) found.push("uses :dir(, which bundlers rewrite by language");
  if (endsOnCover(code) && !/animation-timeline\s*:[^;}]*\bscroll\(/.test(code)) {
    found.push("ends a range on cover without an animation on scroll()");
  }
  if (isBase) {
    if (!declaredIn(text).includes("--sui-motion")) found.push("does not declare --sui-motion");
  } else if (!/(?:var|style)\(\s*--sui-motion/.test(code)) {
    found.push("does not use --sui-motion");
  }
  if (outsideLayer(code) !== "") found.push("has a rule outside @layer sui.site");
  return found;
}

const BAD = `@property --sui-bad-size {
  syntax: "<length>";
}

[data-bad]:dir(rtl) {
  filter: blur(var(--sui-bad-other));
  animation-range: entry 0% cover min(10%, 1vh);
}
`;

describe("the site sheets", () => {
  const sheets = readdirSync(dir).filter((file) => file.endsWith(".css"));

  it("walks the folder", () => {
    expect(sheets).toContain("base.css");
    expect(sheets).toContain("scroll-reveal.css");
  });

  it.each(sheets)("%s follows the rules of the family", (file) => {
    expect(problems(path.basename(file, ".css"), read(file), read("base.css"))).toEqual([]);
  });

  it("would notice a sheet that breaks them", () => {
    expect(problems("bad", BAD, read("base.css"))).toEqual([
      "does not import base",
      "reads undeclared --sui-bad-other",
      "no comment on --sui-bad-size",
      "no comment on data-bad",
      "uses blur(",
      "uses :dir(, which bundlers rewrite by language",
      "ends a range on cover without an animation on scroll()",
      "does not use --sui-motion",
      "has a rule outside @layer sui.site",
    ]);
  });
});
