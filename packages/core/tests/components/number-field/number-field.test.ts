import { describe, expect, it } from "vitest";
import {
  clampValue,
  formatNumber,
  parseNumber,
  stepValue,
} from "../../../src/components/number-field/number-field.format";

const LOCALES = ["en", "fr", "de", "ar-EG", "hi-IN"];
const OPTIONS: Intl.NumberFormatOptions[] = [
  {},
  { style: "percent", maximumFractionDigits: 2 },
  { style: "currency", currency: "EUR" },
  { style: "currency", currency: "USD", currencySign: "accounting" },
  { style: "unit", unit: "kilometer-per-hour" },
  { style: "unit", unit: "day", unitDisplay: "long" },
];

describe("number-field format", () => {
  it("reads back what it formats", () => {
    for (const locale of LOCALES) {
      for (const options of OPTIONS) {
        for (const value of [0, 1, 2, 3, 11, -5, 0.25, -1234.5, 1234567]) {
          const text = formatNumber(value, locale, options);
          // Arabic spells one and two days as words, with no digit to read.
          if (!/\p{Nd}/u.test(text)) continue;
          expect(parseNumber(text, locale, options), `${locale} ${text}`).toBe(value);
        }
      }
    }
  });

  it("reads each locale's own signs", () => {
    expect(parseNumber("1,234.5", "en")).toBe(1234.5);
    expect(parseNumber("1 234,5", "fr")).toBe(1234.5);
    expect(parseNumber("1.234,5", "de")).toBe(1234.5);
    expect(parseNumber("١٬٢٣٤٫٥", "ar-EG")).toBe(1234.5);
    expect(parseNumber("12,34,567.5", "hi-IN")).toBe(1234567.5);
    expect(formatNumber(1234567, "hi-IN")).toBe("12,34,567");
  });

  it("accepts ASCII digits and both minus signs everywhere", () => {
    for (const locale of LOCALES) {
      expect(parseNumber("-12", locale)).toBe(-12);
      expect(parseNumber("−12", locale)).toBe(-12);
    }
  });

  it("reads digits typed from another numbering system", () => {
    expect(parseNumber("１２", "ja")).toBe(12);
    expect(parseNumber("－１，２３４．５", "ja")).toBe(-1234.5);
    expect(parseNumber("＋７", "en")).toBe(7);
    expect(parseNumber("٤٢", "en")).toBe(42);
    expect(parseNumber("۴۲", "fr")).toBe(42);
    expect(parseNumber("٠١٢٣٤٥٦٧٨٩", "en")).toBe(123456789);
    expect(parseNumber("۰۱۲۳۴۵۶۷۸۹", "ar-EG")).toBe(123456789);
    expect(parseNumber("１２", "en", { numberingSystem: "fullwide" })).toBe(12);
  });

  it("does not take a superscript or a fraction for a digit", () => {
    for (const text of ["²15", "5²", "1½", "①"]) {
      expect(parseNumber(text, "fr"), text).toBeUndefined();
    }
  });

  it("takes a dot for the decimal of a comma locale that does not group with it", () => {
    expect(parseNumber("1.5", "fr")).toBe(1.5);
    expect(parseNumber("1.500", "fr")).toBe(1.5);
  });

  it("reads a lone group sign as the decimal one unless three digits follow", () => {
    expect(parseNumber("1.5", "de")).toBe(1.5);
    expect(parseNumber("1.500", "de")).toBe(1500);
    expect(parseNumber("1,5", "en")).toBe(1.5);
    expect(parseNumber("1,500", "en")).toBe(1500);
  });

  it("reads a percentage with or without its sign", () => {
    const percent = { style: "percent" } as const;
    expect(parseNumber("25", "en", percent)).toBe(0.25);
    expect(parseNumber("25 %", "fr", percent)).toBe(0.25);
    expect(parseNumber("25%", "en")).toBeUndefined();
  });

  it("tells an empty text from garbage", () => {
    expect(parseNumber("", "en")).toBeNull();
    expect(parseNumber("  ", "fr")).toBeNull();
    for (const text of ["abc", "-", ".", "1.2.3", "12a", "1-2"]) {
      expect(parseNumber(text, "en"), text).toBeUndefined();
    }
  });

  it("steps to the next multiple counted from min", () => {
    expect(stepValue(7, 1, { step: 5 })).toBe(10);
    expect(stepValue(7, -1, { step: 5 })).toBe(5);
    expect(stepValue(10, 1, { step: 5 })).toBe(15);
    expect(stepValue(7, 1, { step: 5, min: 2 })).toBe(12);
    expect(stepValue(98, 1, { step: 5, max: 99 })).toBe(99);
    expect(stepValue(99, -1, { step: 5, max: 99 })).toBe(95);
  });

  it("starts an empty field on a bound or zero", () => {
    expect(stepValue(null, 1, { step: 1, min: 3 })).toBe(3);
    expect(stepValue(null, 1, { step: 1 })).toBe(0);
    expect(stepValue(null, -1, { step: 1, max: 9 })).toBe(9);
    expect(stepValue(null, -1, { step: 1, max: -4 })).toBe(-4);
    expect(stepValue(null, -1, { step: 1, min: 2 })).toBe(2);
  });

  it("leaves no floating-point residue", () => {
    expect(stepValue(0.1, 1, { step: 0.1 })).toBe(0.2);
    expect(stepValue(0.2, 1, { step: 0.1 })).toBe(0.3);
    expect(stepValue(0.3, -1, { step: 0.1 })).toBe(0.2);
    expect(stepValue(3e-7, 1, { step: 1e-7 })).toBe(4e-7);
  });

  it("clamps", () => {
    expect(clampValue(5, 0, 3)).toBe(3);
    expect(clampValue(-5, 0, 3)).toBe(0);
    expect(clampValue(2)).toBe(2);
  });
});
