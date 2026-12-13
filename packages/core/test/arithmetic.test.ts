import { describe, expect, test } from "vitest";
import { d, ZERO, RpnCalculator, processLine, expectStack } from "./support/calculator.js";

describe("RpnCalculator", () => {
  test("decimal arithmetic avoids binary floating point surprises", () => {
    const calc = new RpnCalculator();
    processLine(calc, "0.1 0.2 +");
    expect(calc.x.toString()).toBe("0.3");
  });

  test("decimal arithmetic keeps common decimal sums exact", () => {
    const calc = new RpnCalculator();
    processLine(calc, "0.1 0.2 + 0.3 -");
    expect(calc.x.toString()).toBe("0");
  });

  test("numeric input accepts decimal and scientific notation", () => {
    const calc = new RpnCalculator();
    processLine(calc, "+1 -2 .5 5. 1e3 1e-3");
    expectStack(calc, [d("0.5"), d(5), d(1000), d("0.001")]);
  });

  test("numeric input rejects non-decimal literal forms and rolls back the line", () => {
    const calc = new RpnCalculator();
    processLine(calc, "20");

    expect(() => processLine(calc, "30 0x10 +")).toThrow('unknown token: "0x10"');
    expect(() => processLine(calc, "30 0b10 +")).toThrow('unknown token: "0b10"');
    expect(() => processLine(calc, "30 1_000 +")).toThrow('unknown token: "1_000"');
    expectStack(calc, [ZERO, ZERO, ZERO, d(20)]);
  });

  test("division and multiplication round consistently at internal precision", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1 3 / 3 *");
    expect(calc.x.toString()).toBe("0.999999999999999");
  });

  test("integer powers stay exact within internal precision", () => {
    const calc = new RpnCalculator();
    processLine(calc, "2 10 ^");
    expect(calc.x.toString()).toBe("1024");
  });

  test("unsafe integer powers are rejected and preserve stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "2 9007199254740993");
    expect(() => processLine(calc, "^")).toThrow("invalid operation (exponent out of range)");
    expectStack(calc, [ZERO, ZERO, d(2), d("9007199254740993")]);
  });

  test("negative base fractional power is rejected and preserves stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "-8 0.333333333333333");
    expect(() => processLine(calc, "^")).toThrow("invalid operation");
    expectStack(calc, [ZERO, ZERO, d(-8), d("0.333333333333333")]);
  });

  test("zero cannot be raised to zero or a negative power", () => {
    const calc = new RpnCalculator();

    processLine(calc, "0 0");
    expect(() => processLine(calc, "^")).toThrow(
      "invalid operation (zero base requires a positive exponent)",
    );
    expectStack(calc, [ZERO, ZERO, ZERO, ZERO]);

    processLine(calc, "clx -1");
    expect(() => processLine(calc, "pow")).toThrow(
      "invalid operation (zero base requires a positive exponent)",
    );
    expectStack(calc, [ZERO, ZERO, ZERO, d(-1)]);
  });

  test("square", () => {
    const calc = new RpnCalculator();
    processLine(calc, "3 sq");
    expect(calc.x.eq(9)).toBe(true);
  });

  test("common exponential and X root", () => {
    const calc = new RpnCalculator();
    processLine(calc, "3 10^x 27 3 xroot -27 3 xroot");
    expectStack(calc, [d(1000), d(1000), d(3), d(-3)]);
  });

  test("X root rejects invalid real roots without changing the stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "-16 2");
    const before = calc.state;
    expect(() => processLine(calc, "xroot")).toThrow(
      "negative radicand requires an odd integer root",
    );
    expect(calc.state).toEqual(before);
  });

  test("percentage functions preserve Y and save X in lastx", () => {
    const percent = new RpnCalculator();
    processLine(percent, "1 2 15.76 6 %");
    expectStack(percent, [d(1), d(2), d("15.76"), d("0.9456")]);
    expect(percent.lastX.toString()).toBe("6");
    processLine(percent, "+");
    expect(percent.x.toString()).toBe("16.7056");

    const change = new RpnCalculator();
    processLine(change, "16.12 15.76 %chg");
    expect(change.y.toString()).toBe("16.12");
    expect(change.x.toNumber()).toBeCloseTo(-2.23325062035, 11);
    expect(change.lastX.toString()).toBe("15.76");
  });

  test("percentage change rejects a zero base without changing the stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "0 5");
    const before = calc.state;
    expect(() => processLine(calc, "%chg")).toThrow("percent change requires a nonzero base");
    expect(calc.state).toEqual(before);
  });

  test("modulo", () => {
    const calc = new RpnCalculator();
    processLine(calc, "17 5 mod");
    expect(calc.x.eq(2)).toBe(true);
  });

  test("absolute value", () => {
    const calc = new RpnCalculator();
    processLine(calc, "-5 abs");
    expect(calc.x.eq(5)).toBe(true);
  });

  test("integer and fractional parts", () => {
    const calc = new RpnCalculator();
    processLine(calc, "12.345 int 12.345 fpart");
    expectStack(calc, [ZERO, ZERO, d(12), d("0.345")]);
  });

  test("integer and fractional parts preserve sign", () => {
    const calc = new RpnCalculator();
    processLine(calc, "-12.345 int -12.345 fpart");
    expectStack(calc, [ZERO, ZERO, d(-12), d("-0.345")]);
  });

  test("floor and ceiling", () => {
    const calc = new RpnCalculator();
    processLine(calc, "12.6 floor 12.1 ceil");
    expectStack(calc, [ZERO, ZERO, d(12), d(13)]);
  });

  test("invalid unary operation preserves stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "-1");
    expect(() => processLine(calc, "sqrt")).toThrow(
      "invalid operation (imaginary numbers not supported)",
    );
    expectStack(calc, [ZERO, ZERO, ZERO, d(-1)]);
  });

  test("division by zero preserves stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1 0");
    expect(() => processLine(calc, "/")).toThrow("invalid operation (divide by zero)");
    expectStack(calc, [ZERO, ZERO, d(1), d(0)]);
  });

  test("modulo by zero preserves stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1 0");
    expect(() => processLine(calc, "mod")).toThrow("invalid operation (divide by zero)");
    expectStack(calc, [ZERO, ZERO, d(1), d(0)]);
  });

  test("reciprocal of zero reports divide by zero and preserves stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "0");
    expect(() => processLine(calc, "1/x")).toThrow("invalid operation (divide by zero)");
    expectStack(calc, [ZERO, ZERO, ZERO, ZERO]);
  });

  test("logarithm domain error preserves stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "0");
    expect(() => processLine(calc, "ln")).toThrow("invalid operation (logarithm domain error)");
    expectStack(calc, [ZERO, ZERO, ZERO, ZERO]);
  });

  test("overflow reports overflow and preserves stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1e9000000000000000 10");
    expect(() => processLine(calc, "*")).toThrow("invalid operation (overflow)");
    expectStack(calc, [ZERO, ZERO, d("1e9000000000000000"), d(10)]);
  });
});
