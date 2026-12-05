const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '../../..');
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'fourth-room-extra-'));
try {
  for (const name of ['game.ts', 'game.js', 'tsconfig.json', 'tests/toybox.test.cjs', 'tools/coverage/run.cjs']) {
    fs.mkdirSync(path.dirname(path.join(stage, name)), { recursive: true });
    fs.copyFileSync(path.join(root, name), path.join(stage, name));
  }
  const dependencies = path.join(root, 'tools/coverage/node_modules');
  assert.ok(fs.existsSync(dependencies), 'Run npm ci --prefix tools/coverage first');
  fs.symlinkSync(dependencies, path.join(stage, 'tools/coverage/node_modules'), 'junction');
  fs.appendFileSync(path.join(stage, 'tests/toybox.test.cjs'), '\n' + fs.readFileSync(path.join(__dirname, 'scenarios.txt'), 'utf8'));
  execFileSync(process.execPath, ['--test', 'tests/toybox.test.cjs'], { cwd: stage, stdio: 'inherit' });
  execFileSync(process.execPath, ['tools/coverage/run.cjs'], { cwd: stage, stdio: 'inherit' });
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
