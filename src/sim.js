// Margin — transfer-odds simulation core (pure JS, no DOM; runs in the browser and in Node tests).
//
// A rider arrives on ride 1, walks `walk` minutes, and wants to catch ride 2.
// The timetable says the gap between ride 1 arriving and ride 2 leaving is `gap`.
// Both vehicles run off-schedule by a random delay d1, d2 (minutes, negative = early).
//   made it  <=>  d1 + walk' <= gap + d2
// so the single random quantity  m = d1 + walk' - d2  decides everything:
//   P(make it | gap) = P(m <= gap)  = the CDF of m.
// One sorted sample of m therefore answers "what odds at every gap" at once.

export const PRESETS = {
  rail: {
    label: 'Metro / Rail',
    note: 'Shaped by published on-time figures (Caltrain ~95% within 6 min, BART ~94-95%)',
    mu: 0.3, sd: 1.0, q: 0.15, tail: 5, early: 0,
  },
  bus: {
    label: 'City bus',
    note: 'Shaped by WMATA-style window (-2/+7 min, ~78% goal); buses can leave early',
    mu: 1.3, sd: 2.2, q: 0.15, tail: 5.5, early: 1.5,
  },
  tram: {
    label: 'Tram',
    note: 'Between rail and bus; street running adds some bad days',
    mu: 1.0, sd: 1.8, q: 0.12, tail: 4, early: 0.5,
  },
  regional: {
    label: 'Regional / Intercity',
    note: 'Long lines pick up delay; bad days are bigger',
    mu: 1.5, sd: 2.0, q: 0.3, tail: 12, early: 0,
  },
};

// Seeded RNG so every reload and every slider move reuses the same "random" futures.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rand) {
  let u = 0;
  while (u === 0) u = rand();
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// One delay draw (minutes). model: {mu, sd, q, tail, early}; log: optional array of the rider's own observations.
export function drawDelay(model, rand, log) {
  let d;
  if (log && log.length >= 5) {
    d = log[Math.floor(rand() * log.length)] + 0.4 * gauss(rand); // bootstrap + tiny jitter
  } else {
    d = model.mu + model.sd * gauss(rand);
    if (rand() < model.q) d += -model.tail * Math.log(1 - rand()); // bad-day exponential tail
  }
  return d;
}

export function simulate(opts) {
  const {
    walk = 3, v1, v2, headway = 15, n = 20000, seed = 7, log1 = null, log2 = null,
  } = opts;
  const rand = mulberry32(seed);
  const m = new Float64Array(n);
  const d2 = new Float64Array(n);
  const d2next = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const d1 = Math.max(-4, drawDelay(v1, rand, log1));
    let late2 = drawDelay(v2, rand, log2);
    late2 = Math.max(late2, -v2.early); // a vehicle cannot leave much before its time
    let next2 = drawDelay(v2, rand, log2);
    next2 = Math.max(next2, -v2.early);
    const w = walk > 0 ? Math.max(0.2, walk * (1 + 0.15 * gauss(rand))) : 0;
    m[i] = d1 + w - late2;
    d2[i] = late2;
    d2next[i] = next2;
  }
  const sorted = Float64Array.from(m).sort();
  return { n, m, d2, d2next, sorted, headway };
}

// P(make it) at a given scheduled gap.
export function oddsAt(sim, gap) {
  const s = sim.sorted;
  let lo = 0, hi = s.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (s[mid] <= gap) lo = mid + 1; else hi = mid;
  }
  return lo / s.length;
}

// Smallest scheduled gap that reaches probability p.
export function gapFor(sim, p) {
  const idx = Math.min(sim.n - 1, Math.ceil(p * sim.n) - 1);
  return sim.sorted[Math.max(0, idx)];
}

// Extra minutes versus the plan: made it -> wait for a late train; missed -> wait a whole headway.
export function delayStats(sim, gap) {
  const out = new Float64Array(sim.n);
  let sum = 0;
  for (let i = 0; i < sim.n; i++) {
    const made = sim.m[i] <= gap;
    const extra = made ? Math.max(0, sim.d2[i]) : sim.headway + Math.max(0, sim.d2next[i]);
    out[i] = extra;
    sum += extra;
  }
  out.sort();
  return { mean: sum / sim.n, p95: out[Math.floor(0.95 * (sim.n - 1))] };
}

// Normal CDF (Abramowitz & Stegun 7.1.26) — used by the tests as an independent check.
export function normCdf(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return 0.5 * (1 + (x < 0 ? -y : y));
}
