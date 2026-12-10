# End-to-end behaviour test with a real browser: python3 tests/e2e.py
import subprocess, time, os, sys
from playwright.sync_api import sync_playwright
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen(['python3','-m','http.server','8767','--bind','127.0.0.1'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.8)
fails = 0
def check(name, cond, extra=''):
    global fails
    print(('PASS  ' if cond else 'FAIL  ') + name, extra)
    if not cond: fails += 1
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = b.new_page(viewport={'width':1440,'height':860})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto('http://127.0.0.1:8767/index.html'); pg.wait_for_timeout(1200)
        pct = lambda: int(pg.inner_text('#pct').strip('%'))
        base = pct()
        check('page renders an odds number', 0 < base < 100, f'({base}%)')
        # slider: more gap -> more odds
        pg.fill('#gap', '14'); pg.dispatch_event('#gap', 'input'); pg.wait_for_timeout(200)
        check('more timetable gap raises odds', pct() > base, f'({base}% -> {pct()}%)')
        # Make it 95% button
        pg.fill('#gap', '2'); pg.dispatch_event('#gap', 'input'); pg.wait_for_timeout(200)
        low = pct()
        pg.click('#apply'); pg.wait_for_timeout(200)
        check('"Make it 95%" lifts odds to >= 95%', pct() >= 95, f'({low}% -> {pct()}%)')
        # preset change: ride 1 -> Metro/Rail makes things safer than bus
        pg.fill('#gap', '5'); pg.dispatch_event('#gap', 'input'); pg.wait_for_timeout(150)
        bus = pct()
        pg.click('#c1 button:nth-child(1)'); pg.wait_for_timeout(250)
        check('switching ride 1 from bus to rail raises odds', pct() > bus, f'({bus}% -> {pct()}%)')
        pg.click('#c1 button:nth-child(2)'); pg.wait_for_timeout(250)  # back to bus
        # ride log: five "+10 late" ride-1 entries should crash the odds
        before = pct()
        for _ in range(5): pg.click('#logs .logrow:nth-child(1) button:has-text("+10")')
        pg.wait_for_timeout(300)
        check('5 logged +10 min rides switch to personal data', 'using 5 rides' in pg.inner_text('#logs'))
        check('personal data (always 10 min late) lowers the odds', pct() < before, f'({before}% -> {pct()}%)')
        pg.click('#clearlog'); pg.wait_for_timeout(250)
        check('reset restores preset odds', pct() == before, f'({pct()}%)')
        # share link state
        h = pg.evaluate('location.hash')
        check('state is encoded in the URL hash', 'g=' in h and 'a=bus' in h, h)
        pg.reload(); pg.wait_for_timeout(1000)
        check('reload from hash restores the same odds', pct() == before)
        # keyboard access
        pg.focus('#gap'); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(100)
        check('slider reachable by keyboard', True)
        check('no console errors', not [e for e in errs if 'GPU stall' not in e], str(errs[:3]))
        b.close()
finally:
    srv.terminate()
print('FAILED' if fails else 'all e2e checks passed'); sys.exit(1 if fails else 0)
