import { expect, test, vi } from "vitest";
import { waitForCI } from "./release-gate.mjs";

const sha = "a".repeat(40);
const run = { head_sha: sha, id: 42, status: "completed", conclusion: "success" };
const jobs = ["check (22.13.0)", "check (24)", "check (26)"].map((name) => ({
  name,
  conclusion: "success",
}));

test("waits for a push run on the exact release commit and checks all three jobs", async () => {
  const api = vi
    .fn()
    .mockReturnValueOnce({ workflow_runs: [] })
    .mockReturnValueOnce({ workflow_runs: [run] })
    .mockReturnValueOnce({ jobs });
  const pause = vi.fn();
  await waitForCI(sha, api, pause);
  expect(api).toHaveBeenCalledWith(
    `actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=${sha}&per_page=1`,
  );
  expect(api).toHaveBeenCalledWith("actions/runs/42/jobs");
  expect(pause).toHaveBeenCalledOnce();
});

test.each([{ conclusion: "failure" }, { conclusion: "cancelled" }, { head_sha: "other" }])(
  "rejects invalid CI results %o",
  async (change) => {
    await expect(
      waitForCI(sha, () => ({ workflow_runs: [{ ...run, ...change }] })),
    ).rejects.toThrow("CI did not pass");
  },
);

test.each(jobs)("a skipped $name cannot authorize publishing", async ({ name }) => {
  const api = vi
    .fn()
    .mockReturnValueOnce({ workflow_runs: [run] })
    .mockReturnValueOnce({
      jobs: jobs.map((job) => (job.name === name ? { ...job, conclusion: "skipped" } : job)),
    });
  await expect(waitForCI(sha, api)).rejects.toThrow(`Missing successful CI job: ${name}`);
});

test("missing CI fails closed after the wait budget", async () => {
  await expect(
    waitForCI(
      sha,
      () => ({ workflow_runs: [] }),
      async () => {},
    ),
  ).rejects.toThrow("Timed out");
});
