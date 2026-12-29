"""With the phone's keyboard open, the grown-up question, its answer box and its buttons all stay on screen.
The Android app shrinks the page to the space above the keyboard (KeyboardAvoidingView in app/App.tsx); this checks the page at those sizes.
Run: python3 -I tests/keyboard.py [out-dir]   (after `npm run build`)."""
import sys, pathlib, asyncio
from playwright.async_api import async_playwright
HERE = pathlib.Path(__file__).resolve().parent
DIST = (HERE.parent / 'dist' / 'index.html').read_text()
APP = (HERE.parent.parent / 'app' / 'App.tsx').read_text()
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/curio-keyboard'); OUT.mkdir(parents=True, exist_ok=True)
fails = []
def check(c, m):
    print(('ok · ' if c else 'FAIL · ') + m)
    if not c: fails.append(m)

# (name, full screen, what the keyboard leaves)
SIZES = [('phone', (411, 850), (411, 540)), ('small phone', (320, 568), (320, 300)), ('phone sideways', (800, 380), (800, 160)), ('small phone sideways', (568, 320), (568, 130)), ('tablet sideways', (1280, 800), (1280, 420))]
SEEN = """sel => { const e = document.querySelector(sel), r = e.getBoundingClientRect(); if (!r.width || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) return false;
  return [[r.left + 4, r.top + r.height / 2], [r.right - 4, r.top + r.height / 2], [r.left + r.width / 2, r.top + 3], [r.left + r.width / 2, r.bottom - 3]].every(([x, y]) => { const h = document.elementFromPoint(x, y); return h && (h === e || e.contains(h)); }); }"""

async def one(b, lang, name, full, left):
    pg = await b.new_page(viewport={'width': full[0], 'height': full[1]}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('https://curio.test/', lambda r: r.fulfill(body=DIST, content_type='text/html'))
    await pg.goto('https://curio.test/'); await pg.wait_for_selector('#pAdd')
    if lang == 'hi': await pg.click('#pLang')
    await pg.evaluate("Math.random = () => 0.83") # seventy-seven × eight: as long as the question gets
    await pg.click('#pTell'); await pg.wait_for_selector('#gIn'); await pg.wait_for_timeout(100)
    await pg.set_viewport_size({'width': left[0], 'height': left[1]}); await pg.wait_for_timeout(200)
    for sel, what in (('.gate-q', 'question'), ('#gIn', 'answer box'), ('#gOk', 'OK'), ('.sheet [data-close]', 'Cancel')):
        check(await pg.evaluate(SEEN, sel), f'{lang} {name}: {what} is in view above the keyboard')
    await pg.screenshot(path=str(OUT / f'{lang}-{name.replace(" ", "-")}.png'))
    await pg.fill('#gIn', '1'); await pg.click('#gOk')
    check(await pg.evaluate("!document.getElementById('gErr').hidden && !document.getElementById('sheet').hidden"), f'{lang} {name}: a wrong answer says so')
    check(not errs, f'{lang} {name}: no page errors {errs}'); await pg.close()

async def main():
    check('<KeyboardAvoidingView' in APP and "enabled={Platform.OS === 'android'}" in APP, 'the Android app makes room for the keyboard')
    check('<GameView' in APP.split('<KeyboardAvoidingView')[1].split('</KeyboardAvoidingView>')[0] and '<B adOn' in APP.split('</KeyboardAvoidingView>')[1], 'the ad banner stays under the keyboard, not above it')
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        await asyncio.gather(*(one(b, lang, *size) for lang in ('en', 'hi') for size in SIZES))
        await b.close()
    print(f'\n{len(fails)} failed' if fails else '\nall ok'); sys.exit(1 if fails else 0)
asyncio.run(main())
