// Run: node tests/sim.test.mjs
import { simulate, oddsAt, gapFor, delayStats, normCdf, PRESETS } from '../src/sim.js';

let failed = 0;
const ok = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`);
  if (!cond) failed++;
};

// 1. Against the exact closed form: with no bad-days tail, walk noise aside, m ~ Normal.
{
  const v1 = { mu: 0, sd: 2, q: 0, tail: 0, early: 99 };
  const v2 = { mu: 0, sd: 1.5, q: 0, tail: 0, early: 99 };
  const walk = 4;
  const sim = simulate({ walk, v1, v2, n: 200000, seed: 11 });
  const sdW = 0.15 * walk; // walking noise
  const sd = Math.sqrt(2 * 2 + 1.5 * 1.5 + sdW * sdW);
  let worst = 0;
  for (const gap of [2, 4, 5, 6, 8, 10]) {
    const exact = normCdf((gap - walk) / sd);
    const got = oddsAt(sim, gap);
    worst = Math.max(worst, Math.abs(exact - got));
  }
  ok('simulated odds match exact normal CDF (max error < 1%)', worst < 0.01, `(max err ${(worst * 100).toFixed(2)}%)`);
}

// 2. More slack never lowers the odds; gapFor inverts oddsAt.
{
  const sim = simulate({ walk: 3, v1: PRESETS.bus, v2: PRESETS.rail, n: 20000 });
  let mono = true, prev = 0;
  for (let g = -5; g <= 30; g += 0.5) { const p = oddsAt(sim, g); if (p < prev) mono = false; prev = p; }
  ok('odds are monotonic in gap', mono);
  const g95 = gapFor(sim, 0.95);
  ok('gapFor(95%) gives >= 95% and just below gives < 95%', oddsAt(sim, g95) >= 0.95 && oddsAt(sim, g95 - 0.05) < 0.96, `(gap ${g95.toFixed(2)} min)`);
}

// 3. Presets sanity: rail should land near published on-time figures (~95% within 6 min).
{
  const rand = simulate({ walk: 0, v1: { mu: 0, sd: 0, q: 0, tail: 0, early: 0 }, v2: { ...PRESETS.rail, mu: -PRESETS.rail.mu, early: 99 }, n: 100000, seed: 3 });
  // with v1 perfect and walk 0, m = -d2; P(d2 <= 6) = P(m >= -6)
  const within6 = 1 - oddsAt(rand, -6.0001);
  ok('rail preset: ~95% of trains within 6 min (target 94-97%)', within6 > 0.94 && within6 < 0.97, `(${(within6 * 100).toFixed(1)}%)`);
}
{
  const sim = simulate({ walk: 0, v1: { mu: 0, sd: 0, q: 0, tail: 0, early: 0 }, v2: { ...PRESETS.bus, early: 99 }, n: 100000, seed: 5 });
  // WMATA window: -2..+7 min. d2 = -m
  const inWindow = (1 - oddsAt(sim, -7.0001)) - (1 - oddsAt(sim, 2.0001));
  ok('bus preset: ~78-93% inside the -2/+7 min window', inWindow > 0.78 && inWindow < 0.93, `(${(inWindow * 100).toFixed(1)}%)`);
}

// 4. Sanity against the Changzhou BRT finding: ~3-5 min extra buffer for 95%.
{
  const sim = simulate({ walk: 0, v1: PRESETS.bus, v2: { mu: 0, sd: 0, q: 0, tail: 0, early: 0 }, n: 100000, seed: 9 });
  const buffer = gapFor(sim, 0.95) - gapFor(sim, 0.5);
  ok('bus 95% reliability buffer is a few minutes (3-8 min vs 3-5 in a published BRT study)', buffer > 3 && buffer < 8, `(${buffer.toFixed(1)} min)`);
}

// 5. Missing costs a whole headway; stats respond to the gap.
{
  const sim = simulate({ walk: 3, v1: PRESETS.bus, v2: PRESETS.rail, headway: 15, n: 20000 });
  const tight = delayStats(sim, 3), loose = delayStats(sim, 12);
  ok('bigger gap reduces expected extra delay', loose.mean < tight.mean, `(${tight.mean.toFixed(1)} -> ${loose.mean.toFixed(1)} min)`);
}

// 6. Own-ride log replaces the preset once >=5 observations exist.
{
  const base = { walk: 0, v2: { mu: 0, sd: 0, q: 0, tail: 0, early: 0 }, n: 20000 };
  const preset = simulate({ ...base, v1: PRESETS.rail });
  const mine = simulate({ ...base, v1: PRESETS.rail, log1: [6, 7, 8, 6, 9, 7] });
  ok('rider log (always ~7 min late) lowers odds at gap 3 vs preset', oddsAt(mine, 3) < oddsAt(preset, 3) - 0.3, `(${(oddsAt(preset, 3) * 100).toFixed(0)}% -> ${(oddsAt(mine, 3) * 100).toFixed(0)}%)`);
  const few = simulate({ ...base, v1: PRESETS.rail, log1: [6, 7, 8] });
  ok('fewer than 5 log entries are ignored', Math.abs(oddsAt(few, 3) - oddsAt(preset, 3)) < 1e-9);
}

// 7. Determinism (same seed -> same futures; sliders must not reshuffle the scene).
{
  const a = simulate({ walk: 3, v1: PRESETS.tram, v2: PRESETS.tram, n: 500, seed: 1 });
  const b = simulate({ walk: 3, v1: PRESETS.tram, v2: PRESETS.tram, n: 500, seed: 1 });
  ok('deterministic for equal seed', a.m.every((x, i) => x === b.m[i]));
}

console.log(failed ? `\n${failed} test(s) FAILED` : '\nall tests passed');
process.exit(failed ? 1 : 0);
