"""App Store screenshots for Curio Island: iPhone 6.9" (1320x2868) and iPad 13" (2752x2064 landscape).
Run after `npm run build`: python3 -I scripts/store_screenshots.py <out-dir> iphone,ipad   (Play: a-phone,a-tab7,a-tab10)
Add `picks` as a third argument to take only the eight store scenes, already named for the store folders.
Add `us` as well for the American set (American English, US coins and dollar prices).
Add `noto=<path to NotoColorEmoji.ttf>` to draw Android's emoji on a Mac (the font: github.com/googlefonts/noto-emoji, 2D/fonts).
Then copy them into app/store/screenshots-ios/{iphone,ipad}/ (see the README there). On iOS "All workshops" shows the free
version, with its locks, and `iap-review` is Parent Corner with the trial and the unlock."""
import sys, pathlib, asyncio, json
from playwright.async_api import async_playwright
DIST = (pathlib.Path(__file__).resolve().parent.parent / 'dist' / 'index.html').read_text()
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
DEV = {'iphone': (440, 956, 3), 'ipad': (1376, 1032, 2),
       # Play: phone 1080x1920, 7" tablet 1920x1200, 10" tablet 2560x1600 (landscape, the way the labs play best)
       'a-phone': (540, 960, 2), 'a-tab7': (960, 600, 2), 'a-tab10': (1280, 800, 2)}

PICKS = {'hub': '01-hub', 'forge': '02-forge', 'colour': '03-colour', 'body': '04-body', 'launch': '05-launch', 'mirror': '06-mirror', 'fizz': '07-fizz', 'all': '08-all', 'iap-review': 'iap-review'}
ONLY = PICKS if 'picks' in sys.argv[3:] else None
US = 'us' in sys.argv[3:]
PLACE = {'locale': 'en-US', 'timezone_id': 'America/New_York'} if US else {'locale': 'en-GB', 'timezone_id': 'Asia/Kolkata'}
NOTO = next((a[5:] for a in sys.argv[3:] if a.startswith('noto=')), None)
if NOTO: DIST = DIST.replace('system-ui', 'NotoShot,system-ui')
NOTO_JS = """(() => { const f = new FontFace('NotoShot', 'url(https://curio.test/noto.ttf)', { unicodeRange: 'U+200D,U+20E3,U+2139,U+231A-23FF,U+2600-27BF,U+2B00-2BFF,U+FE0F,U+1F000-1FAFF' }); document.fonts.add(f); f.load(); })()"""
PRICE = '$4.99' if US else '₹149'

async def profile(pg, band, name):
    await pg.click('#pAdd'); await pg.fill('#npName', name); await pg.click(f'[data-band="{band}"]'); await pg.click('#npGo')
    if await pg.locator('#obSkip').count(): await pg.click('#obSkip')  # first Tinkerer or Inventor
    await pg.wait_for_selector('.hub3d')

async def gate(pg):
    """Answer the grown-up check in front of Parent Corner."""
    a, b = (await pg.inner_text('.gate-q')).split('=')[0].split('×')
    W = {w: i for i, w in enumerate(['zero','one','two','three','four','five','six','seven','eight','nine'])}
    T = {w: i * 10 for i, w in enumerate(['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']) if w}
    tens, *ones = a.strip().split('-')
    await pg.fill('#gIn', str((T[tens] + (W[ones[0]] if ones else 0)) * W[b.strip()])); await pg.click('#gOk'); await pg.wait_for_selector('#pcSound')

async def seed(pg, daily='circuit', owned=True):
    await pg.evaluate("""((daily, owned) => { const sh = window.__shell, p = sh.active();
      p.ex = ['colour','forge','react','launch','light','circuit','mach','balance','graph','nets','genes','body','eco','matter','fraction','sound','cell','moon','area','decimal','pythag','ph','filter','angle','atom','kitchen','mirror','coord','pea','chain','groups','ladoo','symmetry','water','magnet','life','senses','plants','materials','shapes','forces','coins','fizz','seesaw','bulb','scales','baby','pond','share','clock','pattern','daynight','mix','states','float','count','home'];
      p.coins = 1240; sh.S.adFree = owned; p.daily = { day: new Date().toISOString().slice(0,10), lab: daily, done: false };
      if (p.band === 'inventor') sh.storeWorldSave(p.id, 'inventor', JSON.stringify({ launchStars: {0:3,1:3,2:2}, balSolved: {0:1,1:1,2:1,3:1}, circDone: {0:1,1:1}, graphStars: {0:3,1:2}, geneDone: {0:1}, netsDone: {0:1,1:1}, lightStars: {0:3} }));
      if (p.band === 'inventor') sh.storeWorldSave(p.id, 'inventor2', JSON.stringify({ fractionDone: {0:1,1:1}, phDone: {0:1}, moonDone: {0:1,1:1} }));
      if (p.band === 'inventor') sh.storeWorldSave(p.id, 'colour', JSON.stringify({ found: [] }));
      if (p.band === 'explorer') sh.storeWorldSave(p.id, 'explorer', JSON.stringify({ fizzDone: {0:1,1:1}, seesawDone: {0:1}, countDone: {0:1,1:1,2:1} }));
      if (p.band === 'tinkerer') sh.storeWorldSave(p.id, 'tinkerer', JSON.stringify({ atomDone: {0:1,1:1}, mirrorStars: {0:3} }));
      sh.hub(); })(""" + f"{json.dumps(daily)}, {json.dumps(owned)})")
    await pg.wait_for_timeout(1500)

