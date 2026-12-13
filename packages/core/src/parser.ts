import { RpnError } from "./errors.js";
import { DisplayMode, MAX_DISPLAY_DECIMAL_PLACES } from "./modes.js";

export const arithmeticOperators = ["+", "-", "*", "/"] as const;
export type ArithmeticOperator = (typeof arithmeticOperators)[number];

export const MAX_EXPRESSION_LENGTH = 65_536;
const MAX_TOKENS = 1024;
const MAX_TOKEN_LENGTH = 1024;

type Command =
  | { kind: "display"; mode: DisplayMode; digits: number }
  | { kind: "frac"; denominator?: number }
  | { kind: "sto" | "rcl"; name: string; operator?: ArithmeticOperator }
  | { kind: "view" | "x<>"; name: string }
  | { kind: "clear"; target: "var" | "all" }
  | { kind: "token"; token: string };

// Parse incrementally so an earlier execution error takes precedence over later syntax errors.
export function* parseCommands(line: string): Generator<Command> {
  if (line.length > MAX_EXPRESSION_LENGTH) {
    throw new RpnError(`expression exceeds ${MAX_EXPRESSION_LENGTH} characters`);
  }
  const tokens = line.split(/\s+/).filter(Boolean);
  if (tokens.length > MAX_TOKENS) throw new RpnError(`expression exceeds ${MAX_TOKENS} tokens`);
  if (tokens.some((token) => token.length > MAX_TOKEN_LENGTH)) {
    throw new RpnError(`token exceeds ${MAX_TOKEN_LENGTH} characters`);
  }
  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i++].toLowerCase();
    const next = tokens[i];
    switch (token) {
      case DisplayMode.Fix:
      case DisplayMode.Sci:
      case DisplayMode.Eng:
        if (next === undefined) throw new RpnError(`${token} requires a digit count`);
        yield { kind: "display", mode: token, digits: parseDigits(next) };
        i++;
        break;
      case "frac":
        if (next !== undefined && /^[+-]?\d+$/.test(next)) {
          yield { kind: "frac", denominator: Number(next) };
          i++;
        } else yield { kind: "frac" };
        break;
      case "sto":
      case "rcl":
      case "view":
      case "x<>": {
        if (next === undefined) throw new RpnError(`${token} requires a variable name`);
        i++;
        const operator = arithmeticOperators.find((symbol) => symbol === next);
        if (operator && (token === "sto" || token === "rcl")) {
          const name = tokens[i++];
          if (name === undefined) throw new RpnError(`${token} ${next} requires a variable name`);
          yield { kind: token, name, operator };
        } else yield { kind: token, name: next };
        break;
      }
      case "clear": {
        const target = next?.toLowerCase();
        if (target === "var" || target === "all") {
          yield { kind: "clear", target };
          i++;
        } else yield { kind: "token", token };
        break;
      }
      default:
        yield { kind: "token", token };
    }
  }
}

function parseDigits(raw: string): number {
  const token = raw.trim();
  if (!/^[+-]?\d+$/.test(token))
    throw new RpnError(`display digit count must be an integer: ${JSON.stringify(raw)}`);
  const digits = Number(token);
  if (digits < 0 || digits > MAX_DISPLAY_DECIMAL_PLACES)
    throw new RpnError(`display digit count must be from 0 to ${MAX_DISPLAY_DECIMAL_PLACES}`);
  return digits;
}
