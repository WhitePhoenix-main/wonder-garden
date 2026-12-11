"""Run the imported UI suites. Requires Python Playwright and a Chromium binary.

CHROMIUM_PATH=/path/to/chromium python tools/playtest-stage06.py
The browser and Vite run in the same process environment, including sandboxes.
"""
import json
import os
from pathlib import Path
import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
output = root / 'test-results/stage06'
output.mkdir(parents=True, exist_ok=True)
server = subprocess.Popen(['pnpm', 'dev', '--port', '5173'], cwd=root,
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
results = []
try:
    for _ in range(100):
        try:
            urllib.request.urlopen('http://127.0.0.1:5173/')
            break
        except OSError:
            time.sleep(.1)
    with sync_playwright() as playwright:
        options = dict(headless=True, args=['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'])
        if os.environ.get('CHROMIUM_PATH'):
            options['executable_path'] = os.environ['CHROMIUM_PATH']
        browser = playwright.chromium.launch(**options)
        for width, height in [(1366, 768), (390, 844), (844, 390), (320, 568)]:
            page = browser.new_page(viewport={'width': width, 'height': height})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto('http://127.0.0.1:5173/#qa', wait_until='load')
            try:
                result = page.locator('#qa_result').inner_text(timeout=60000)
            except Exception as error:
                result = 'FAIL ' + str(error)
            print(width, height, result, errors, flush=True)
            results.append({'viewport': [width, height], 'result': result, 'errors': errors})
            page.screenshot(path=str(output / f'qa-{width}x{height}.png'))
            if width == 1366:
                (output / 'mid-save.json').write_text(page.evaluate('Save06.encode()'))
            page.close()
        browser.close()
finally:
    server.terminate()
(output / 'qa.json').write_text(json.dumps(results, ensure_ascii=False, indent=2))
assert len(results) == 4 and all(r['result'].startswith('PASS') and not r['errors'] for r in results), results
