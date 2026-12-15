# rpn32

- Keep calculator logic in `packages/core` and terminal/readline APIs in `packages/cli`.
- Preserve the HP-style stack, lift, `ENTER`, base modes, and fractions documented in [README.md](README.md). Update tests for behavior changes.
- Invalid math must leave the stack unchanged and throw a helpful `RpnError`.
- Avoid compatibility wrappers for unpublished APIs unless there's a clear reason.
- Run `pnpm run check` from the repo root and ensure it passes before pushing directly to `main`.

## Testing math operations missing from decimal.js

Use independently generated high-precision references for approximations and independently known values for exact algorithms. Identity and recurrence tests are supplemental.

Cover every branch, representative signs and magnitudes, both sides of domain boundaries and singularities (including poles), and relevant overflow and underflow thresholds.
