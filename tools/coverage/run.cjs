const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { stripTypeScriptTypes } = require('node:module');
const { createInstrumenter } = require('istanbul-lib-instrument');
const { createCoverageMap } = require('istanbul-lib-coverage');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
const runtime = path.join(root, 'game.js');
const filename = 'game.ts';
const source = fs.readFileSync(path.join(root, filename), 'utf8');
const instrumenter = createInstrumenter({
  esModules: false, parserPlugins: ['typescript'], compact: false,
  coverageGlobalScope: 'globalThis', coverageGlobalScopeFunc: false,
});

if (process.env.FOURTH_ROOM_COVERAGE_DIR) {
  const instrumented = stripTypeScriptTypes(instrumenter.instrumentSync(source, filename));
  const read = fs.readFileSync;
  const create = vm.createContext;
  globalThis.__coverage__ = {};
  fs.readFileSync = function (file, encoding) {
    if (typeof file === 'string' && path.resolve(file) === runtime && encoding === 'utf8') return instrumented;
    return Reflect.apply(read, this, arguments);
  };
  vm.createContext = function (sandbox, options) {
    sandbox.__coverage__ = globalThis.__coverage__;
    return Reflect.apply(create, this, arguments);
  };
  process.on('exit', () => fs.writeFileSync(
    path.join(process.env.FOURTH_ROOM_COVERAGE_DIR, process.pid + '.json'),
    JSON.stringify(globalThis.__coverage__),
  ));
} else {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'fourth-room-coverage-'));
  try {
    const config = ts.getParsedCommandLineOfConfigFile(path.join(root, 'tsconfig.json'), {},
      { ...ts.sys, onUnRecoverableConfigFileDiagnostic: diag => { throw new Error(String(diag.messageText)); } });
    if (config.errors.length) throw new Error('Unable to load shipped compiler configuration.');
    const program = ts.createProgram(config.fileNames, config.options);
    let emitted;
    const result = program.emit(undefined, (file, data) => {
      if (path.resolve(file) === runtime) emitted = data;
    });
    if (result.emitSkipped || emitted !== fs.readFileSync(runtime, 'utf8')) {
      throw new Error('game.js differs from the locked TypeScript emit of game.ts.');
    }
    instrumenter.instrumentSync(source, filename);
    const map = createCoverageMap({ [filename]: instrumenter.lastFileCoverage() });
    const run = spawnSync(process.execPath, ['--require', __filename, '--test', 'tests/toybox.test.cjs'],
      { cwd: root, stdio: 'inherit', env: { ...process.env, FOURTH_ROOM_COVERAGE_DIR: out } });
    if (run.error) throw run.error;
    if (run.status !== 0) throw new Error('Toybox tests failed.');
    let observed = false;
    for (const f of fs.readdirSync(out)) {
      const raw = JSON.parse(fs.readFileSync(path.join(out, f), 'utf8'));
      for (const name of Object.keys(raw)) {
        if (name !== filename) throw new Error('Unexpected source: ' + name);
        observed = true;
      }
      map.merge(raw);
    }
    if (!observed) throw new Error('No authored source counters observed.');
    if (process.argv[2]) fs.writeFileSync(path.resolve(process.argv[2]), JSON.stringify(map.toJSON()));
    for (const kind of ['lines', 'branches']) {
      const { covered, total } = map.getCoverageSummary()[kind];
      console.log(`First-party app ${kind}: ${covered}/${total} (${(100 * covered / total).toFixed(2)}%)`);
    }
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
}
