import { Decimal, INTERNAL_PRECISION, PI, type BinaryOp, type PairOp } from "./numeric.js";
import { baseBinaryOp, baseDivide, baseModulo } from "./base.js";
import { AngleMode, BaseMode } from "./modes.js";
import { RpnError } from "./errors.js";
import { factorial } from "./factorial.js";
import { combinations, permutations } from "./probability.js";
import { roundToDisplay } from "./display.js";
import { arithmeticOperators, type ArithmeticOperator } from "./parser.js";
import type { CalculatorMachine } from "./machine.js";

const ONE_HUNDRED = new Decimal(100);
const POUNDS_PER_KILOGRAM = new Decimal("2.20462262184878");
const CENTIMETERS_PER_INCH = new Decimal("2.54");
const LITERS_PER_GALLON = new Decimal("3.785411784");

const percent: BinaryOp = (y, x) => y.times(x).div(ONE_HUNDRED);

const percentChange: BinaryOp = (y, x) => {
  if (y.isZero()) throw new RpnError("invalid operation (percent change requires a nonzero base)");
  return x.minus(y).times(ONE_HUNDRED).div(y);
};

function rectangularToPolar(calc: CalculatorMachine): PairOp {
  return (y, x) => {
    const radius = x.times(x).plus(y.times(y)).sqrt();
    const angle = calc.fromRadians(Decimal.atan2(y, x));
    return [angle, radius];
  };
}

function polarToRectangular(calc: CalculatorMachine): PairOp {
  return (angle, radius) => {
    const radians = calc.toRadians(angle);
    const sine = exactTrig(calc, angle, "sin") ?? Decimal.sin(radians);
    const cosine = exactTrig(calc, angle, "cos") ?? Decimal.cos(radians);
    return [radius.times(sine), radius.times(cosine)];
  };
}

type Handler = (calc: CalculatorMachine) => void;
type Availability = "all" | "decimal";

const arithmetic: Record<ArithmeticOperator, { decimal: BinaryOp; integer: BinaryOp }> = {
  "+": { decimal: (a, b) => a.plus(b), integer: baseBinaryOp((a, b) => a + b) },
  "-": { decimal: (a, b) => a.minus(b), integer: baseBinaryOp((a, b) => a - b) },
  "*": { decimal: (a, b) => a.times(b), integer: baseBinaryOp((a, b) => a * b) },
  "/": { decimal: divide, integer: baseDivide },
};

export function selectArithmetic(mode: BaseMode, operator: ArithmeticOperator): BinaryOp {
  return mode === BaseMode.Dec ? arithmetic[operator].decimal : arithmetic[operator].integer;
}

const handlers = new Map<string, { handler: Handler; availability: Availability }>();

function register(names: string[], handler: Handler, availability: Availability = "all"): void {
  for (const name of names) {
    if (handlers.has(name)) throw new Error(`duplicate operation: ${name}`);
    handlers.set(name, { handler, availability });
  }
}

function unary(
  names: string[],
  op: (x: Decimal, calc: CalculatorMachine) => Decimal,
  availability: Availability = "all",
): void {
  register(names, (calc) => calc.applyUnary((x) => op(x, calc)), availability);
}

for (const name of arithmeticOperators) {
  register([name], (calc) => calc.applyBinary(selectArithmetic(calc.baseMode, name)));
}
register(["mod"], (calc) => calc.applyBinary(calc.baseMode === BaseMode.Dec ? modulo : baseModulo));
register(["^", "pow"], (calc) => calc.applyBinary(power), "decimal");
register(["xroot"], (calc) => calc.applyBinary(xthRoot), "decimal");
register(["ncr"], (calc) =>
  calc.applyBinary(
    calc.baseMode === BaseMode.Dec ? combinations : (n, r) => combinations(n.trunc(), r.trunc()),
  ),
);
register(["npr"], (calc) =>
  calc.applyBinary(
    calc.baseMode === BaseMode.Dec ? permutations : (n, r) => permutations(n.trunc(), r.trunc()),
  ),
);
register(["%", "pct"], (calc) => calc.applyBinaryPreservingY(percent));
register(["%chg", "pctchg"], (calc) => calc.applyBinaryPreservingY(percentChange));
register(["r>p"], (calc) => calc.applyPair(rectangularToPolar(calc)));
register(["p>r"], (calc) => calc.applyPair(polarToRectangular(calc)));

