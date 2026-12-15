# Fourth Room authored coverage

Run the coverage report with the locked tools and Node 24:

```sh
npm ci --prefix tools/coverage --ignore-scripts --no-audit --no-fund
npm run coverage
```

The suite measures 412/412 lines and 182/188 branches (96.81%) of
`game.ts` without excluding anything. It uses deterministic Canvas, DOM,
and audio doubles and checks geometry/selection through the app entry.
The existing GitHub verification still runs its separate loopback browser
smoke. An optional output path passed to `node tools/coverage/run.cjs`
writes the raw coverage map.

The six remaining alternatives are guards for zero-length vectors or
degenerate polygon input (including the renderer's short-face guard), and
unused default arguments for color alpha and sound frequency.

Known behavior found during testing: at exact hypersphere tangency, or just
outside it within the point-marker tolerance, the renderer can try to
project an absent center. The fixture verifies a near-tangent **interior**
slice and ordinary disappearance, not the broken boundary behavior.
This change does not alter the game.
