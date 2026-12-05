# Fourth Room extended authored coverage

From the repository root, with Node 24:

```sh
npm ci --prefix tools/coverage --ignore-scripts --no-audit --no-fund
node .github/test-fixtures/fourth-room/report.cjs
```

This opt-in local run extends the existing deterministic toybox fixture in a
temporary copy. It checks all scenarios both on the checked-in game.js and
against the existing report for game.ts. The addition covers touch toss versus
tap, audio availability, empty selection, negative slicing, zoom, and control
changes while paused. DOM, Canvas and audio are stand-ins; this report is not
a visual or physical-device test. Existing GitHub jobs do not run the extended
report.
