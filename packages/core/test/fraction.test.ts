import { describe, expect, test } from "vitest";
import { formatStack } from "../src/index.js";
import { d, ZERO, RpnCalculator, processLine, expectStack } from "./support/calculator.js";

describe("RpnCalculator", () => {
  test("fraction input parses proper and mixed fractions", () => {
    const calc = new RpnCalculator();

    processLine(calc, "1..2 1.1.2 -1.1.2");
    expectStack(calc, [ZERO, d("0.5"), d("1.5"), d("-1.5")]);
    expect(calc.display.fraction.enabled).toBe(false);
    expect(formatStack(calc.stack, calc.display)).toBe("-1.5");
  });

  test("fraction input enforces HP entry digit limits", () => {
    const calc = new RpnCalculator();
    processLine(calc, "20");

    expect(() => processLine(calc, "12345678.12345.2")).toThrow(
      "fraction integer and numerator must not exceed 12 digits total",
    );
    expect(() => processLine(calc, "1.2.10000")).toThrow(
      "fraction denominator must not exceed 4 digits",
    );
    expect(() => processLine(calc, "000000000001.1.2")).toThrow(
      "fraction integer and numerator must not exceed 12 digits total",
    );
    expectStack(calc, [ZERO, ZERO, ZERO, d(20)]);
  });

  test("fraction input accepts the HP digit-limit boundaries", () => {
    const calc = new RpnCalculator();

    processLine(calc, "12345678.1234.9999 15..8192");

    expect(calc.y.eq("12345678.1234123")).toBe(true);
    expect(calc.x.eq(d(15).div(8192))).toBe(true);
  });

  test("fraction input uses the current display mode and denominator", () => {
    const calc = new RpnCalculator();

    processLine(calc, "frac 8 frac 1..2");
    expect(calc.display.fraction.enabled).toBe(false);
    expect(calc.display.fraction.maxDenominator).toBe(8);
    expect(formatStack(calc.stack, calc.display)).toBe("0.5");

    processLine(calc, "frac 1.1.2 3..4 +");
    expect(calc.x.toString()).toBe("2.25");
    expect(calc.display.fraction.maxDenominator).toBe(8);
    expect(formatStack(calc.stack, calc.display)).toBe("2 1/4");
  });

  test("invalid fraction input rolls back the whole line", () => {
    const calc = new RpnCalculator();
    processLine(calc, "20");

    expect(() => processLine(calc, "1..0")).toThrow("fraction denominator must not be zero");
    expect(calc.display.fraction.enabled).toBe(false);
    expectStack(calc, [ZERO, ZERO, ZERO, d(20)]);
  });

  test("base modes do not parse fraction input", () => {
    const calc = new RpnCalculator();
    processLine(calc, "hex a");

    expect(() => processLine(calc, "1..2")).toThrow('unknown token: "1..2"');
    expect(calc.display.fraction.enabled).toBe(false);
    expectStack(calc, [ZERO, ZERO, ZERO, d(10)]);
  });

  test("fraction display toggles decimal values without changing the stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1.25 frac");

    expect(calc.x.toString()).toBe("1.25");
    expect(calc.display.fraction.enabled).toBe(true);
    expect(formatStack(calc.stack, calc.display)).toBe("1 1/4");

    processLine(calc, "frac");
    expect(calc.display.fraction.enabled).toBe(false);
    expect(formatStack(calc.stack, calc.display)).toBe("1.25");
  });

  test("fraction display uses a configurable maximum denominator", () => {
    const calc = new RpnCalculator();

    processLine(calc, "1.33333333333333 frac 8");
    expect(calc.display.fraction.maxDenominator).toBe(8);
    expect(formatStack(calc.stack, calc.display)).toBe("↓ 1 1/3");

    processLine(calc, "1.2 frac 4");
    expect(formatStack(calc.stack, calc.display)).toBe("↓ 1 1/4");

    processLine(calc, "frac 0");
    expect(calc.display.fraction.maxDenominator).toBe(4095);
  });

  test("fraction display indicates whether an approximation is above or below the exact value", () => {
    const calc = new RpnCalculator();

    processLine(calc, "1.25 frac 4");
    expect(formatStack(calc.stack, calc.display)).toBe("1 1/4");

    processLine(calc, "1.2");
    expect(formatStack(calc.stack, calc.display)).toBe("↓ 1 1/4");

    processLine(calc, "0.26");
    expect(formatStack(calc.stack, calc.display)).toBe("↑ 1/4");

    processLine(calc, "-0.26");
    expect(formatStack(calc.stack, calc.display)).toBe("↑ -1/4");
  });

  test("fraction display detects approximations hidden by internal decimal precision", () => {
    const calc = new RpnCalculator();

    processLine(calc, "1 3 / frac");
    expect(formatStack(calc.stack, calc.display)).toBe("↓ 1/3");

    processLine(calc, "2 3 /");
    expect(formatStack(calc.stack, calc.display)).toBe("↑ 2/3");
  });

  test("fraction rounding removes the approximation indicator", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1.2 frac 4");
    expect(formatStack(calc.stack, calc.display)).toBe("↓ 1 1/4");

    processLine(calc, "rnd");

    expect(calc.x.toString()).toBe("1.25");
    expect(formatStack(calc.stack, calc.display)).toBe("1 1/4");
  });

  test("fraction display handles negative and improper values", () => {
    const calc = new RpnCalculator();

    processLine(calc, "-1.25 frac");
    expect(formatStack(calc.stack, calc.display)).toBe("-1 1/4");

    processLine(calc, "2.99999999999999");
    expect(formatStack(calc.stack, calc.display)).toBe("↓ 3");

    processLine(calc, "-0.0001 frac 4");
    expect(formatStack(calc.stack, calc.display)).toBe("↑ 0");
  });

  test("decimal display modes turn fraction display off", () => {
    const calc = new RpnCalculator();

    processLine(calc, "1.25 frac fix 2");
    expect(calc.display.fraction.enabled).toBe(false);
    expect(formatStack(calc.stack, calc.display)).toBe("1.25");

    processLine(calc, "frac all");
    expect(calc.display.fraction.enabled).toBe(false);
  });

  test("invalid fraction denominator rolls back display changes", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1.25 frac 8");

    expect(() => processLine(calc, "frac 4096")).toThrow(
      "fraction denominator must be an integer from 0 to 4095",
    );
    expect(calc.display.fraction.enabled).toBe(true);
    expect(calc.display.fraction.maxDenominator).toBe(8);
    expect(formatStack(calc.stack, calc.display)).toBe("1 1/4");
  });
});
