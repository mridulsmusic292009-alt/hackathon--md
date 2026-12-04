import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');

const args = process.argv.slice(2);
const apiOnly = args.includes('--api-only');
const uiOnly = args.includes('--ui-only');
const liveAi = args.includes('--live-ai');
const runBuild = args.includes('--build');
const filterArg = args.find((a) => a.startsWith('--filter='))?.slice('--filter='.length) || '';

const ALL_SPECS = [
  { group: 'api', file: 'tests/e2e/specs/tier1-api-features.e2e.mjs' },
  { group: 'api', file: 'tests/e2e/specs/tier2-api-boundaries.e2e.mjs' },
  { group: 'api', file: 'tests/e2e/specs/tier3-api-combinations.e2e.mjs' },
  { group: 'ui', file: 'tests/e2e/specs/tier1-2-ui-contracts.e2e.mjs' },
  { group: 'ui', file: 'tests/e2e/specs/tier3-4-ui-journeys.e2e.mjs' },
  { group: 'ui', file: 'tests/e2e/specs/part1b-universal-frontend.e2e.mjs' },
  { group: 'ui', file: 'tests/e2e/specs/part2b-admin-knowledge.e2e.mjs' },
  { group: 'ui', file: 'tests/e2e/specs/part3b-research-evidence.e2e.mjs' },
  { group: 'ui', file: 'tests/e2e/specs/part4b-decision-experience.e2e.mjs' },
  { group: 'ui', file: 'tests/e2e/specs/part5b-action-centre.e2e.mjs' },
  { group: 'ui', file: 'tests/e2e/specs/part6b-expansion-readiness.e2e.mjs' },
  { group: 'ui', file: 'tests/e2e/specs/google-login-save-gate.e2e.mjs' },
];

const selected = ALL_SPECS.filter((s) => {
  if (apiOnly && !uiOnly && s.group !== 'api') return false;
  if (uiOnly && !apiOnly && s.group !== 'ui') return false;
  if (filterArg && !s.file.includes(filterArg)) return false;
  return true;
});

if (selected.length === 0) {
  console.error('No matching E2E spec files selected.');
  process.exit(1);
}

const env = { ...process.env };
if (liveAi) {
  env.E2E_LIVE_AI = 'true';
  delete env.HAQ_DISABLE_LIVE_AI;
} else if (!env.E2E_LIVE_AI) {
  env.HAQ_DISABLE_LIVE_AI = 'true';
}
env.HAQ_SILENT_LOGS = 'true';

if (runBuild) {
  console.log('\n[E2E] Building frontend (--build specified)...');
  const buildCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const buildRes = spawnSync(buildCmd, ['run', 'build:frontend'], {
    cwd: repoRoot,
    stdio: 'inherit',
    env,
    shell: process.platform === 'win32',
  });
  if (buildRes.status !== 0) {
    console.error('[E2E] Frontend build failed.');
    process.exit(buildRes.status ?? 1);
  }
}

const distIndex = path.join(repoRoot, 'frontend', 'dist', 'index.html');
if (selected.some((s) => s.group === 'ui') && !env.E2E_BASE_URL && !fs.existsSync(distIndex)) {
  console.error('[E2E] Missing frontend/dist/index.html. Run with --build or set E2E_BASE_URL.');
  process.exit(1);
}

console.log(
  `\n[E2E] Running ${selected.length} spec(s) [ai=${liveAi ? 'live_opt_in' : 'local_fallback'}, target=${env.E2E_BASE_URL || 'ephemeral createApp()'}]`
);

const results = [];
for (const spec of selected) {
  const fullPath = path.join(repoRoot, spec.file);
  console.log(`\n=== Running ${spec.file} ===`);
  const start = Date.now();
  const res = spawnSync(process.execPath, ['--test', '--test-reporter=spec', fullPath], {
    cwd: repoRoot,
    stdio: 'inherit',
    env,
  });
  const durationMs = Date.now() - start;
  results.push({
    file: spec.file,
    group: spec.group,
    passed: res.status === 0,
    exitCode: res.status ?? 1,
    durationMs,
  });
}

console.log('\n================ E2E SUMMARY ================');
for (const r of results) {
  console.log(
    `${r.passed ? 'PASS' : 'FAIL'} [${r.group.toUpperCase()}] ${r.file} (${r.durationMs}ms)`
  );
}
const failedCount = results.filter((r) => !r.passed).length;
console.log(`Total specs: ${results.length}, Passed: ${results.length - failedCount}, Failed: ${failedCount}`);
process.exit(failedCount === 0 ? 0 : 1);
