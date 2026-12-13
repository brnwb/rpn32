import { describe, expect, test } from "vitest";
import { DisplayMode, formatNumber, formatStack } from "../src/index.js";
import { d, ZERO, RpnCalculator, processLine, expectStack } from "./support/calculator.js";

describe("RpnCalculator", () => {
  test("rnd rounds X internally according to fixed display format", () => {
    const calc = new RpnCalculator();
    processLine(calc, "12.3456 fix 2 rnd");
    expect(calc.x.toString()).toBe("12.35");
  });

  test("rnd uses fixed decimal places when display falls back to scientific notation", () => {
    const calc = new RpnCalculator();
    processLine(calc, "123456789.012 fix 4 rnd");
    expect(calc.x.toString()).toBe("123456789.012");
    expect(formatStack(calc.stack, calc.display)).toBe("1.2346e+8");
  });

  test("rnd avoids materializing huge fixed-point strings", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1.2345e9000000000000000 fix 2 rnd");
    expect(calc.x.toString()).toBe("1.2345e+9000000000000000");
  });

  test("rnd rounds X internally according to scientific display format", () => {
    const calc = new RpnCalculator();
    processLine(calc, "12.3456 sci 3 rnd");
    expect(calc.x.toString()).toBe("12.35");
  });

  test("rnd rounds X internally according to fraction display format", () => {
    const calc = new RpnCalculator();

    processLine(calc, "1.2 frac 4 rnd");
    expect(calc.x.toString()).toBe("1.25");
    expect(formatStack(calc.stack, calc.display)).toBe("1 1/4");

    processLine(calc, "1.234 frac 100 rnd");
    expect(calc.x.toString()).toBe("1.23404255319149");
    expect(formatStack(calc.stack, calc.display)).toBe("↑ 1 11/47");
  });

  test("rnd saves its input in lastx", () => {
    const calc = new RpnCalculator();

    processLine(calc, "8 2 /");
    expect(calc.lastX.toString()).toBe("2");

    processLine(calc, "1.2 frac 4 rnd");
    expect(calc.x.toString()).toBe("1.25");
    expect(calc.lastX.toString()).toBe("1.2");

    processLine(calc, "1.234 fix 1 round");
    expect(calc.x.toString()).toBe("1.2");
    expect(calc.lastX.toString()).toBe("1.234");
  });

  test("round is an alias for rnd", () => {
    const calc = new RpnCalculator();
    processLine(calc, "12.3456 fix 2 round");
    expect(calc.x.toString()).toBe("12.35");
  });

  test("display mode commands do not push the digit argument", () => {
    const calc = new RpnCalculator();
    processLine(calc, "10 3 / fix 2");
    expect(calc.x.toString()).toBe("3.33333333333333");
    expect(calc.display.mode).toBe(DisplayMode.Fix);
    expect(calc.display.digits).toBe(2);
    expect(formatStack(calc.stack, calc.display)).toBe("3.33");
  });

  test("display mode digit counts must be plain decimal integers", () => {
    const calc = new RpnCalculator();
    processLine(calc, "10 fix 2");

    expect(() => processLine(calc, "sci 0x3")).toThrow(
      'display digit count must be an integer: "0x3"',
    );
    expect(() => processLine(calc, "sci 2.5")).toThrow(
      'display digit count must be an integer: "2.5"',
    );
    expect(() => processLine(calc, "sci 12")).toThrow("display digit count must be from 0 to 11");
    expect(calc.display.mode).toBe(DisplayMode.Fix);
    expect(calc.display.digits).toBe(2);
    expectStack(calc, [ZERO, ZERO, ZERO, d(10)]);
  });

  test("scientific display mode", () => {
    const calc = new RpnCalculator();
    processLine(calc, "12345 sci 4");
    expect(formatStack(calc.stack, calc.display)).toBe("1.2345e+4");
  });

  test("engineering display mode", () => {
    const calc = new RpnCalculator();
    processLine(calc, "12345 eng 3");
    expect(formatStack(calc.stack, calc.display)).toBe("12.35e+3");
  });

  test("engineering display preserves significant digits when rounding changes the exponent", () => {
    const calc = new RpnCalculator();
    processLine(calc, "999.99 eng 3");
    expect(formatStack(calc.stack, calc.display)).toBe("1.000e+3");
  });

  test("all display mode restores compact display", () => {
    const calc = new RpnCalculator();
    processLine(calc, "5 fix 2 all");
    expect(calc.display.mode).toBe(DisplayMode.All);
    expect(formatStack(calc.stack, calc.display)).toBe("5");
  });

  test("all display uses scientific notation when ordinary notation exceeds 12 digits", () => {
    expect(formatNumber(d("999999999999"))).toBe("999999999999");
    expect(formatNumber(d("1000000000000"))).toBe("1e+12");
    expect(formatNumber(d("-1000000000000"))).toBe("-1e+12");
    expect(formatNumber(d("0.00000000001"))).toBe("0.00000000001");
    expect(formatNumber(d("0.000000000001"))).toBe("1e-12");
    expect(formatNumber(d("-0.000000000001"))).toBe("-1e-12");
    expect(formatNumber(d("0.12345678901"))).toBe("0.12345678901");
    expect(formatNumber(d("0.123456789012"))).toBe("1.23456789012e-1");
    expect(formatNumber(d("1e9000000000000000"))).toBe("1e+9000000000000000");
  });

  test("all display chooses notation after rounding to 12 significant digits", () => {
    expect(formatNumber(d("999999999999.4"))).toBe("999999999999");
    expect(formatNumber(d("999999999999.5"))).toBe("1e+12");
    expect(formatNumber(d("0.000000000009999999999995"))).toBe("0.00000000001");
  });

  test("fixed display rounds positive and negative values", () => {
    const positive = new RpnCalculator();
    processLine(positive, "2.345 fix 2");
    expect(formatStack(positive.stack, positive.display)).toBe("2.35");

    const negative = new RpnCalculator();
    processLine(negative, "-2.345 fix 2");
    expect(formatStack(negative.stack, negative.display)).toBe("-2.35");
  });

  test("fixed display falls back to scientific notation for very small values", () => {
    const calc = new RpnCalculator();
    processLine(calc, "0.000042 fix 4");
    expect(formatStack(calc.stack, calc.display)).toBe("4.2000e-5");
  });

  test("fixed display stays fixed when rounding produces a significant digit", () => {
    const calc = new RpnCalculator();
    processLine(calc, "0.000062 fix 4");
    expect(formatStack(calc.stack, calc.display)).toBe("0.0001");

    processLine(calc, "rnd");
    expect(calc.x.toString()).toBe("0.0001");
    expect(calc.lastX.toString()).toBe("0.000062");
  });

  test("fixed display falls back to scientific notation for values too wide for fixed", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1234567890123 fix 2");
    expect(formatStack(calc.stack, calc.display)).toBe("1.23e+12");
  });

  test("fixed display checks width after rounding", () => {
    const calc = new RpnCalculator();
    processLine(calc, "999999999999.9 fix 0");
    expect(formatStack(calc.stack, calc.display)).toBe("1e+12");
  });

  test("fixed display avoids materializing huge fixed-point strings", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1e9000000000000000 fix 2");
    expect(formatStack(calc.stack, calc.display)).toBe("1.00e+9000000000000000");
  });

  test("engineering display handles small numbers", () => {
    const calc = new RpnCalculator();
    processLine(calc, "0.00123 eng 3");
    expect(formatStack(calc.stack, calc.display)).toBe("1.230e-3");
  });

  test("format number trims trailing decimal zeroes", () => {
    expect(formatNumber(d("0.625000000000"))).toBe("0.625");
    expect(formatNumber(d("5.00000000000"))).toBe("5");
  });

  test("format stack compact", () => {
    expect(formatStack([ZERO, ZERO, ZERO, ZERO])).toBe("0");
    expect(formatStack([ZERO, ZERO, d(3), d(2)])).toBe("2");
    expect(formatStack([d(1), ZERO, ZERO, d(2)])).toBe("2");
  });

  test("format stack full", () => {
    expect(formatStack([ZERO, ZERO, ZERO, d(7)], undefined, { full: true })).toBe(
      "T: 0  Z: 0  Y: 0  X: 7",
    );
  });
});
