# Margin — will you make your transfer?

**Real odds for a bus/train connection, shown as 150 possible futures in 3D.**
Built for the Peninsula Innovation Hackathon (Devpost).

Apps give you one ETA. Margin answers the question you actually have: *"If my bus is a bit late and the train is on time, do I make it — and how many extra minutes do I need to be safe?"*

## Try it (90 seconds)
1. Open the page. The pile is 150 simulated futures: green = you make it, red = you miss it, the line is the closing doors.
2. Drag **Timetable gap** — the pile slides across the doors and the odds change live.
3. Press **Make it 95%** — Margin tells you the gap you need.
4. Open **Teach Margin your line** and tap how late your last 5 rides were. Margin drops the preset and uses *your* data.
5. **Copy link** shares your exact setup.

## How it works
A transfer is made when `delay1 + walk <= gap + delay2`. Margin simulates 20,000 draws of both delays (a normal "usually off by" part plus a heavy "bad day" tail, with buses allowed to run early) and keeps one number per future: `m = delay1 + walk − delay2`. The odds at any gap are simply the share of futures with `m <= gap`, so one sorted sample answers every slider position instantly. With 5+ logged rides the delays are bootstrapped from your own history instead of the preset.

- `src/sim.js` — pure simulation (runs in browser and Node)
- `src/scene.js` — Three.js station scene (instanced figures, live re-sorting piles)
- `src/main.js` — controls, result card, share link
- Zero backend, zero build step, works offline once loaded.

## What was tested
- `node tests/sim.test.mjs` — 10 checks: simulated odds match the exact normal CDF within 0.13%; odds monotonic in gap; presets reproduce published on-time figures (rail ~95% within 6 min, bus ~88% inside a −2/+7 min window); bus 95% buffer lands in the range of a published BRT study; own-ride log overrides presets only at 5+ entries; deterministic seeds.
- `python3 tests/e2e.py` — 11 real-browser checks (sliders, 95% button, presets, ride log, reset, share link round-trip, keyboard, no console errors).
- Screenshot reviews at desktop (1440×860) and phone (390×800) sizes.

## What was improved during the build
| Found | Fix |
|---|---|
| Bus preset needed 8.4 min for 95%; a published BRT study found 3–5 min | Retuned preset → 6.3 min, test now guards the range |
| Only ~12 figures showed in screenshots | Animation clock never advanced in the frozen renderer; fixed in the loop |
| Piles were too tall and hid the train | Spread figures over 4 columns across the platform |
| Result card covered the pile | Moved the camera/view offset |
| Lamp posts cut through the pile; a train roof rendered as a vertical slab | Moved posts out of the data zone; removed leftover transform |

## Honest limits
- Delay presets are **starting points shaped by published on-time statistics**, not live data. Real lines differ; the ride log exists for that reason.
- Walk time has 15% random noise; crowding, stairs and fare gates are not modelled.
- Prior work exists on transfer reliability (e.g. Liu & Miller, *Risk of Missing Transfers*; arXiv 2504.17479). Margin does not claim to be first — its aim is a zero-setup, visual, personally-calibrated tool for everyday riders.

## Sources used for presets and checks
Caltrain Executive Director's monthly reports 2026 (on-time = under 6 min; 95–96%) · BART Q3/Q4 FY26 performance releases (94.4% / 95%) · WMATA bus reliability brief, SJSU (on-time window −2/+7 min, 78% goal) · Changzhou BRT reliability study (3–5 min buffer for 95%) · Boston Globe, Nubian Station missed connections (problem evidence). See `research/peninsula/evidence.csv`.

## Tools and credits (AI use disclosed)
Built by Shahariar (idea, direction, review) with **Claude** (Anthropic) writing and testing most of the code, research notes and copy. Libraries: three.js (MIT). Fonts: Outfit and IBM Plex Mono (SIL OFL), self-hosted. No external services at runtime.

## Run locally
```
python3 -m http.server 8000   # then open http://localhost:8000
node tests/sim.test.mjs
```
MIT licensed.