async def lab(pg, lab, show_ms=None, before=None):
    await pg.evaluate("document.getElementById('hAll').click()"); await pg.wait_for_selector(f'.sheet [data-lab="{lab}"]')
    await pg.click(f'.sheet [data-lab="{lab}"]'); await pg.wait_for_timeout(3500)
    await pg.evaluate("(() => { const w = document.getElementById('sheet'); if (!w.hidden) w.querySelector('[data-close]')?.click(); })()")
    if before: await pg.evaluate(before)
    if show_ms:
        await pg.evaluate(f"(() => {{ const w = document.querySelector('.world-frame').contentWindow, g = w.__curio && w.__curio[{json.dumps(lab)}]; if (g && g.show) g.show(); }})()")
        await pg.wait_for_timeout(show_ms)
    else: await pg.wait_for_timeout(800)

async def back(pg):
    await pg.evaluate("document.getElementById('wBack').click()"); await pg.wait_for_selector('.hub3d'); await pg.wait_for_timeout(500)

async def run(b, dev):
    w, h, s = DEV[dev]
    pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=s, has_touch=True, **PLACE)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script("window.__CURIO_PLATFORM = 'android'; window.__CURIO_ADS = false; window.__CURIO_LOCKS = false;" if dev.startswith('a-') else "window.__CURIO_PLATFORM = 'ios'; window.__CURIO_ADS = false; window.__CURIO_LOCKS = true; window.__CURIO_CODES = false; window.__CURIO_OFFER_CODES = true;")
    await pg.route('https://curio.test/', lambda r: r.fulfill(body=DIST, content_type='text/html'))
    if NOTO:
        await pg.route('https://curio.test/noto.ttf', lambda r: r.fulfill(path=NOTO, content_type='font/ttf', headers={'Access-Control-Allow-Origin': '*'}))
        await pg.add_init_script(NOTO_JS)
    await pg.goto('https://curio.test/'); await pg.wait_for_selector('#pAdd')
    ios = not dev.startswith('a-'); want = lambda n: not ONLY or n in ONLY
    async def shot(n):
        if want(n): await pg.screenshot(path=str(OUT / f'{dev}-{PICKS[n] if ONLY else n}.png'), timeout=120000)
    # iOS: the store scenes are the free version (all eight use free labs); the full set is unlocked, to reach every lab.
    owned = not (ios and ONLY)
    await profile(pg, 'inventor', 'Alex'); await seed(pg, 'launch' if ios else 'circuit', owned); await shot('hub')
    if ios: await pg.evaluate(f"window.curioNative.receive({{ t: 'adFree', value: false, price: '{PRICE}' }})"); await pg.evaluate("window.__shell.hub()"); await pg.wait_for_timeout(500)
    await pg.evaluate("document.getElementById('hAll').click()"); await pg.wait_for_timeout(700)
    if ONLY: await pg.evaluate("(() => { const c = document.querySelector('.sheet [data-lab=\"launch\"]'); let n = c; while (n && !n.previousElementSibling) n = n.parentElement; const h = c.parentElement.previousElementSibling || n; h.scrollIntoView({ block: 'start' }); })()"); await pg.wait_for_timeout(300)  # start at Physics: no 'coming soon' cards there
    await shot('all'); await pg.evaluate("document.querySelector('#sheet [data-close]').click()")
    if dev == 'iphone':
        await pg.click('#hParent'); await gate(pg)
        await pg.evaluate("document.getElementById('pcTrial').closest('section').scrollIntoView({ block: 'start' })"); await pg.wait_for_timeout(500); await shot('iap-review')
        await pg.evaluate("document.querySelector('#sheet [data-close]').click()")
    if owned: await pg.evaluate("window.curioNative.receive({ t: 'adFree', value: true })")
    for name, ms in [('forge', 6500), ('launch', 1500), ('circuit', 2200), ('light', 2000), ('body', None), ('genes', None)]:
        if not want(name): continue
        await lab(pg, name, ms); await shot(name); await back(pg)
    await lab(pg, 'colour'); await shot('colour'); await back(pg)
    if want('fraction'): await lab(pg, 'fraction'); await shot('fraction'); await back(pg)
    if want('moon'): await lab(pg, 'moon'); await shot('moon'); await back(pg)
    await pg.evaluate("document.getElementById('hWho').click()")
    await pg.wait_for_selector('#pAdd'); await profile(pg, 'explorer', 'Sam'); await seed(pg, owned=owned); await shot('hub-explorer')
    for name in ['fizz', 'seesaw', 'baby', 'count']:
        if not want(name): continue
        await lab(pg, name); await shot(name); await back(pg)
    await pg.evaluate("document.getElementById('hWho').click()"); await pg.wait_for_selector('#pAdd')
    await profile(pg, 'tinkerer', 'Jamie'); await seed(pg, owned=owned); await shot('hub-tinkerer')
    for name, ms in [('atom', None), ('mirror', 1800), ('coord', None), ('coins', None)]:
        if not want(name): continue
        await lab(pg, name, ms); await shot(name); await back(pg)
    print(dev, 'errors:', errs[:3]); await pg.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for dev in (sys.argv[2] if len(sys.argv) > 2 else 'iphone,ipad').split(','): await run(b, dev)
        await b.close()
asyncio.run(main())
