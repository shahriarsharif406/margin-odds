# Screenshot harness: python3 tests/shot.py <out.png> <width> <height> [hash]
import sys, asyncio, subprocess, time, os
from playwright.sync_api import sync_playwright
out, w, h = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
hsh = sys.argv[4] if len(sys.argv) > 4 else ''
srv = subprocess.Popen(['python3','-m','http.server','8765','--bind','127.0.0.1'], cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = b.new_page(viewport={'width':w,'height':h})
        logs=[]
        pg.on('console', lambda m: logs.append(m.type+': '+m.text))
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
        pg.goto('http://127.0.0.1:8765/index.html?shot=1'+hsh)
        pg.wait_for_timeout(1500)
        pg.evaluate("window.__margin.sceneApi && (window.__margin.sceneApi.freeze(), window.__margin.sceneApi.renderAt(5))")
        pg.screenshot(path=out)
        print('\n'.join(logs[:15]) or 'no console output')
        b.close()
finally:
    srv.terminate()
