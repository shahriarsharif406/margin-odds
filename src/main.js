import { PRESETS, simulate, oddsAt, gapFor, delayStats } from './sim.js';
import { createScene, N_TOKENS } from './scene.js';

const $ = (id) => document.getElementById(id);
const fmt = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toString();

// ---------- state ----------
const state = {
  gap: 6, walk: 3, head: 15,
  p1: 'bus', p2: 'rail',
  custom: { 1: { ...PRESETS.bus }, 2: { ...PRESETS.rail } },
  log: { 1: [], 2: [] },
};
const KEY = 'margin.rides.v1';
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s[1] && s[2]) state.log = { 1: s[1].slice(-60), 2: s[2].slice(-60) }; } catch (e) { /* storage unavailable: fine */ }
const saveLog = () => { try { localStorage.setItem(KEY, JSON.stringify(state.log)); } catch (e) { /* ignore */ } };

// read #g=6&w=3&a=bus&b=rail&h=15 from the share link
(function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  const num = (k, lo, hi) => { const v = parseFloat(p.get(k)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null; };
  const g = num('g', 0, 25), w = num('w', 0, 15), h = num('h', 3, 60);
  if (g !== null) state.gap = g; if (w !== null) state.walk = w; if (h !== null) state.head = h;
  if (PRESETS[p.get('a')]) { state.p1 = p.get('a'); state.custom[1] = { ...PRESETS[state.p1] }; }
  if (PRESETS[p.get('b')]) { state.p2 = p.get('b'); state.custom[2] = { ...PRESETS[state.p2] }; }
})();

const model = (side) => state.custom[side];
const usingLog = (side) => state.log[side].length >= 5;

// ---------- controls ----------
function paintRange(el) { el.style.setProperty('--v', ((el.value - el.min) / (el.max - el.min) * 100) + '%'); }
function bindRange(id, key, outId, unit = ' min', rerun = true) {
  const el = $(id), out = $(outId);
  el.value = state[key]; paintRange(el); out.textContent = state[key] + unit;
  el.addEventListener('input', () => { state[key] = parseFloat(el.value); out.textContent = state[key] + unit; paintRange(el); update(rerun); });
}
bindRange('gap', 'gap', 'gapO', ' min', false);
bindRange('walk', 'walk', 'walkO');
bindRange('head', 'head', 'headO', ' min', false);

function buildChips(side) {
  const box = $('c' + side); box.innerHTML = '';
  Object.entries(PRESETS).forEach(([k, p]) => {
    const b = document.createElement('button'); b.className = 'chip'; b.textContent = p.label;
    b.setAttribute('aria-pressed', String(state['p' + side] === k));
    b.addEventListener('click', () => {
      state['p' + side] = k; state.custom[side] = { ...PRESETS[k] };
      buildChips(side); buildTune(); update(true);
    });
    box.appendChild(b);
  });
}
buildChips(1); buildChips(2);

// fine-tune sliders (typical +/-, bad-day chance, bad-day size) for each ride
function buildTune() {
  const box = $('tune'); box.innerHTML = '';
  [1, 2].forEach((side) => {
    const m = model(side);
    const h = document.createElement('div'); h.className = 'row'; h.innerHTML = `<label>Ride ${side}${usingLog(side) ? ' — using your rides' : ''}</label>`; box.appendChild(h);
    [['sd', 'Usually off by ±', 0, 6, 0.1, ' min'], ['q', 'Bad-day chance', 0, 0.6, 0.01, ''], ['tail', 'Bad-day extra delay', 1, 25, 0.5, ' min']].forEach(([k, label, lo, hi, step, unit]) => {
      const id = `t${side}${k}`;
      const r = document.createElement('div');
      r.innerHTML = `<div class="row" style="margin:4px 0 0"><label for="${id}" style="font-weight:400;font-size:12px">${label}</label><output id="${id}o">${k === 'q' ? Math.round(m.q * 100) + '%' : fmt(m[k]) + unit}</output></div><input id="${id}" type="range" min="${lo}" max="${hi}" step="${step}" value="${m[k]}">`;
      box.appendChild(r);
      const el = r.querySelector('input'); paintRange(el);
      el.addEventListener('input', () => {
        m[k] = parseFloat(el.value); paintRange(el);
        r.querySelector('output').textContent = k === 'q' ? Math.round(m.q * 100) + '%' : fmt(m[k]) + unit;
        update(true);
      });
    });
  });
}
buildTune();

// ride log
const LOGS = [['−2', -2], ['0', 0], ['+2', 2], ['+5', 5], ['+10', 10]];
function buildLogs() {
  const box = $('logs'); box.innerHTML = '';
  [1, 2].forEach((side) => {
    const row = document.createElement('div'); row.className = 'logrow';
    const n = state.log[side].length;
    row.innerHTML = `<b>Ride ${side}</b>`;
    LOGS.forEach(([label, val]) => {
      const b = document.createElement('button'); b.className = 'chip'; b.textContent = label; b.title = `Ride ${side} was ${label} minutes`;
      b.setAttribute('aria-label', `Log ride ${side} ${val === 0 ? 'on time' : (val > 0 ? val + ' minutes late' : -val + ' minutes early')}`);
      b.addEventListener('click', () => { state.log[side].push(val); saveLog(); buildLogs(); buildTune(); update(true); });
      row.appendChild(b);
    });
    const badge = document.createElement('span'); badge.className = 'badge' + (n >= 5 ? ' on' : ''); badge.textContent = n >= 5 ? `using ${n} rides` : `${n}/5`;
    row.appendChild(badge); box.appendChild(row);
  });
}
buildLogs();
$('clearlog').addEventListener('click', () => { state.log = { 1: [], 2: [] }; saveLog(); buildLogs(); buildTune(); update(true); toast('Your rides were reset'); });

