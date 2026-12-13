import { describe, expect, test } from "vitest";
import { RpnCalculator, processLine } from "./support/calculator.js";

describe("RpnCalculator", () => {
  test("coordinate conversions replace the Y-X pair and honor angle mode", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1 2 3 4 r>p");
    expect(calc.t.toString()).toBe("1");
    expect(calc.z.toString()).toBe("2");
    expect(calc.y.toNumber()).toBeCloseTo(36.869897645844, 11);
    expect(calc.x.toString()).toBe("5");
    expect(calc.lastX.toString()).toBe("4");

    processLine(calc, "p>r");
    expect(calc.y.toNumber()).toBeCloseTo(3, 12);
    expect(calc.x.toNumber()).toBeCloseTo(4, 12);
  });

  test("coordinate conversions honor radians and gradians", () => {
    const radians = new RpnCalculator();
    processLine(radians, "rad 4 3 r>p");
    expect(radians.y.toNumber()).toBeCloseTo(0.927295218001612, 12);
    expect(radians.x.toString()).toBe("5");

    const gradians = new RpnCalculator();
    processLine(gradians, "grad 4 3 r>p");
    expect(gradians.y.toNumber()).toBeCloseTo(59.033447060173, 11);
    expect(gradians.x.toString()).toBe("5");

    const polarRadians = new RpnCalculator();
    processLine(polarRadians, "rad pi 6 / 10 p>r");
    expect(polarRadians.y.toNumber()).toBeCloseTo(5, 12);
    expect(polarRadians.x.toNumber()).toBeCloseTo(8.66025403784439, 12);

    const polarGradians = new RpnCalculator();
    processLine(polarGradians, "grad 33.3333333333333 10 p>r");
    expect(polarGradians.y.toNumber()).toBeCloseTo(5, 12);
    expect(polarGradians.x.toNumber()).toBeCloseTo(8.66025403784439, 12);
  });

  test("polar conversion returns exact degree and gradian quadrant results", () => {
    const degrees = new RpnCalculator();
    processLine(degrees, "90 1 p>r");
    expect(degrees.y.toString()).toBe("1");
    expect(degrees.x.toString()).toBe("0");

    const gradians = new RpnCalculator();
    processLine(gradians, "grad 100 1 p>r");
    expect(gradians.y.toString()).toBe("1");
    expect(gradians.x.toString()).toBe("0");
  });

  test("time, angle, and unit conversions follow HP command direction", () => {
    const time = new RpnCalculator();
    processLine(time, "1 7 / >hms >hr");
    expect(time.x.toNumber()).toBeCloseTo(1 / 7, 12);

    const angle = new RpnCalculator();
    processLine(angle, "180 >rad >deg");
    expect(angle.x.toNumber()).toBeCloseTo(180, 12);

    const conversions: [string, number, number][] = [
      ["1 >kg", 0.45359237, 12],
      ["1 >lb", 2.20462262184878, 12],
      ["32 >c", 0, 12],
      ["100 >f", 212, 12],
      ["1 >cm", 2.54, 12],
      ["2.54 >in", 1, 12],
      ["1 >l", 3.785411784, 12],
      ["3.785411784 >gal", 1, 12],
    ];
    for (const [expression, expected, precision] of conversions) {
      const calc = new RpnCalculator();
      processLine(calc, expression);
      expect(calc.x.toNumber()).toBeCloseTo(expected, precision);
    }
  });

  test("HMS conversion normalizes values at internal calculator precision", () => {
    const calc = new RpnCalculator();
    processLine(calc, "0.9999999999999999 >hms");
    expect(calc.x.toString()).toBe("1");
  });

  test("hours conversion decodes and carries packed minute and second fields", () => {
    const conversions: [string, number][] = [
      ["1.3045 >hr", 1.5125],
      ["1.59 >hr", 1.98333333333333],
      ["1.6 >hr", 2],
      ["1.006 >hr", 1.01666666666667],
      ["1.99 >hr", 2.65],
      ["-1.99 >hr", -2.65],
      ["0.9999 >hr", 1.6775],
    ];
    for (const [expression, expected] of conversions) {
      const calc = new RpnCalculator();
      processLine(calc, expression);
      expect(calc.x.toNumber()).toBeCloseTo(expected, 12);
    }
  });
});
