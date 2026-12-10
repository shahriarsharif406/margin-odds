# Devpost submission draft — Margin

**Title:** Margin — will you make your transfer?
**Tagline:** Real odds for your bus or train connection, shown as 150 possible futures.

## Problem
Transit apps show one ETA. When a bus runs late or leaves early, riders miss the connection and pad their trips with guessed extra time.

## What it does
You enter the timetable gap and walk time. Margin simulates 20,000 futures, shows your odds (e.g. 78%), the gap needed for 95%, and what a miss costs. 150 figures pile up in a 3D station: green made it, red missed. Log your last 5 rides and it switches to your own data.

## How we built it
Plain JavaScript + three.js, no backend. One quantity per simulated future makes odds instant for every slider position. Presets are shaped by published on-time figures (Caltrain, BART, WMATA).

## Tested and improved
- 10 simulation checks (matches exact normal CDF within 0.13%) and 11 browser checks.
- Retuned the bus preset after our own test showed it was more pessimistic than a published BRT study.
- Fixed 3D layout problems found in screenshots (hidden piles, overlapping card).

## Honest limits
Presets are not live data; prior academic work on transfer risk exists; crowding is not modelled.

## Built with
JavaScript, three.js, HTML/CSS, GitHub Pages. AI assistance: Claude (Anthropic) for code, research notes and copy; idea, direction and review by the team.

## Team roles
Solo: Shahariar — idea, direction, review. Claude — implementation and testing.
## What was built during the event
Everything in this repository was created Dec 10 2026 during the submission window.
