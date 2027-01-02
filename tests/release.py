"""Smoke-test the two built ZIPs locally using Playwright and Chromium."""
import http.server
import os
import shutil
import sys
import tempfile
import threading
from functools import partial
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

archives = Path(sys.argv[1] if len(sys.argv) > 1 else 'dist')
sdk = """
window.events = [];
window.languages = [];
window.hooks = {};
window.YaGames = {init: async () => ({
    environment: {i18n: {get lang() { languages.push(events.length); return 'en'; }}},
    features: {
        LoadingAPI: { ready() { events.push('ready'); } },
        GameplayAPI: { start() { events.push('start'); }, stop() { events.push('stop'); } },
    },
    on: (key, handler) => hooks[key] = handler
})};
"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_panels(page):
    for width, height in [(320, 568), (390, 844), (768, 1024), (1024, 768)]:
        page.set_viewport_size(dict(width=width, height=height))
        for flow in ['settings closePanel', 'ranking openStats backToRanking closePanel',
                     'tasks questTab challengeTab dailyTab closeTasks', 'achievements closeTasks',
                     'shop ownedTab shopTab shopClose', 'special closePanel']:
            for button in flow.split():
                page.click('#' + button)
            assert not page.locator('#preferences').is_visible(), (flow, width, height)
        page.click('#levels')
        assert page.locator('#nodes button:enabled').count() == 1
        for chapter in ['nodes', 'jungleNodes']:
            assert page.locator('#' + chapter + ' button[data-tool]').count() == 6
        page.click('#back')
        print(width, height, 'menu flows passed')


def check_photo(page):
    # This profile lives only in the temporary browser context.
    page.evaluate("""async () => {
        const s=await import('./src/core/storage.js');
        for (let i=1;i<=10;i++) s.completeLevel(i);
        s.updatePet({type:'create',look:{name:'Плюша',color:1,shape:2,hair:5,eyes:1}});
        s.updatePet({type:'wizard'});
        if (!s.updatePet({type:'decor',key:'honeySofa'}) ||
            !s.updatePet({type:'layout',index:0,room:{wall:0,floor:0,pieces:{honeySofa:{x:40,y:50}}}})) {
            throw new Error('Could not furnish the photo room');
        }
    }""")
    page.reload()
    if page.locator('#closeTasks').is_visible():
        page.click('#closeTasks')
    page.click('#petLink')
    if page.locator('#petLesson [data-action=skip]').is_visible():
        page.click('#petLesson [data-action=skip]')
    # Browse through a purchased outfit and return in both directions.
    page.click('#petDock [data-panel=shop]')
    page.click('#petSheet [data-tab=sets]')
    page.click('#petSheet [data-action=knight]')
    page.click('#petNext')
    page.wait_for_selector('#petActor image[href*="wizard-hat"]', state='attached')
    assert page.text_content('#petSheet [data-action=buy]') == 'Надеть'
    page.click('#petNext')
    page.wait_for_selector('#petActor image[href*="donut-hat"]', state='attached')
    page.click('#petPrev')
    page.click('#petSheet [data-action=close]')
    page.click('#petSheet [data-action=close]')
    page.click('#petCamera')
    page.click('#photoCancel')
    assert not page.locator('#petPhoto').is_visible()
    page.click('#petCamera')
    page.click('#photoYes')
    page.wait_for_selector('#selfie')
    with page.expect_download() as save:
        page.click('#photoYes')
    header = save.value.path().read_bytes()[:24]
    assert header[1:4] == b'PNG' and int.from_bytes(header[16:20], 'big') == 1080
    assert int.from_bytes(header[20:24], 'big') == 1350
    page.click('#photoCancel')
    assert page.locator('#petActor image[href*="wizard-hat"]').count() == 1


def check_archive(browser, base, name):
    page = browser.new_page(viewport=dict(width=360, height=710), has_touch=True)
    page.set_default_timeout(10000)
    issues = []
    page.on('pageerror', lambda error: issues.append(str(error)))
    page.on('response', lambda r: issues.append(r.url) if r.status >= 400 else None)
    if name == 'Yandex':
        page.route('**/sdk.js', lambda route: route.fulfill(content_type='text/javascript', body=sdk))
    page.goto(base + name + '/')
    page.wait_for_function('document.querySelector("#nodes").children.length === 27')
    page.evaluate("""async () => {
        window.run = (await import('./src/core/state.js')).session;
        await (await import('./src/play/checkpoint.js')).pendingCheckpoint();
    }""")
    if page.locator('#closeTasks').is_visible():
        page.click('#closeTasks')
    if name == 'Yandex':
        page.wait_for_function("events.includes('ready')")
        assert page.evaluate('languages') == [0]
        assert page.locator('html').get_attribute('lang') == 'ru'
    else:
        check_panels(page)
        page.set_viewport_size(dict(width=360, height=710))
    page.click('#infinite')
    page.wait_for_function('run.current && !run.paused')
    page.touchscreen.tap(150, 263)
    page.wait_for_function('run.shots === 1')
    if name == 'Yandex':
        before = page.evaluate('hooks.game_api_pause(); run.elapsed')
        page.wait_for_timeout(280)
        assert page.evaluate('document.body.inert && run.elapsed') == before
        page.evaluate('hooks.game_api_resume()')
        page.wait_for_function('t => run.elapsed > t', arg=before)
    page.click('#pause')
    if name == 'Yandex':
        page.wait_for_function("events.at(-1) === 'stop'")
        page.evaluate('hooks.game_api_pause(); hooks.game_api_resume()')
        assert page.evaluate('run.paused')
    page.click('#resume')
    if name == 'Yandex':
        page.wait_for_function("events.at(-1) === 'start'")
    page.click('#pause')
    if name == 'Yandex':
        page.wait_for_function("events.at(-1) === 'stop'")
        assert page.evaluate('events') == ['ready', 'start', 'stop', 'start', 'stop']
    page.reload()
    page.click('#continueRun')
    page.wait_for_selector('#pause')
    assert page.evaluate("import('./src/core/state.js').then(m => m.session.shots)") == 1
    if name == 'Web':
        check_photo(page)
    assert not issues, issues
    print(name, 'restored after reload, no script or HTTP errors')
    page.close()


with tempfile.TemporaryDirectory() as directory, sync_playwright() as playwright:
    http.server.ThreadingHTTPServer.request_queue_size = 128
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=directory))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        chromium = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
        for target in ['Web', 'Yandex']:
            with ZipFile(archives / ('JellyMerge-' + target + '.zip')) as archive:
                archive.extractall(Path(directory) / target)
            check_archive(chromium, 'http://127.0.0.1:%d/' % server.server_port, target)
        chromium.close()
    finally:
        server.shutdown()
        server.server_close()
