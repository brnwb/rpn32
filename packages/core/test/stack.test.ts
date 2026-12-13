import { describe, expect, test } from "vitest";
import { d, ZERO, RpnCalculator, processLine, expectStack } from "./support/calculator.js";

describe("RpnCalculator", () => {
  test("initial stack is four zero registers", () => {
    const calc = new RpnCalculator();
    expectStack(calc, [ZERO, ZERO, ZERO, ZERO]);
    expect(calc.x.eq(ZERO)).toBe(true);
  });

  test("one-line expression", () => {
    const calc = new RpnCalculator();
    processLine(calc, "3 2 +");
    expectStack(calc, [ZERO, ZERO, ZERO, d(5)]);
  });

  test("old-school entry with return between numbers", () => {
    const calc = new RpnCalculator();
    processLine(calc, "3");
    processLine(calc, "2");
    processLine(calc, "+");
    expectStack(calc, [ZERO, ZERO, ZERO, d(5)]);
  });

  test("enter copies X to Y and next number replaces X", () => {
    const calc = new RpnCalculator();
    processLine(calc, "3 enter");
    expectStack(calc, [ZERO, ZERO, d(3), d(3)]);

    processLine(calc, "2");
    expectStack(calc, [ZERO, ZERO, d(3), d(2)]);

    processLine(calc, "+");
    expectStack(calc, [ZERO, ZERO, ZERO, d(5)]);
  });

  test("enter allows square by multiplication", () => {
    const calc = new RpnCalculator();
    processLine(calc, "3 enter *");
    expectStack(calc, [ZERO, ZERO, ZERO, d(9)]);
  });

  test("stack lift repeats T register", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1 2 3 4 5");
    expectStack(calc, [d(2), d(3), d(4), d(5)]);
  });

  test("binary operation drops stack and repeats T", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1 2 3 4 +");
    expectStack(calc, [d(1), d(1), d(2), d(7)]);
  });

  test("roll down and roll up rotate all four stack registers", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1 2 3 4 rdown");
    expectStack(calc, [d(4), d(1), d(2), d(3)]);

    processLine(calc, "rup");
    expectStack(calc, [d(1), d(2), d(3), d(4)]);

    processLine(calc, "rdn");
    expectStack(calc, [d(4), d(1), d(2), d(3)]);
  });

  test("roll down and roll up enable stack lift", () => {
    const down = new RpnCalculator();
    processLine(down, "1 2 3 4 enter rdown 5");
    expectStack(down, [d(2), d(3), d(4), d(5)]);

    const up = new RpnCalculator();
    processLine(up, "1 2 3 4 enter rup 5");
    expectStack(up, [d(4), d(4), d(2), d(5)]);
  });

  test("number after binary operation lifts result", () => {
    const calc = new RpnCalculator();
    processLine(calc, "3 2 + 4 *");
    expect(calc.x.eq(20)).toBe(true);
  });

  test("lastx remembers X before binary operation", () => {
    const calc = new RpnCalculator();
    processLine(calc, "3 2 + lastx");
    expectStack(calc, [ZERO, ZERO, d(5), d(2)]);
  });

  test("lastx remembers X before unary operation", () => {
    const calc = new RpnCalculator();
    processLine(calc, "9 sqrt lastx");
    expectStack(calc, [ZERO, ZERO, d(3), d(9)]);
  });

  test("lastx can reverse division", () => {
    const calc = new RpnCalculator();
    processLine(calc, "10 4 / lastx *");
    expect(calc.x.eq(10)).toBe(true);
  });

  test("stack, entry, display, and angle commands do not update lastx", () => {
    const calc = new RpnCalculator();
    processLine(calc, "8 2 /");
    expect(calc.lastX.eq(2)).toBe(true);

    processLine(calc, "9 enter 10 swap drop clx rad deg fix 2 all pi e");
    expect(calc.lastX.eq(2)).toBe(true);
  });

  test("recalling lastx does not change lastx", () => {
    const calc = new RpnCalculator();
    processLine(calc, "8 2 / lastx");
    expect(calc.x.eq(2)).toBe(true);
    expect(calc.lastX.eq(2)).toBe(true);
  });

  test("invalid operations preserve lastx", () => {
    const calc = new RpnCalculator();
    processLine(calc, "8 2 / -1");
    expect(calc.lastX.eq(2)).toBe(true);

    expect(() => processLine(calc, "sqrt")).toThrow(
      "invalid operation (imaginary numbers not supported)",
    );
    expect(calc.lastX.eq(2)).toBe(true);
  });

  test("clear resets lastx", () => {
    const calc = new RpnCalculator();
    processLine(calc, "8 2 / clear");
    expect(calc.lastX.eq(0)).toBe(true);
  });

  test("change sign does not update lastx", () => {
    const calc = new RpnCalculator();
    processLine(calc, "8 2 /");

    processLine(calc, "9 chs");
    expect(calc.x.toString()).toBe("-9");
    expect(calc.lastX.toString()).toBe("2");

    processLine(calc, "3 neg");
    expect(calc.x.toString()).toBe("-3");
    expect(calc.lastX.toString()).toBe("2");
  });
});
