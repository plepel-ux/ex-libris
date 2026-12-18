#!/usr/bin/env node
/** Runs the live Open Library test (real network). Works on Windows and Unix. */
const { spawnSync } = require('child_process');
const r = spawnSync('npx', ['jest', '--testPathIgnorePatterns', '/node_modules/', 'src/sources/openLibrary/__tests__/live.test.ts'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, LIVE: '1' },
});
process.exit(r.status ?? 1);
