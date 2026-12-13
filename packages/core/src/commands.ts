import { AngleMode, BaseMode, DisplayMode } from "./modes.js";
import { E, PI, parseDecimal } from "./numeric.js";
import { RpnError } from "./errors.js";
import type { CalculatorMachine } from "./machine.js";
import { parseBaseInteger } from "./base.js";
import { parseFraction } from "./fraction.js";
import { applyOperation, selectArithmetic } from "./operations.js";
import { parseCommands } from "./parser.js";

export function processLine(calc: CalculatorMachine, line: string): void {
  for (const command of parseCommands(line)) {
    switch (command.kind) {
      case "display":
        calc.setDisplayMode(command.mode, command.digits);
        break;
      case "frac":
        if (command.denominator === undefined) calc.toggleFractionDisplay();
        else calc.setFractionDisplay(command.denominator);
        break;
      case "sto":
        if (command.operator)
          calc.storeVariableArithmetic(
            command.name,
            selectArithmetic(calc.baseMode, command.operator),
          );
        else calc.storeVariable(command.name);
        break;
      case "rcl":
        if (command.operator)
          calc.recallVariableArithmetic(
            command.name,
            selectArithmetic(calc.baseMode, command.operator),
          );
        else calc.recallVariable(command.name);
        break;
      case "view":
        calc.viewVariable(command.name);
        break;
      case "x<>":
        calc.exchangeVariable(command.name);
        break;
      case "clear":
        if (command.target === "var") calc.clearVariables();
        else calc.clearAll();
        break;
      case "token":
        processToken(calc, command.token);
        break;
    }
    if (calc.outputs.length > 1024) throw new RpnError("expression exceeds 1024 outputs");
  }
}

function processToken(calc: CalculatorMachine, token: string): void {
  if (setBaseMode(calc, token)) return;
  const fraction = calc.baseMode === BaseMode.Dec ? parseFraction(token) : undefined;
  const value =
    calc.baseMode === BaseMode.Dec
      ? (fraction ?? parseDecimal(token))
      : parseBaseInteger(token, calc.baseMode);
  if (value !== undefined) {
    calc.pushNumber(value);
    return;
  }
  if (applyOperation(calc, token)) return;
  switch (token) {
    case "chs":
    case "neg":
      calc.changeSign();
      return;
    case "enter":
    case "dup":
      calc.enter();
      return;
    case "drop":
      calc.drop();
      return;
    case "clx":
      calc.clearX();
      return;
    case "swap":
    case "xy":
      calc.swap();
      return;
    case "rdown":
    case "rdn":
      calc.rollDown();
      return;
    case "rup":
      calc.rollUp();
      return;
    case "clear":
      calc.clear();
      return;
    case "lastx":
      calc.recallLastX();
      return;
    case "all":
      calc.setDisplayMode(DisplayMode.All, calc.display.digits);
      return;
    case "vars":
      calc.listVariables();
      return;
    case "show":
      calc.show();
      return;
    case "deg":
      calc.setAngleMode(AngleMode.Deg);
      return;
    case "rad":
      calc.setAngleMode(AngleMode.Rad);
      return;
    case "grad":
      calc.setAngleMode(AngleMode.Grad);
      return;
    case "pi":
      calc.pushNumber(PI);
      return;
    case "e":
      calc.pushNumber(E);
      return;
    default:
      throw new RpnError(`unknown token: ${JSON.stringify(token)}`);
  }
}

function setBaseMode(calc: CalculatorMachine, token: string): boolean {
  switch (token) {
    case "dec":
      calc.setBaseMode(BaseMode.Dec);
      return true;
    case "hex":
      calc.setBaseMode(BaseMode.Hex);
      return true;
    case "oct":
      calc.setBaseMode(BaseMode.Oct);
      return true;
    case "bin":
      calc.setBaseMode(BaseMode.Bin);
      return true;
    default:
      return false;
  }
}
