"""Phone and tablet checks: local-time days, no needless pings, new-player form, labels after a language switch,
Hindi signs, and controls that stay visible in landscape. Run: python3 -I tests/devices.py   (after `npm run build`)."""
import sys, pathlib, asyncio
from playwright.async_api import async_playwright
DIST = (pathlib.Path(__file__).resolve().parent.parent / 'dist' / 'index.html').read_text()
IOS = "window.__CURIO_LOCKS = true; window.__CURIO_PLATFORM = 'ios'; window.__CURIO_ADS = false;"
fails = []
def check(c, m):
    print(('ok · ' if c else 'FAIL · ') + m, flush=True)
    if not c: fails.append(m)
CLOSE = "document.querySelector('#sheet:not([hidden]) [data-close]')?.click()"
FRAME = "document.querySelector('.world-frame').contentDocument"

async def page(b, w, h, tz=None, init='', clock=None):
    c = await b.new_context(viewport={'width': w, 'height': h}, **({'timezone_id': tz} if tz else {})); pg = await c.new_page(); pg.set_default_timeout(15000)
    pg.pings = []; pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    if init: await pg.add_init_script(init)
    async def route(r):
        if r.request.url.startswith('https://curio.test/'): await r.fulfill(body=DIST, content_type='text/html')
        else: pg.pings.append(r.request.url); await r.fulfill(body='ok')
    await pg.route('**/*', route)
    if clock: await pg.clock.install(time=clock)
    await pg.goto('https://curio.test/')
    if clock: await pg.clock.fast_forward(1500)
    return pg

async def play(pg, band):
    await pg.click('#pAdd'); await pg.click(f'[data-band="{band}"]'); await pg.click('#npGo')
    if band != 'explorer':
        for s in ('#obNext', '#obNext', '#ruOk'): await pg.click(s)
    await pg.wait_for_selector('.hub3d')

async def lab(pg, name, wait=1500):
    if await pg.locator('.world-frame').count(): await pg.evaluate("document.getElementById('wBack').click()"); await pg.wait_for_selector('.hub3d')
    await pg.evaluate(CLOSE + ";window.__shell.hub()"); await pg.click('#hAll', force=True); await pg.click(f'.sheet [data-lab="{name}"]')
    await pg.wait_for_selector('.world-frame'); await pg.wait_for_function(f"{FRAME}?.querySelector('.dock,#ctrl,#top')"); await pg.wait_for_timeout(wait); await pg.evaluate(CLOSE)

async def days(b):
    # The daily chest follows the child's own calendar day, not London's.
    for tz, t1, t2, t3 in (('America/Los_Angeles', '2026-12-26T15:30:00-08:00', '2026-12-26T16:10:00-08:00', '2026-12-27T00:05:00-08:00'), ('Asia/Kolkata', '2026-12-26T00:10:00+05:30', '2026-12-26T06:00:00+05:30', '2026-12-27T00:05:00+05:30')):
        pg = await page(b, 402, 778, tz, IOS, t1); await play(pg, 'explorer')
        ready = lambda: pg.evaluate("document.getElementById('hChest').classList.contains('ready')")
        check(await ready(), f'{tz}: chest is ready on the first day')
        await pg.evaluate("document.getElementById('hChest').click()"); await pg.clock.fast_forward(1500); await pg.evaluate("document.getElementById('chGo').click()"); await pg.clock.fast_forward(1500)
        await pg.evaluate(CLOSE + ";window.__shell.hub()"); check(not await ready(), f'{tz}: chest is used once opened')
        pg.pings.clear()
        for _ in range(10): await pg.clock.fast_forward(20000)
        check(not pg.pings, f'{tz}: no internet checks when the offline limit does not apply')
        await pg.clock.set_fixed_time(t2); await pg.evaluate("window.__shell.hub()"); check(not await ready(), f'{tz}: chest stays used later the same day')
        await pg.clock.set_fixed_time(t3); await pg.evaluate("window.__shell.hub()"); check(await ready(), f'{tz}: chest is ready again after local midnight')
        await pg.context.close()

async def player(b):
    pg = await page(b, 402, 778)
    await pg.click('#pAdd'); await pg.get_by_role('button', name='Back', exact=True).click(); check(await pg.locator('#pAdd').count() == 1, 'new player: Back returns to the player list')
    await pg.click('#pAdd'); await pg.fill('#npName', 'Asha'); await pg.press('#npName', 'Enter')
    check(await pg.locator('#npName').count() == 1 and await pg.evaluate("document.activeElement.id !== 'npName'"), 'new player: Return closes the keyboard and waits for an age')
    await pg.click('#npName'); await pg.click('[data-band="inventor"]'); check(await pg.evaluate("document.activeElement.id !== 'npName'"), 'new player: choosing an age closes the keyboard')
    await pg.press('#npName', 'Enter'); await pg.click('#obSkip'); await pg.wait_for_selector('.hub3d'); check('Asha' in await pg.inner_text('#hWho'), 'new player: Return starts the game once an age is chosen')
    check(await pg.evaluate("getComputedStyle(document.getElementById('hRules')).backgroundColor === getComputedStyle(document.getElementById('hMusic')).backgroundColor"), 'How to play is a solid button like Music')
    # layout changes without a window resize (an iPad finishing its rotation): the island measures the footer again
    await pg.evaluate("(()=>{const f=document.getElementById('hubFoot'),g=f.getBoundingClientRect.bind(f);window.__m=0;f.getBoundingClientRect=()=>{window.__m++;return g()};document.getElementById('screen').style.bottom='90px'})()"); await pg.wait_for_timeout(300)
    check(await pg.evaluate('window.__m') > 0, 'island refits when the screen changes size'); await pg.evaluate("document.getElementById('screen').style.bottom=''")
    en = await pg.inner_text('#wHelpTxt') if await pg.locator('#wHelpTxt').is_visible() else await pg.evaluate("document.getElementById('wHelpTxt').textContent")
    await pg.click('#hWho'); await pg.click('#pLang'); await pg.click('.player >> text=Asha'); await pg.wait_for_selector('.hub3d'); await lab(pg, 'forge')
    hi = await pg.evaluate("document.getElementById('wHelpTxt').textContent"); check(any('\u0900' <= c <= '\u097f' for c in hi), f'lab buttons follow the language ({en.strip()} → {hi.strip()})')
    # iOS 26 draws centred Hindi from its middle, so signs are drawn left-aligned at the measured start.
    r = await pg.evaluate("""()=>{const c=document.createElement('canvas').getContext('2d'),got=[],p=Object.getPrototypeOf(c);c.font='20px sans-serif';c.textAlign='center';
      const shot=()=>{const d=c.getImageData(0,0,300,60).data;let a=300,b=0;for(let i=3;i<d.length;i+=4)if(d[i]>40){const x=(i>>2)%300;a=Math.min(a,x);b=Math.max(b,x)}return (a+b)/2};c.fillText('रसोई प्रयोगशाला',150,40);return {mid:shot(),align:c.textAlign,patched:!/native/.test(p.fillText.toString())}}""")
    check(r['patched'] and r['align'] == 'center' and abs(r['mid'] - 150) < 4, f'Hindi signs stay centred ({r})'); check(not pg.errs, f'no page errors {pg.errs[:2]}'); await pg.context.close()

