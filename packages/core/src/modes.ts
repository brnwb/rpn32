export const DISPLAY_SIGNIFICANT_DIGITS = 12;
export const MAX_DISPLAY_DECIMAL_PLACES = DISPLAY_SIGNIFICANT_DIGITS - 1;
export const DEFAULT_FRACTION_DENOMINATOR = 4095;
export const MAX_FRACTION_DENOMINATOR = 4095;

export enum DisplayMode {
  All = "all",
  Fix = "fix",
  Sci = "sci",
  Eng = "eng",
}

export enum AngleMode {
  Deg = "deg",
  Rad = "rad",
  Grad = "grad",
}

export enum BaseMode {
  Dec = "dec",
  Hex = "hex",
  Oct = "oct",
  Bin = "bin",
}

export interface DisplaySettings {
  mode: DisplayMode;
  digits: number;
  fraction: {
    enabled: boolean;
    maxDenominator: number;
  };
}