unary(["rnd", "round"], (x, calc) => roundToDisplay(x, calc.display));
unary(["sqrt"], sqrt, "decimal");
unary(["sq"], (x) => x.times(x));
unary(["!", "fact"], factorial);
unary(["sin"], (x, calc) => exactTrig(calc, x, "sin") ?? Decimal.sin(calc.toRadians(x)));
unary(["cos"], (x, calc) => exactTrig(calc, x, "cos") ?? Decimal.cos(calc.toRadians(x)));
unary(["tan"], (x, calc) => exactTrig(calc, x, "tan") ?? Decimal.tan(calc.toRadians(x)));
unary(["asin"], (x, calc) => calc.fromRadians(inverseTrig(x, (value) => Decimal.asin(value))));
unary(["acos"], (x, calc) => calc.fromRadians(inverseTrig(x, (value) => Decimal.acos(value))));
unary(["atan"], (x, calc) => calc.fromRadians(Decimal.atan(x)));
unary(["sinh"], (x) => Decimal.sinh(x));
unary(["cosh"], (x) => Decimal.cosh(x));
unary(["tanh"], (x) => Decimal.tanh(x));
unary(["asinh"], (x) => Decimal.asinh(x));
unary(["acosh"], (x) => {
  if (x.lt(1)) throw new RpnError("invalid operation (hyperbolic domain error)");
  return Decimal.acosh(x);
});
unary(["atanh"], (x) => {
  if (x.lte(-1) || x.gte(1)) throw new RpnError("invalid operation (hyperbolic domain error)");
  return Decimal.atanh(x);
});
unary(
  ["ln"],
  (x) => {
    if (x.lte(0)) throw new RpnError("invalid operation (logarithm domain error)");
    return Decimal.ln(x);
  },
  "decimal",
);
unary(["log"], (x) => {
  if (x.lte(0)) throw new RpnError("invalid operation (logarithm domain error)");
  return Decimal.log10(x);
});
unary(["exp"], (x) => Decimal.exp(x), "decimal");
unary(["10^x", "alog"], (x) => Decimal.pow(10, x), "decimal");
unary(["abs"], (x) => x.abs());
unary(["int"], (x) => x.trunc());
unary(["fpart"], (x) => x.minus(x.trunc()));
unary(["floor"], (x) => x.floor());
unary(["ceil"], (x) => x.ceil());
unary(
  ["1/x"],
  (x) => {
    if (x.isZero()) throw new RpnError("invalid operation (divide by zero)");
    return new Decimal(1).div(x);
  },
  "decimal",
);
unary([">hms"], decimalToHms);
unary([">hr"], hmsToDecimal);
unary([">rad"], (x) => x.times(PI).div(180));
unary([">deg"], (x) => x.times(180).div(PI));
unary([">kg"], (x) => x.div(POUNDS_PER_KILOGRAM));
unary([">lb"], (x) => x.times(POUNDS_PER_KILOGRAM));
unary([">c"], (x) => x.minus(32).times(5).div(9));
unary([">f"], (x) => x.times(9).div(5).plus(32));
unary([">cm"], (x) => x.times(CENTIMETERS_PER_INCH));
unary([">in"], (x) => x.div(CENTIMETERS_PER_INCH));
unary([">l"], (x) => x.times(LITERS_PER_GALLON));
unary([">gal"], (x) => x.div(LITERS_PER_GALLON));

export function applyOperation(calc: CalculatorMachine, token: string): boolean {
  const operation = handlers.get(token);
  if (!operation) return false;
  if (operation.availability === "decimal" && calc.baseMode !== BaseMode.Dec) {
    throw new RpnError(`${token} is unavailable in ${calc.baseMode} mode`);
  }
  operation.handler(calc);
  return true;
}

