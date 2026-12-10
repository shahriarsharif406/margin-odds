# Stage 3 — Real problems (everyday friction) with evidence
| # | Problem | Who | Evidence | Gap |
|---|---|---|---|---|
| 1 | Missed bus/rail transfers; riders pad unknown extra time | daily commuters worldwide | Boston Globe on Nubian Station missed transfers; Blind thread (<5 min buffer, "what risk can you tolerate?"); Metafilter commute-buffer thread; Lemmy; Eurail forum | Apps give ONE ETA, not odds |
| 2 | Buses leaving early / running late both break transfers | riders | Star Tribune (bus left early); Boston Globe | A single ETA hides early departures |
| 3 | Transit agency apps confusing | visitors | sqlxpert BART app article; OnClarity reviews of Moovit/Transit | Not our focus |
| 4 | Waiting on the wrong side of the road | riders | App Store review of Transit | Needs live GPS |
| 5 | Tiny single-purpose tools win (open, do, close) | everyone | IndieHackers / Product Hunt "friction" threads | Supports small focused tool |
Chosen problem: #1/#2 (transfer risk). Judging fit: judges reward a live demo shown in ~90s and a simple project that works.
Prior art checked (NOT claiming "first"): academic RoMT (Liu & Miller, GTFS+APC), arXiv 2504.17479, Tampere thesis on bus-connection risk, FOSDEM'26 probabilistic directions, traines-source/stochastic-journey-strategies (needs GTFS + C++ build), Citymapper (single ETA). Gap = zero-setup, visual, personally-calibrated consumer tool.
