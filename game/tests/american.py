"""American English and US coins for families in the US, and no change for anyone else.
Run after `npm run build`: python3 -I tests/american.py <out-dir>"""
import sys, pathlib, asyncio, json, re
from playwright.async_api import async_playwright
DIST = (pathlib.Path(__file__).resolve().parent.parent / 'dist' / 'index.html').read_text()
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/american'); OUT.mkdir(parents=True, exist_ok=True)
BRITISH = re.compile(r"colour|\bmaths\b|\bgrey|metres?\b|litres?\b|\bfibre|\bcentre|neighbour|\bmould|travelling|vapour|aluminium|\btyre|\bsweets\b|see-saw|anticlockwise|ladybird|\bmum\b|\blicence|neutralise|₹|rupee|\bround the\b|(?<!welding )\btorch", re.I)
fails = []
def check(c, m):
    print(('ok · ' if c else 'FAIL · ') + m)
    if not c: fails.append(m)
READ = "(d => d.body.innerText + ' ' + [...d.querySelectorAll('[aria-label],[title],[placeholder]')].map(e => ['aria-label','title','placeholder'].map(a => e.getAttribute(a) || '').join(' ')).join(' '))"

async def setup(b, band, locale, zone, name='Grey'):
    ctx = await b.new_context(viewport={'width': 430, 'height': 900}, locale=locale, timezone_id=zone)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    # A line without a recording falls back to the device's voice, which the Android app does not have.
    await pg.add_init_script("if (window === window.top) { window.__unrecorded = []; const S = window.speechSynthesis; if (S) S.speak = u => { window.__unrecorded.push(u.text); u.onend?.(); }; }")
    await pg.route('https://curio.test/', lambda r: r.fulfill(body=DIST, content_type='text/html'))
    await pg.goto('https://curio.test/'); await pg.wait_for_selector('#pAdd')
    await pg.click('#pAdd'); await pg.fill('#npName', name); await pg.click(f'[data-band="{band}"]'); await pg.click('#npGo')
    if band != 'explorer':  # the picture cards about coins and hearts
        for s in ('#obNext', '#obNext', '#ruOk'): await pg.click(s)
    await pg.wait_for_selector('.hub3d'); await pg.wait_for_timeout(400); return ctx, pg, errs

async def leave(pg):
    if await pg.locator('.world-frame').count():
        await pg.evaluate("document.querySelector('#sheet [data-close]')?.click(); document.getElementById('wBack').click()"); await pg.wait_for_selector('.world-frame', state='detached')
    await pg.wait_for_selector('.hub3d')

async def enter(pg, lab):
    await leave(pg); await pg.evaluate("window.__shell.hub(); document.getElementById('hAll').click()"); await pg.wait_for_selector(f'.sheet [data-lab="{lab}"]')
    want = await pg.evaluate(f"document.querySelector('.sheet [data-lab=\"{lab}\"]').innerText")
    await pg.evaluate(f"document.querySelector('.sheet [data-lab=\"{lab}\"]').click()"); await pg.wait_for_selector('.world-frame', state='attached'); await pg.wait_for_timeout(2500)
    got = (await pg.inner_text('#wLab')).split(' ', 1)[-1].strip()
    if not got or got not in want: check(False, f'{lab}: opened "{got}" instead')

async def words(pg, frame=False):
    return await pg.evaluate(READ + ("(document.querySelector('.world-frame').contentDocument)" if frame else '(document)'))

async def american(b, band):
    ctx, pg, errs = await setup(b, band, 'en-US', 'America/Chicago')
    await pg.evaluate("document.getElementById('hAll').click()"); await pg.wait_for_selector('.sheet [data-lab]')
    labs = await pg.evaluate("[...new Set([...document.querySelectorAll('.sheet button[data-lab]')].map(b => b.dataset.lab))]")
    left = BRITISH.findall((await words(pg)).replace('Grey', '', 9)); check(not left, f'{band}: the island and lab list are American {left[:5]}')
    await pg.screenshot(path=str(OUT / f'us-{band}-labs.png'))
    for lab in labs:
        await enter(pg, lab); left = BRITISH.findall((await words(pg)).replace('Grey', '') + await words(pg, True))
        if left: check(False, f'{band}: {lab} still shows {sorted(set(left))[:5]}')
        if lab in ('colour', 'coins', 'share', 'seesaw', 'digest'): await pg.evaluate("document.querySelector('#sheet [data-close]')?.click()"); await pg.wait_for_timeout(300); await pg.screenshot(path=str(OUT / f'us-{band}-{lab}.png'))
    check(True, f'{band}: opened {len(labs)} labs')
    if band == 'explorer': silent = await pg.evaluate('window.__unrecorded'); check(not silent, f'explorer: every line the island says is recorded {silent[:5]}')
    name = await pg.evaluate("window.__shell.active().name"); await leave(pg); shown = await pg.evaluate("document.body.innerText")
    check(name == 'Grey' and 'Gray' not in shown, f'{band}: a child called Grey keeps their name')
    if band == 'tinkerer': await coins(pg, [7, 16, 10, 41, 15])
    check(not errs, f'{band}: no page errors {errs[:2]}'); await ctx.close()

async def coins(pg, targets):
    """Every US level is solved by hand with its fewest coins, and saved under the same field as the rupee levels."""
    pays = [(5, 1, 1), (10, 5, 1), (5, 5), (25, 10, 5, 1), (10, 5)]
    for i, (target, pay) in enumerate(zip(targets, pays)):
        await leave(pg); await pg.evaluate("i => { const sh = window.__shell; sh.storeWorldSave(sh.active().id, 'inventor2', JSON.stringify({ tab: 'coins', coinsDone: Object.fromEntries([...Array(i).keys()].map(k => [k, 1])) })); }", i)
        await enter(pg, 'coins'); await pg.evaluate("document.querySelector('#sheet [data-close]')?.click()")
        txt = await words(pg, True); check(f'{target}¢' in txt and 'cent coin' in txt and '₹' not in txt, f'coin level {i + 1} asks for {target}¢')
        f = pg.frame_locator('.world-frame')
        for c in pay: await f.locator(f'.coinb[data-v="{c}"]').click()
        await pg.wait_for_timeout(1200); s = await pg.evaluate("document.querySelector('.world-frame').contentWindow.localStorage.getItem('curio-inventor2-v1') || ''")
        check(str(i) in json.loads(s or '{}').get('coinsDone', {}), f'coin level {i + 1} is solved and saved')

async def british(b, locale, zone):
    ctx, pg, errs = await setup(b, 'tinkerer', locale, zone); await pg.evaluate("document.getElementById('hAll').click()"); await pg.wait_for_selector('.sheet [data-lab]')
    a = await words(pg); await enter(pg, 'coins'); c = await words(pg, True)
    check('olour' in a and '₹7' in c and '¢' not in c, f'{locale} in {zone}: unchanged'); await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        if len(sys.argv) > 2: await american(b, sys.argv[2])
        else:
            for band in ('explorer', 'tinkerer', 'inventor'): await american(b, band)
        if len(sys.argv) < 3 or sys.argv[2] == 'tinkerer':
            for l, z in [('en-US', 'Asia/Kolkata'), ('en-GB', 'Europe/London'), ('en-GB', 'America/New_York')]: await british(b, l, z)
        await b.close()
    print('\n' + ('FAILED: ' + '; '.join(fails) if fails else 'american: all ok')); sys.exit(1 if fails else 0)
asyncio.run(main())