function power(a: Decimal, b: Decimal): Decimal {
  if (a.isZero() && b.lte(0)) {
    throw new RpnError("invalid operation (zero base requires a positive exponent)");
  }
  if (b.isInteger()) {
    if (b.abs().gt(Number.MAX_SAFE_INTEGER))
      throw new RpnError("invalid operation (exponent out of range)");
    return a.pow(b.toNumber());
  }
  return Decimal.pow(a, b);
}

function xthRoot(radicand: Decimal, index: Decimal): Decimal {
  if (index.isZero()) throw new RpnError("invalid operation (root index must be nonzero)");
  if (radicand.isZero() && index.isNegative()) {
    throw new RpnError("invalid operation (zero cannot have a negative root index)");
  }
  if (radicand.isNegative()) {
    if (!index.isInteger() || index.abs().mod(2).isZero()) {
      throw new RpnError("invalid operation (negative radicand requires an odd integer root)");
    }
    return Decimal.pow(radicand.neg(), new Decimal(1).div(index)).neg();
  }
  return Decimal.pow(radicand, new Decimal(1).div(index));
}

function decimalToHms(value: Decimal): Decimal {
  const negative = value.isNegative();
  const absolute = value.abs().toSignificantDigits(INTERNAL_PRECISION);
  const hours = absolute.trunc();
  const totalSeconds = absolute.minus(hours).times(3600);
  const minutes = totalSeconds.div(60).trunc();
  const seconds = totalSeconds.minus(minutes.times(60));
  const converted = hours.plus(minutes.div(100)).plus(seconds.div(10000));
  return negative ? converted.neg() : converted;
}

function hmsToDecimal(value: Decimal): Decimal {
  const negative = value.isNegative();
  const absolute = value.abs();
  const hours = absolute.trunc();
  const encodedMinutes = absolute.minus(hours).times(100);
  const minutes = encodedMinutes.trunc();
  const seconds = encodedMinutes.minus(minutes).times(100);
  const converted = hours.plus(minutes.div(60)).plus(seconds.div(3600));
  return negative ? converted.neg() : converted;
}

function divide(a: Decimal, b: Decimal): Decimal {
  if (b.isZero()) throw new RpnError("invalid operation (divide by zero)");
  return a.div(b);
}
function modulo(a: Decimal, b: Decimal): Decimal {
  if (b.isZero()) throw new RpnError("invalid operation (divide by zero)");
  return a.mod(b);
}
function sqrt(x: Decimal): Decimal {
  if (x.isNegative()) throw new RpnError("invalid operation (imaginary numbers not supported)");
  return x.sqrt();
}
function inverseTrig(x: Decimal, op: (x: Decimal) => Decimal): Decimal {
  if (x.lt(-1) || x.gt(1))
    throw new RpnError("invalid operation (inverse trigonometry domain error)");
  return op(x);
}
function exactTrig(
  calc: CalculatorMachine,
  x: Decimal,
  op: "sin" | "cos" | "tan",
): Decimal | undefined {
  const unit =
    calc.angleMode === AngleMode.Deg
      ? new Decimal(90)
      : calc.angleMode === AngleMode.Grad
        ? new Decimal(100)
        : undefined;
  if (!unit) return undefined;
  const turns = x.div(unit);
  if (!turns.isInteger()) return undefined;
  const quadrant = ((turns.mod(4).toNumber() % 4) + 4) % 4;
  if (op === "sin")
    return quadrant === 0 || quadrant === 2 ? new Decimal(0) : new Decimal(quadrant === 1 ? 1 : -1);
  if (op === "cos")
    return quadrant === 1 || quadrant === 3 ? new Decimal(0) : new Decimal(quadrant === 0 ? 1 : -1);
  if (quadrant === 1 || quadrant === 3) throw new RpnError("invalid operation (tangent undefined)");
  return new Decimal(0);
}
