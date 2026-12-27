import { afterEach, describe, expect, it, vi } from "vitest";
import { connect } from "../../../src/components/number-ticker/number-ticker.connect";
import { getNumberGlyphs } from "../../../src/components/number-ticker/number-ticker.format";
import { machine } from "../../../src/components/number-ticker/number-ticker.machine";
import type {
  NumberTickerApi,
  NumberTickerMachineProps,
  NumberTickerSchema,
} from "../../../src/components/number-ticker/number-ticker.types";
import { connectWithoutDom, type PlainPropTypes } from "../node-harness";

type Api = NumberTickerApi<PlainPropTypes>;

function start(props: NumberTickerMachineProps) {
  const harness = connectWithoutDom<NumberTickerSchema, Api>({ machine, connect, props });
  harness.service.start();
  return harness;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("number-ticker glyphs", () => {
  it("keys the digits from the decimal point, so a place keeps its key", () => {
    const small = getNumberGlyphs(34.5, "en-US", {}).map((glyph) => glyph.key);
    const big = getNumberGlyphs(1234.5, "en-US", {}).map((glyph) => glyph.key);

    expect(small).toEqual(["integer1", "integer0", "decimal0", "fraction0"]);
    expect(big).toEqual(["integer3", "group3", "integer2", ...small]);
  });

  it("reads localised digits and keeps symbols apart", () => {
    const glyphs = getNumberGlyphs(-12, "ar-EG", {});

    expect(glyphs.filter((glyph) => glyph.digit !== null).map((glyph) => glyph.digit)).toEqual([
      1, 2,
    ]);
    expect(glyphs.some((glyph) => glyph.digit === null)).toBe(true);
  });
});

describe("number-ticker without a DOM", () => {
  it("is immediate at first, then rolls up or down", () => {
    const ticker = start({ value: 10 });
    expect(ticker.api().getRootProps()["data-immediate"]).toBe("");

    ticker.setProps({ value: 12 });
    expect(ticker.api().getRootProps()["data-direction"]).toBe("up");
    expect(ticker.api().getRootProps()["data-immediate"]).toBeUndefined();

    ticker.setProps({ value: 3 });
    expect(ticker.api().getRootProps()["data-direction"]).toBe("down");
  });

  it("is immediate again when the locale or the format changes", () => {
    const ticker = start({ value: 10 });
    ticker.setProps({ value: 11 });
    ticker.setProps({ locale: "fr-FR" });

    expect(ticker.api().getRootProps()["data-immediate"]).toBe("");
    expect(ticker.api().getRootProps()["data-direction"]).toBeUndefined();
  });

  it("holds the announced text until the value has rested", () => {
    vi.useFakeTimers();
    const ticker = start({ value: 1 });

    ticker.setProps({ value: 2 });
    expect(ticker.api().text).toBe("2");
  });

  it("announces the current value once announce is switched on", () => {
    const ticker = start({ value: 10, announce: false });

    ticker.setProps({ value: 50 });
    ticker.setProps({ announce: true });

    expect(ticker.api().text).toBe("50");
  });

  it("is a live region only when asked", () => {
    expect(start({ value: 1 }).api().getValueProps()["aria-live"]).toBeUndefined();
    expect(start({ value: 1, announce: true }).api().getValueProps()["aria-live"]).toBe("polite");
  });
});
