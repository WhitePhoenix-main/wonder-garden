"""Exercise the built game, saves, real controls, and responsive screens.

Run pnpm build first, then CHROMIUM_PATH=/path/to/chromium python tools/playtest-stage06-production.py.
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
key = 'wonder-garden.save.v1'
server = subprocess.Popen(['pnpm', 'preview', '--port', '4173'], cwd=root,
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
checks = []
errors = []
failed_requests = []

def state(page):
    return page.evaluate('JSON.parse(Save06.encode())')

def tap(page, action, attribute='act'):
    page.locator(f'[data-{attribute}="{action}"]:visible').first.click()

def preload(context, snapshot):
    context.add_init_script('''const key="wonder-garden.save.v1";
      if(!localStorage.getItem(key)) {
        const s=''' + json.dumps(snapshot) + ''';
        if(s.passive)s.passive.checkpoint=Date.now();
        localStorage.setItem(key,JSON.stringify(s));
      }
      localStorage.setItem('wg06.garden.v1','prototype preserved');''')

def observe(page):
    page.set_default_timeout(10000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda response: failed_requests.append(response.url) if response.status >= 400 else None)

try:
    for _ in range(100):
        try:
            urllib.request.urlopen('http://127.0.0.1:4173/')
            break
        except OSError:
            time.sleep(.1)
    with sync_playwright() as playwright:
        options = dict(headless=True, args=['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'])
        if os.environ.get('CHROMIUM_PATH'):
            options['executable_path'] = os.environ['CHROMIUM_PATH']
        browser = playwright.chromium.launch(**options)
        for width, height in [(1366, 768), (390, 844), (844, 390)]:
            context = browser.new_context(viewport={'width': width, 'height': height})
            page = context.new_page()
            observe(page)
            page.goto('http://127.0.0.1:4173/#qa')
            page.wait_for_function('!!window.Save06')
            initial = state(page)
            assert initial['coins'] == 20 and initial['seeds']['radish'] == 2
            assert page.locator('[data-act="series"]').count() == 0
            assert page.locator('#qa_result').count() == 0
            assert page.evaluate('typeof window.WG') == 'undefined'
            tap(page, 'home')
            tap(page, 'plot/12')
            assert state(page)['seeds']['radish'] == 1
            page.wait_for_function('JSON.parse(Save06.encode()).plots[12].plant.readySince !== null', timeout=15000)
            tap(page, 'plot/12')
            assert len(state(page)['basket']) > 0
            tap(page, 'toSale')
            tap(page, 'item:radish', 'tg')
            tap(page, 'trade', 'tg')
            sold = state(page)
            assert sold['sold'] and sold['coins'] > 20
            page.reload()
            page.wait_for_function('!!window.Save06')
            assert state(page)['coins'] == sold['coins']
            assert state(page)['seeds'] == sold['seeds']
            checks.append(f'{width}x{height}: production start, tutorial, plant, grow, harvest, sell, reload, no demo')
            print(checks[-1], flush=True)
            context.close()

        fixture = json.loads((root / 'tests/fixtures/stage06-mid.json').read_text())
        for width, height in [(1366, 768), (390, 844), (844, 390), (320, 568)]:
            context = browser.new_context(viewport={'width': width, 'height': height})
            preload(context, fixture)
            page = context.new_page()
            observe(page)
            page.goto('http://127.0.0.1:4173/')
            page.wait_for_function('!!window.Save06')
            assert state(page)['coins'] == fixture['coins']
            tap(page, 'home')
            page.locator('.wg6-canvas').wait_for()
            page.wait_for_timeout(800)
            page.screenshot(path=str(output / f'garden-{width}x{height}.png'))
            assert page.locator('.bed').count() == 16
            labels = page.locator('.m6-labels')
            assert labels.get_attribute('aria-pressed') == 'false'
            tap(page, 'switch/indicators')
            assert page.locator('.lv6:visible').count() == sum(p['open'] for p in fixture['plots'][:16])
            page.reload()
            page.wait_for_function('!!window.Save06')
            tap(page, 'home')
            assert labels.get_attribute('aria-pressed') == 'true'
            tap(page, 'switch/indicators')
            assert labels.get_attribute('aria-pressed') == 'false'
            for route in ['book', 'bag', 'genetics', 'market', 'nursery', 'dev', 'medals', 'decor', 'settings']:
                tap(page, 'nav/more')
                if route in ['book', 'bag', 'genetics']:
                    tap(page, 'nav/' + route)
                else:
                    tap(page, 'go/' + route)
                assert page.locator('#stage').get_attribute('data-route') == route
                assert 'undefined' not in page.locator('#main').inner_text()
                if route in ['book', 'bag', 'genetics', 'market', 'nursery', 'dev']:
                    page.screenshot(path=str(output / f'{route}-{width}x{height}.png'))
                if route == 'bag':
                    page.locator('[data-bag="item"]:visible').nth(2).click()
                    tap(page, 'loupe', 'bag')
                    tap(page, 'step3', 'm6')
                    assert page.locator('.m6-window .p6-strawberry').is_visible()
                    page.screenshot(path=str(output / f'loupe-{width}x{height}.png'))
                    tap(page, 'choose', 'm6')
                    assert page.locator('.m6-window').count() == 0
                if route == 'dev':
                    assert page.locator('.tree24 .gem24:visible').count() == 9
                if route == 'medals':
                    assert page.locator('.journal25 .choice25:visible').count() == 5
                if route == 'book':
                    page.locator('#finder').fill('неттакогорастения')
                    assert page.get_by_text('Ничего не найдено').is_visible()
                    tap(page, 'bfreset')
                    tap(page, 'bookTab/matrix')
                    targets = page.locator('.stamp').evaluate_all('(nodes)=>nodes.map(n=>({w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height}))')
                    assert len(targets) == 60 and all(t['w'] >= 44 and t['h'] >= 44 for t in targets)
            assert page.evaluate("localStorage.getItem('wg06.garden.v1')") == 'prototype preserved'
            checks.append(f'{width}x{height}: 06.23 save, 16 beds, labels, loupe, nine routes, tree, journal, empty search')
            print(checks[-1], flush=True)
            context.close()

        context = browser.new_context()
        old = json.loads((root / 'tests/fixtures/alpha05.json').read_text())
        preload(context, old)
        first = context.new_page()
        observe(first)
        first.goto('http://127.0.0.1:4173/')
        first.wait_for_function('!!window.Save06')
        assert state(first)['schemaVersion'] == 16
        second = context.new_page()
        observe(second)
        second.goto('http://127.0.0.1:4173/')
        first.wait_for_function("Save06.status()==='otherTab'")
        assert not first.evaluate('Save06.canPlay()')
        checks.append('Alpha 05 migration and real cross-tab conflict protection')
        context.close()
        browser.close()
finally:
    server.terminate()
    (output / 'production.json').write_text(json.dumps({'checks':checks,'errors':errors,'failedRequests':failed_requests}, ensure_ascii=False, indent=2))
assert not errors and not failed_requests, (errors, failed_requests)
print('PASS', len(checks), 'production scenarios; no browser errors or failed assets')