// ---------- scene ----------
const tags = { door: $('tDoor'), ok: $('tOk'), no: $('tNo') };
const params = new URLSearchParams(location.search);
const sceneApi = createScene($('stage'), tags, { preserve: params.has('shot') });
if (!sceneApi) document.documentElement.classList.add('nogl');
const panel = document.querySelector('.panel');
function syncPanel() { sceneApi && sceneApi.setPanelWidth(innerWidth > 820 ? panel.offsetWidth + 32 : 0); }
addEventListener('resize', syncPanel); syncPanel();
if (!sceneApi) ['tDoor', 'tOk', 'tNo'].forEach((id) => { $(id).style.display = 'none'; });

// ---------- compute + render ----------
let sim = null, raf = 0;
function update(rerun) {
  if (rerun || !sim) {
    sim = simulate({ walk: state.walk, v1: model(1), v2: model(2), headway: state.head, n: 20000, seed: 7, log1: usingLog(1) ? state.log[1] : null, log2: usingLog(2) ? state.log[2] : null });
  }
  sim.headway = state.head;
  cancelAnimationFrame(raf); raf = requestAnimationFrame(render);
}

function verdictFor(p) {
  if (p >= 0.95) return ['Safe', '#22e58f'];
  if (p >= 0.8) return ['Likely', '#8fe36a'];
  if (p >= 0.5) return ['Risky', '#ffc43d'];
  return ['Unlikely', '#ff4f7b'];
}

function render() {
  const p = oddsAt(sim, state.gap);
  const need95 = gapFor(sim, 0.95);
  const [word, color] = verdictFor(p);
  const st = delayStats(sim, state.gap);
  const add = need95 - state.gap;

  $('pct').textContent = Math.round(p * 100) + '%';
  $('arc').setAttribute('stroke-dashoffset', String(264 * (1 - p)));
  $('arc').setAttribute('stroke', color);
  $('verdict').textContent = word;
  $('advice').textContent = add > 0.05
    ? `Add ${fmt(Math.ceil(add * 2) / 2)} min of gap (take the earlier ride 1) to reach 95%.`
    : `You already have the ~95% margin. ${p >= 0.99 ? 'You could even cut it a little.' : ''}`;
  $('sMiss').textContent = '+' + state.head + ' min';
  $('sMean').textContent = '+' + fmt(st.mean) + ' min';
  $('sNeed').textContent = fmt(Math.max(0, need95)) + ' min';
  $('sP95').textContent = '+' + fmt(st.p95) + ' min';
  $('apply').disabled = add <= 0.05; $('apply').style.opacity = add <= 0.05 ? 0.45 : 1;
  drawCurve(p, need95);

  if (sceneApi) {
    const rs = new Array(N_TOKENS);
    for (let j = 0; j < N_TOKENS; j++) rs[j] = sim.m[j] - state.gap;
    sceneApi.setData(rs); sceneApi.setVerdictColor(color);
  }
  history.replaceState(null, '', '#' + new URLSearchParams({ g: state.gap, w: state.walk, a: state.p1, b: state.p2, h: state.head }));
}

function drawCurve(p, need95) {
  const W = 300, H = 64, maxG = 25;
  const x = (g) => (g / maxG) * W, y = (o) => H - 6 - o * (H - 12);
  let d = '';
  for (let g = 0; g <= maxG; g += 0.5) d += (g ? 'L' : 'M') + x(g).toFixed(1) + ' ' + y(oddsAt(sim, g)).toFixed(1);
  $('curve').innerHTML =
    `<line x1="0" x2="${W}" y1="${y(0.95)}" y2="${y(0.95)}" stroke="#ffc43d" stroke-dasharray="4 4" opacity=".7"/>` +
    `<path d="${d}" fill="none" stroke="#22e58f" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` +
    `<line x1="${x(state.gap)}" x2="${x(state.gap)}" y1="0" y2="${H}" stroke="#fff4e0" opacity=".5" vector-effect="non-scaling-stroke"/>` +
    `<circle cx="${x(state.gap)}" cy="${y(p)}" r="5" fill="#ff6b2c" stroke="#fff4e0" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
}

$('apply').addEventListener('click', () => {
  const need = Math.min(25, Math.ceil(gapFor(sim, 0.95) * 2) / 2);
  state.gap = Math.max(0, need); $('gap').value = state.gap; paintRange($('gap')); $('gapO').textContent = state.gap + ' min'; update(false);
});
$('replay').addEventListener('click', () => sceneApi && sceneApi.replay());
$('share').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(location.href); toast('Link copied'); } catch (e) { toast('Copy the address bar to share'); }
});
let tt; function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 1800); }

update(true);

// hooks for automated screenshots
window.__margin = { sceneApi, state, update, sim: () => sim };
