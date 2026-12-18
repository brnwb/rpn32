# rpn32

A terminal RPN calculator inspired by my favorite calculator, the HP 32SII. Written in TypeScript for Node.js.

The calculator core uses a vendored copy of `decimal.js` instead of JavaScript binary floating point, which makes decimal calculator-style arithmetic behave more like an HP calculator without adding runtime npm dependencies. It also uses a fixed four-level HP-style stack, `T Z Y X`, with stack lift, `ENTER`, and `lastx` behavior. `lastx` is updated by HP numeric functions and preserved by stack/display/angle commands, sign changes, and invalid operations.

This is _inspired_ by the 32SII, but not a perfect emulation.

## Install

```bash
npm install -g @brnwb/rpn32-cli
```

Then run:

```bash
rpn32 '3 2 +'
# 5
```

## Development setup

```bash
pnpm install
```

## Run in development

```bash
pnpm run dev
```

## Build and run

```bash
pnpm run build
pnpm --filter @brnwb/rpn32-cli exec rpn32
```

## Usage

Show help or version:

```bash
rpn32 --help
rpn32 --version
```

Evaluate directly from the command line:

```bash
rpn32 '3 2 +'
# 5
```

Pass the expression as one quoted argument. Or pipe an expression into `rpn32`:

```bash
echo '3 2 +' | rpn32
# 5
```

Interactive mode starts when no arguments or piped input are provided. The REPL supports up/down arrow history for the current session without writing history files.

Use one expression per line:

```text
rpn> 3 2 +
5
```

Or enter tokens one prompt at a time:

```text
rpn> 3
3
rpn> 2
2
rpn> +
5
```

`ENTER` behaves like an HP stack key: it copies `X` into `Y` and makes the next number replace `X` instead of lifting the stack again:

```text
rpn> 3 enter
3
rpn> 2
2
rpn> +
5
```

Show the full four-level stack with `stack`:

```text
rpn> 5 2 +
7
rpn> stack
T: 0  Z: 0  Y: 0  X: 7
rpn> 8
T: 0  Z: 0  Y: 7  X: 8
rpn> stack off
8
```

Non-degree angle modes are shown in the prompt:

```text
rpn> rad
0
rpn(rad)> pi sin
0
rpn(rad)> grad
0
rpn(grad)> deg
0
rpn>
```

Integer base modes convert display and input mode:

```text
rpn> 125.99 hex
7D
rpn(hex)> oct
175
rpn(oct)> bin
1111101
rpn(bin)> dec
125.99
```

Invalid operations preserve the stack and show a specific error when possible:

```text
rpn> -1
-1
rpn> sqrt
error: invalid operation (imaginary numbers not supported)
-1
rpn> 1 0 /
error: invalid operation (divide by zero)
0
```

## Current commands

- Numbers push onto the stack
- Fraction input: `n..d` for `n/d`, `i.n.d` for `i n/d`
- Arithmetic: `+ - * / ^`
- Percentage: `%`, `%chg` (both preserve the base value in `Y`)
- Math: `sqrt sq xroot ! fact ncr npr mod abs int fpart floor ceil rnd round`
- Trig/log/exponential: `sin cos tan asin acos atan sinh cosh tanh asinh acosh atanh ln log exp 10^x`
- Other numeric functions: `chs 1/x`
- Coordinate conversion: `y x r>p` and `theta r p>r`
- Time and angle conversion: `>hms`, `>hr`, `>rad`, `>deg`
- Unit conversion: `>kg`, `>lb`, `>c`, `>f`, `>cm`, `>in`, `>l`, `>gal`
- Angle modes: `deg`, `rad`, `grad`
- Integer base modes: `dec`, `hex`, `oct`, `bin`
- Variables: `sto A`, `rcl A`, `view A`, `vars` for variables `A` through `Z` and `i`
- Variable arithmetic: `sto + A`, `sto - A`, `sto * A`, `sto / A`, and the corresponding `rcl` forms
- Variable exchange: `x<> A`
- Stack: `enter`, `lastx`, `swap`, `rdown`, `rup`, `drop`, `clx`, `clear`
- Clearing: `clear var`, `clear all`
- Display modes: `fix n`, `sci n`, `eng n`, `frac`, `frac n`, `all`, `show`
- Full stack display: `stack`, `stack off`
- Constants: `pi`, `e`
- REPL: `help`, `quit`

Base modes follow the HP 32SII's 36-bit, two's-complement integer model. Changing base changes display and input mode without truncating the stored decimal value, but arithmetic in `hex`, `oct`, and `bin` uses integer parts and returns integer results. As on the HP 32SII, `sqrt`, `exp`, `10^x`, `alog`, `ln`, `^`, `pow`, `xroot`, and `1/x` are unavailable outside decimal mode.

