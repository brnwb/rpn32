# AGENTS.md

## Project

`rpn32` is a pnpm workspace monorepo for an HP 32SII-inspired RPN calculator written in TypeScript.

## Packages

- `packages/core`: reusable calculator engine. No Node terminal/readline APIs here.
- `packages/cli`: Node readline CLI published as `@brnwb/rpn32-cli`. Depends on `@brnwb/rpn32-core`.

## Commands

Run from the repository root:

- `pnpm run dev`: build core and run the CLI
- `pnpm run build`: build all packages
- `pnpm run format`: format with oxfmt
- `pnpm run format:check`: check formatting with oxfmt
- `pnpm run lint`: lint with oxlint
- `pnpm run test`: build all packages and run tests
- `pnpm run check`: format check, lint, build, and test

## Guidelines

- Ensure `pnpm run check` passes before pushing directly to `main`; configured workspaces enforce this with a pre-push hook.
- Keep calculator behavior in `packages/core`.
- Keep terminal/readline behavior in `packages/cli`.
- Add or update tests for calculator behavior changes.
- For numerical operations implemented locally because decimal.js lacks them, use an independent oracle appropriate to the algorithm: independently generated high-precision references for approximations, and independently known exact values for exact algorithms. Cover every implementation branch, representative signs and magnitudes, both sides of domain boundaries and poles or singularities, and relevant overflow or underflow thresholds. Identity and recurrence tests are supplemental and must not replace independent oracle values.
- Preserve four-level HP-style stack behavior: `T Z Y X`.
- Preserve HP-style stack lift and `ENTER` behavior.
- Preserve HP-style base mode behavior: `dec`, `hex`, `oct`, and `bin`; 36-bit two's-complement integer display in non-decimal modes; decimal values keep fractional parts across base changes; non-decimal arithmetic uses integer parts and returns integer results.
- Preserve HP-style fraction behavior: fraction input uses tokens like `1..2` and `1.1.2`, `frac` toggles fraction display, `frac n` sets the maximum denominator up to 4095 and turns fraction display on, and decimal display modes turn fraction display off.
- Invalid math operations should preserve the stack and throw `RpnError` with a useful message.
- Do not add compatibility facades for unpublished APIs unless there is a clear reason.
