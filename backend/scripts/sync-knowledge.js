// Runs a one-shot universal knowledge ingestion & verification-check cycle.
// Usage: npm run sync:knowledge [-- --dry-run]

import { runScheduledSyncCycle, getIngestionStatus } from '../src/knowledge/ingestion.js';

const dryRun = process.argv.includes('--dry-run');

runScheduledSyncCycle({ dryRun })
  .then((summary) => {
    console.log(JSON.stringify({ summary, status: getIngestionStatus() }, null, 2));
  })
  .catch((err) => {
    console.error('Knowledge sync failed:', err.message);
    process.exit(1);
  });