Fraction input and display follow the HP 32SII model: `1..2` enters `1/2`, `1.1.2` enters `1 1/2`, the integer and numerator accept 12 entered digits total, and the denominator accepts 4 entered digits. Fraction input preserves the current display mode and denominator, `frac` toggles fraction display, `frac n` sets the maximum denominator up to 4095 and turns fraction display on, and decimal display modes turn fraction display off. Inexact displayed fractions are prefixed with `↑` when the exact fractional magnitude is above the approximation or `↓` when it is below. The `fpart` command returns the fractional part of `X`.
In fraction display, `rnd` changes `X` to the decimal value of the displayed fraction.

A few convenience aliases are currently accepted: `dup`, `xy`, `rdn`, `pow`, `alog`, `fact`, `pct`, `pctchg`, and `neg`.

Factorial accepts finite inputs no greater than 253, excluding negative integers. Noninteger inputs use the gamma extension \(x! = \Gamma(x + 1)\). Nonzero magnitudes below \(10^{-499}\) underflow to zero; results above the HP 32SII maximum of \(9.99999999999 \times 10^{499}\) report overflow and preserve the stack.

## Known HP 32SII differences

- Base-mode arithmetic saturates at the signed 36-bit limits, but it does not emit the HP 32SII's momentary `OVERFLOW` warning.

## Project structure

This is a pnpm workspace monorepo with the reusable calculator engine separated from the CLI shell.

```text
packages/
  core/                 @brnwb/rpn32-core
    src/
      machine.ts        stack, registers, modes, and rollback snapshots
      numeric.ts        Decimal configuration, constants, and number parsing
      modes.ts          angle, base, and display settings
      events.ts         structured calculator output types
      errors.ts         operation result validation and error handling
      engine.ts         narrow public API and detached, read-only state snapshots
      parser.ts         command grammar and argument validation
      commands.ts       mode-aware number entry and command dispatch
      operations.ts     math command registry, aliases, mode restrictions, and functions
      factorial.ts      integer factorial and Gamma approximation
      probability.ts    combinations and permutations
      base.ts           36-bit integer parsing, arithmetic, and conversion
      fraction.ts       fraction parsing, approximation, and decomposition
      display.ts        numeric formatting, display rounding, and stack rendering
      index.ts          public core exports
    test/
      *.test.ts         behavior tests grouped by feature
      support/          shared test helpers

  cli/                  @brnwb/rpn32-cli
    src/
      session.ts        Node-free calculator session and terminal presentation
      cli.ts            Node process, stdin, and readline adapter
```

The CLI depends on `@brnwb/rpn32-core`; calculator behavior belongs in the core package, while terminal behavior belongs in the CLI package.

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for release notes.

## Development commands

Use Node.js 26.15.1 or later in the 26.x line for development. CI checks Node.js 22.13.0, 24, and 26. Both packages support Node.js 22.13.0 and newer, excluding 26.0.0 through 26.15.0 due to [CVE-2026-143945](https://nodejs.org/en/blog/vulnerability/december-2026-json-parse-vulnerability).

```bash
pnpm run clean         # remove generated package files
pnpm run build         # build packages in dependency order
pnpm run test          # build packages and run all tests
pnpm run format        # format with oxfmt
pnpm run format:check  # check formatting with oxfmt
pnpm run lint          # lint with oxlint
pnpm run check         # format check, lint, build, and test
```

## Resource limits

The CLI and core accept up to 65,536 UTF-16 code units per expression, 1,024 tokens, 1,024 code units per token, and 1,024 output events. Exceeding a limit raises `RpnError` and rolls back the expression. Piped input is checked while reading. Interactive input is checked when submitted. Public display settings accept 0–11 decimal places and fraction denominators of 1–4095. The `frac 0` command still restores the default denominator.

Fraction display falls back to scientific notation above exponent 499. Fraction rounding leaves larger integers unchanged and rejects larger nonintegers. Applications accepting untrusted input should also limit request rates and isolate synchronous work in a worker with a timeout.

## Security and releases

Run `pnpm run audit:security` to check the lockfile and vendored decimal.js against npm advisories. CI runs this on Node 26 and weekly. Keep the required job names in `scripts/release-gate.mjs` aligned with the CI matrix and GitHub rules.

From a clean, up-to-date `main`, with npm and GitHub CLI authenticated, rehearse with `node scripts/release.mjs patch --dry-run`. To publish, the owner runs `node scripts/release.mjs patch --yes`. This pushes the version commit to main, waits up to 15 minutes for all three GitHub CI jobs on that commit, rechecks main, publishes the packages, then tags the verified commit. Other contributors must use pull requests.

If interrupted, inspect the remote commit, CI, tags and both npm versions before retrying. If the prepared commit is on main with no tag and neither package published, resume with the exact version, for example `node scripts/release.mjs 0.5.3 --yes`. If only one package published, verify its contents and publish only the missing package from the same checked commit. If both published, verify both downloads and push only the missing version tag for that commit. Never move an existing release tag.
