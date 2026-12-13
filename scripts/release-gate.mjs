import { setTimeout as sleep } from "node:timers/promises";

export async function waitForCI(sha, api, pause = sleep) {
  const query = `actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=${sha}&per_page=1`;
  for (let attempt = 0; attempt < 90; attempt++) {
    const run = api(query).workflow_runs[0];
    if (run && run.status === "completed") {
      if (run.head_sha !== sha || run.conclusion !== "success") {
        throw new Error(`CI did not pass for ${sha}: ${run.html_url}`);
      }
      const { jobs } = api(`actions/runs/${run.id}/jobs`);
      for (const name of ["check (22.13.0)", "check (24)", "check (26)"]) {
        if (!jobs.some((job) => job.name === name && job.conclusion === "success")) {
          throw new Error(`Missing successful CI job: ${name}`);
        }
      }
      return;
    }
    await pause(10000);
  }
  throw new Error(`Timed out waiting for CI on ${sha}`);
}
