#!/usr/bin/env node
/**
 * Release script for rpn32
 *
 * Usage:
 *   node scripts/release.mjs <major|minor|patch> --dry-run
 *   node scripts/release.mjs <major|minor|patch> --yes
 *   node scripts/release.mjs <x.y.z> --dry-run
 *   node scripts/release.mjs <x.y.z> --yes
 *
 * Live releases push the version commit and wait for its CI before publishing.
 * To resume after a failed gate, use the exact prepared version with --yes.
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { waitForCI } from "./release-gate.mjs";

const args = process.argv.slice(2);
const options = new Set(args.filter((arg) => arg.startsWith("--")));
const targets = args.filter((arg) => !arg.startsWith("--"));
const RELEASE_TARGET = targets[0];
const DRY_RUN = options.has("--dry-run");
const YES = options.has("--yes");
const BUMP_TYPES = new Set(["major", "minor", "patch"]);
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const PACKAGE_JSONS = ["package.json", "packages/core/package.json", "packages/cli/package.json"];
const RELEASE_EDITED_FILES = [...PACKAGE_JSONS, "CHANGELOG.md", "pnpm-lock.yaml"];

for (const option of options) {
  if (option !== "--dry-run" && option !== "--yes") {
    console.error(`Unknown option: ${option}`);
    printUsage();
    process.exit(1);
  }
}

if (
  targets.length !== 1 ||
  !RELEASE_TARGET ||
  (!BUMP_TYPES.has(RELEASE_TARGET) && !SEMVER_RE.test(RELEASE_TARGET))
) {
  printUsage();
  process.exit(1);
}

if (DRY_RUN && YES) {
  console.error("Error: use either --dry-run or --yes, not both.");
  process.exit(1);
}

if (!DRY_RUN && !YES) {
  console.error(
    "Error: real releases require --yes. Use --dry-run to rehearse without publishing.",
  );
  process.exit(1);
}

function printUsage() {
  console.error("Usage: node scripts/release.mjs <major|minor|patch|x.y.z> <--dry-run|--yes>");
}

function run(command, ...args) {
  console.log("$", command, ...args);
  execFileSync(command, args, { stdio: "inherit" });
}

function read(command, ...args) {
  return execFileSync(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  }).trim();
}

function github(path) {
  return JSON.parse(read("gh", "api", "--hostname", "github.com", `repos/brnwb/rpn32/${path}`));
}

function verifyMain(sha) {
  if (read("git", "status", "--porcelain") || read("git", "branch", "--show-current") !== "main") {
    throw new Error("Release requires a clean main branch");
  }
  run("git", "fetch", "origin", "main");
  if (read("git", "rev-parse", "HEAD") !== sha || read("git", "rev-parse", "origin/main") !== sha) {
    throw new Error("Local or remote main changed. Inspect the release commit before continuing.");
  }
}

function getVersion() {
  const pkg = JSON.parse(readFileSync("package.json", "utf-8"));
  return pkg.version;
}

function compareVersions(a, b) {
  const aParts = a.split(".").map(Number);
  const bParts = b.split(".").map(Number);

  for (let i = 0; i < 3; i++) {
    const diff = (aParts[i] || 0) - (bParts[i] || 0);
    if (diff !== 0) {
      return diff;
    }
  }

  return 0;
}

function bumpVersion(version, bump) {
  const [major, minor, patch] = version.split(".").map(Number);
  if (bump === "major") return `${major + 1}.0.0`;
  if (bump === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

function prepareVersion(version) {
  updateChangelogForRelease(version);
  for (const path of PACKAGE_JSONS) {
    const pkg = JSON.parse(readFileSync(path, "utf-8"));
    pkg.version = version;
    writeFileSync(path, `${JSON.stringify(pkg, null, 2)}\n`);
  }
}

function updateChangelogForRelease(version) {
  const date = new Date().toISOString().split("T")[0];
  const content = readFileSync("CHANGELOG.md", "utf-8");
  const match = content.match(/^# Changelog\n\n## Unreleased\n\n([\s\S]*?)(?=\n## )/);

  const releaseNotes = match?.[1].trim();
  if (!releaseNotes)
    throw new Error("Add release notes under CHANGELOG.md Unreleased before releasing");

  const updated = content.replace(
    match[0].trimEnd(),
    () => `# Changelog\n\n## Unreleased\n\n## [${version}] - ${date}\n\n${releaseNotes}`,
  );
  writeFileSync("CHANGELOG.md", updated);
}

const current = getVersion();
const version = BUMP_TYPES.has(RELEASE_TARGET)
  ? bumpVersion(current, RELEASE_TARGET)
  : RELEASE_TARGET;
const tag = `v${version}`;
const prepared = version === current;
const publishArgs = ["publish", "-r", "--access", "public", "--publish-branch", "main"];
const original = read("git", "rev-parse", "HEAD");
verifyMain(original);
if (!prepared && compareVersions(version, current) <= 0) throw new Error("Version must increase");
if (
  read("git", "tag", "--list", tag) ||
  read("git", "ls-remote", "--tags", "origin", `refs/tags/${tag}`)
) {
  throw new Error(`Tag ${tag} already exists`);
}
if (prepared) {
  for (const path of PACKAGE_JSONS) {
    if (JSON.parse(readFileSync(path, "utf8")).version !== version)
      throw new Error(`Version mismatch in ${path}`);
  }
  if (
    !readFileSync("CHANGELOG.md", "utf8").startsWith(
      `# Changelog\n\n## Unreleased\n\n## [${version}] - `,
    )
  ) {
    throw new Error("Expected a prepared changelog with no pending changes");
  }
}
run("pnpm", "whoami");
if (!DRY_RUN) github("actions/workflows/ci.yml");
try {
  if (!prepared) {
    prepareVersion(version);
    run("pnpm", "install", "--lockfile-only");
  }
  run("pnpm", "install", "--frozen-lockfile");
  run("pnpm", "run", "audit:security");
  run("pnpm", "run", "check");
  run("pnpm", ...publishArgs, "--dry-run", "--no-git-checks");
} finally {
  if (DRY_RUN && !prepared) run("git", "restore", "--", ...RELEASE_EDITED_FILES);
}

if (DRY_RUN) {
  console.log(`=== Dry run for ${tag} succeeded ===`);
} else {
  if (!prepared) {
    run("git", "add", "--", ...RELEASE_EDITED_FILES);
    run("git", "commit", "-m", `Release ${version}`);
  }
  const sha = read("git", "rev-parse", "HEAD");
  run("git", "push", "origin", `${sha}:refs/heads/main`);
  console.log(`Waiting for CI on ${sha} before publishing ${tag}...`);
  await waitForCI(sha, github);
  verifyMain(sha);
  run("pnpm", ...publishArgs);
  run("git", "tag", tag, sha);
  run("git", "push", "origin", `refs/tags/${tag}`);
  console.log(`=== Released ${tag} ===`);
}
