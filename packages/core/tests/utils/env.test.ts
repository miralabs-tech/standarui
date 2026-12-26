import ts from "typescript-5.9";
import { describe, expect, it } from "vitest";
// @ts-expect-error the core has no Vite types to declare a raw import
import source from "../../src/utils/env.ts?raw";

type Process = { env: { NODE_ENV?: string } } | undefined;

function evaluate(code: string, process: Process): boolean {
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports: { isDev?: () => boolean } = {};
  new Function("exports", "process", outputText)(exports, process);
  if (exports.isDev === undefined) throw new Error("env.ts exports no isDev");
  return exports.isDev();
}

describe("isDev", () => {
  it("is false in a bundle that replaced NODE_ENV and has no process", () => {
    const bundled = (source as string).replaceAll("process.env.NODE_ENV", '"production"');
    expect(evaluate(bundled, undefined)).toBe(false);
  });

  it("is true with no bundler and no process", () => {
    expect(evaluate(source as string, undefined)).toBe(true);
  });

  it("follows NODE_ENV where process exists", () => {
    expect(evaluate(source as string, { env: { NODE_ENV: "production" } })).toBe(false);
    expect(evaluate(source as string, { env: { NODE_ENV: "development" } })).toBe(true);
  });
});