MAIN = {'forge': 'Fill with H', 'react': 'Heat', 'genes': 'Clear children', 'launch': 'Launch', 'mach': 'Push down', 'eco': 'Run 30 seasons', 'body': 'Start again', 'balance': 'Undo', 'kitchen': 'Mix!', 'pea': 'Cross!', 'atom': 'Undo'}
SEEN = "t=>{const d=" + FRAME + ",b=[...d.querySelectorAll('.dock button')].find(e=>e.checkVisibility()&&e.innerText.trim().startsWith(t));if(!b)return 'missing';const r=b.getBoundingClientRect(),h=d.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.bottom<=d.defaultView.innerHeight&&r.right<=d.defaultView.innerWidth&&!!h&&b.contains(h)?'':'covered'}"
async def phone(b, band):
    pg = await page(b, 750, 381); await play(pg, band)
    for name in MAIN:
        if (name in ('kitchen', 'pea', 'atom')) != (band == 'tinkerer'): continue
        await lab(pg, name); r = await pg.evaluate(SEEN, MAIN[name]); check(r == '', f'phone landscape {name}: "{MAIN[name]}" is on screen {r}')
        await pg.wait_for_timeout(700); c = await pg.evaluate("[..." + FRAME + ".querySelectorAll('.dock')].filter(e=>e.checkVisibility()).every(e=>(e.scrollHeight-e.scrollTop-e.clientHeight>14)===e.classList.contains('curio-more'))"); check(c, f'phone landscape {name}: the arrow shows only when there is more')
    check(not pg.errs, f'no page errors {pg.errs[:2]}'); await pg.context.close()

COVER = "()=>{const d=" + FRAME + ",r=e=>e.getBoundingClientRect(),c=[...d.querySelectorAll('#stage canvas')].filter(e=>e.checkVisibility()).map(r),hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;return !c.length?'no picture':['mission','ctrl'].filter(i=>c.some(q=>hit(q,r(d.getElementById(i))))).concat(r(d.getElementById('ctrl')).bottom>d.defaultView.innerHeight?['controls off screen']:[]).join()}"
async def tablet(b, w, h):
    pg = await page(b, w, h); await play(pg, 'inventor')
    for name in ('pythag', 'sound', 'moon', 'matter'): await lab(pg, name); r = await pg.evaluate(COVER); check(r == '', f'{w}x{h} {name}: the picture covers nothing {r}')
    check(not pg.errs, f'no page errors {pg.errs[:2]}'); await pg.context.close()

# Fizz Kitchen on short tablets: the bowl, the two circles and the result stay inside their panel, before and after an answer.
FIZZ = "()=>{const d=" + FRAME + ",s=d.getElementById('scene').getBoundingClientRect();return [...d.querySelectorAll('#scene .huge,#scene .it,#scene .q,#fin span,#fres')].map(e=>e.getBoundingClientRect()).filter(r=>r.height&&(r.top<s.top||r.bottom>s.bottom)).length}"
async def fizz(b, w, h):
    pg = await page(b, w, h); await play(pg, 'explorer'); await lab(pg, 'fizz')
    n = await pg.evaluate(FIZZ); check(n == 0, f'{w}x{h} fizz: everything is inside the panel ({n} outside)')
    await pg.evaluate("document.querySelector('.world-frame').contentWindow.__curio.solve()"); await pg.wait_for_timeout(650)
    n = await pg.evaluate(FIZZ); check(n == 0, f'{w}x{h} fizz: still inside once the two are mixed ({n} outside)')
    check(not pg.errs, f'no page errors {pg.errs[:2]}'); await pg.context.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        await asyncio.gather(days(b), player(b)); await asyncio.gather(phone(b, 'inventor'), phone(b, 'tinkerer')); await asyncio.gather(tablet(b, 1376, 1000), tablet(b, 1180, 800)); await asyncio.gather(tablet(b, 1032, 1340), tablet(b, 375, 667)); await asyncio.gather(fizz(b, 960, 600), fizz(b, 1280, 800))
        await b.close()
    print('\nRESULT:', 'all ok' if not fails else f'{len(fails)} failed'); sys.exit(bool(fails))
asyncio.run(main())
