"""Free version (iOS) checks: 15 free labs, locked labs, no ads, trial, unlock, and default (Android/browser) unchanged.
Run: python3 -I tests/locks.py [out-dir]   (after `npm run build`)."""
import sys, pathlib, asyncio, json
from playwright.async_api import async_playwright
HERE = pathlib.Path(__file__).resolve().parent
DIST = (HERE.parent / 'dist' / 'index.html').read_text()
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/curio-locks'); OUT.mkdir(parents=True, exist_ok=True)
fails = []
def check(c, m):
    print(('ok · ' if c else 'FAIL · ') + m)
    if not c: fails.append(m)
TODAY = "new Date().toLocaleDateString('en-CA')"

async def setup(b, locks, band='inventor'):
    pg = await b.new_page(viewport={'width': 430, 'height': 900})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    if locks: await pg.add_init_script("window.__CURIO_LOCKS = true; window.__CURIO_PLATFORM = 'ios'; window.__CURIO_ADS = false; window.__CURIO_OFFER_CODES = true;")
    await pg.route('https://curio.test/', lambda r: r.fulfill(body=DIST, content_type='text/html'))
    await pg.goto('https://curio.test/'); await pg.wait_for_selector('#pAdd')
    await pg.click('#pAdd'); await pg.fill('#npName', 'Manan'); await pg.click(f'[data-band="{band}"]'); await pg.click('#npGo')
    if band != 'explorer':  # the picture cards about coins and hearts
        for s in ('#obNext', '#obNext', '#ruOk'): await pg.click(s)
    await pg.wait_for_selector('.hub3d'); await pg.wait_for_timeout(400)
    return pg, errs

async def seed(pg, world, save, daily_lab, ex):
    await pg.evaluate(f"""(() => {{ const sh = window.__shell, p = sh.active(); p.ex = {json.dumps(ex)};
      p.daily = {{ day: {TODAY}, lab: {json.dumps(daily_lab)}, done: false }};
      sh.storeWorldSave(p.id, {json.dumps(world)}, {json.dumps(json.dumps(save))}); }})()""")

async def enter(pg, lab):
    await pg.evaluate("window.__shell.hub()"); await pg.wait_for_selector('.hub3d')
    await pg.click('#hAll', force=True); await pg.wait_for_selector(f'.sheet [data-lab="{lab}"]')
    await pg.click(f'.sheet [data-lab="{lab}"]'); await pg.wait_for_timeout(3500)

async def sheet_kind(pg): return await pg.evaluate("(() => { const w = document.getElementById('sheet'); return w.hidden ? '' : w.dataset.kind; })()")
async def wsave(pg, key): return await pg.evaluate(f"JSON.parse(document.querySelector('.world-frame').contentWindow.localStorage.getItem({json.dumps(key)}) || '{{}}')")
async def back(pg):
    await pg.evaluate("(() => { const w = document.getElementById('sheet'); if (!w.hidden) w.querySelector('[data-close]')?.click(); document.getElementById('wBack').click(); })()"); await pg.wait_for_selector('.hub3d')

async def parent(pg):
    await pg.click('#hParent'); q = await pg.inner_text('.gate-q')
    W = {w: i for i, w in enumerate(['zero','one','two','three','four','five','six','seven','eight','nine'])}
    T = {w: i * 10 for i, w in enumerate(['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']) if w}
    a_txt, b_txt = q.split('×'); b_txt = b_txt.split('=')[0].strip(); parts = a_txt.strip().split('-'); a = T[parts[0]] + (W[parts[1]] if len(parts) > 1 else 0)
    await pg.fill('#gIn', str(a * W[b_txt])); await pg.click('#gOk'); await pg.wait_for_selector('#pcSound')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        # --- iOS free version: what each band can open. Colour Studio is shared, so the free labs add up to 15.
        free = {'explorer': {'colour', 'mix', 'fizz', 'seesaw', 'count', 'baby'}, 'tinkerer': {'colour', 'atom', 'mirror', 'coins', 'shapes', 'chain'}, 'inventor': {'colour', 'forge', 'launch', 'nets', 'body'}}
        check(len(set().union(*free.values())) == 15, '15 free labs in all')
        for band in ('explorer', 'tinkerer', 'inventor'):
            pg, errs = await setup(b, True, band)
            daily = await pg.evaluate("window.__shell.active().daily.lab"); check(daily in free[band], f'{band}: the Curio of the day is a free lab ({daily})')
            await pg.click('#hAll', force=True); await pg.wait_for_selector('.sheet [data-lab]')
            got = await pg.evaluate("[...document.querySelectorAll('.sheet button[data-lab]')].filter(b => !b.querySelector('.tag.lock')).map(b => b.dataset.lab)")
            check(set(got) == free[band], f'{band}: unlocked cards are the free labs {sorted(got)}')
            await pg.screenshot(path=str(OUT / f'cards-{band}.png'))
            lab = await pg.evaluate("[...document.querySelectorAll('.sheet button[data-lab]')].find(b => b.querySelector('.tag.lock')).dataset.lab")
            await pg.click(f'.sheet [data-lab="{lab}"]'); await pg.wait_for_timeout(500)
            check(await sheet_kind(pg) == 'lock' and await pg.locator('.world-frame').count() == 0, f'{band}: tapping {lab} shows the lock sheet and does not open the lab')
            await pg.screenshot(path=str(OUT / f'lock-{band}.png')); await pg.click('#lkBack'); check(await sheet_kind(pg) == 'all', f'{band}: "Pick another lab" goes to the list')
            await pg.evaluate("window.__shell.mysterySheet()"); m = await pg.locator('.sheet [data-lab]').get_attribute('data-lab'); check(m in free[band], f'{band}: the weekend mystery lab is free ({m})')
            check(not errs, f'no page errors ({band}) {errs[:2]}')
            if band != 'inventor': await pg.close()
        await pg.evaluate("document.querySelector('#sheet [data-close]').click()")
        # Every level of a free lab opens; hints and Show me need no ad.
        await seed(pg, 'inventor', {'tab': 'nets', 'netsLevel': 4, 'netsDone': {'0': True, '1': True, '2': True, '3': True}}, 'launch', ['nets', 'launch', 'forge'])
        await enter(pg, 'nets'); sv = await wsave(pg, 'curio-inventor-v1')
        check(await sheet_kind(pg) != 'lock' and sv.get('netsLevel') == 4, 'a free lab opens at level 5')
        r = await pg.evaluate("(() => { let h = 0, s = 0; for (let i = 0; i < 12; i++) { window.curioWorld.hint(() => h++); window.curioWorld.showMe(() => s++); } return [h, s, window.curioWorld.showMeFree()]; })()")
        check(r == [12, 12, True], f'hints and Show me always open, with no ad {r}')
        r = await pg.evaluate("window.curioWorld.findOpen('forge')"); check(r is True, 'free discovery lab: no discovery limit')
        await back(pg)
        # A trial that ends while the child is inside a locked lab: the next level stops kindly.
        r = await pg.evaluate("[window.curioWorld.levelOpen('graph', 3), window.curioWorld.findOpen('react')]"); check(r == [0, False] and await sheet_kind(pg) == 'lock', f'locked lab: later levels and discoveries stop {r}')
        await pg.click('#lkBack'); await pg.evaluate("document.querySelector('#sheet [data-close]').click()")
        # How to play has no ad wording.
        await pg.click('#hRules'); txt = await pg.inner_text('.rulelist'); check('watch a short ad' not in txt and 'no ads' in txt, 'How to play says there are no ads'); await pg.click('#ruOk')
        # No price until the store reports one: a guessed ₹149 would mislead a parent in another country.
        await parent(pg); txt = await pg.inner_text('.pc')
        check('₹' not in txt and '{price}' not in txt and '(one payment)' in txt, 'no price is shown before the store reports it')
        await pg.evaluate("document.getElementById('sheet').hidden = true; window.curioNative.receive({ t: 'adFree', value: false, price: '₹149' })")
        # Parent Corner: trial offer with full disclosure, then start the trial (browser stand-in).
        await parent(pg); await pg.screenshot(path=str(OUT / 'parent-free.png'), full_page=True)
        txt = await pg.inner_text('.pc')
        check(await pg.locator('#pcTrial').count() == 1 and await pg.locator('#pcBuy').count() == 1, 'Parent Corner offers the 7-day trial and the unlock')
        check('15 labs' in txt and '7 days' in txt and 'Nothing is charged' in txt and 'lock again' in txt and '₹149' in txt, 'trial terms (duration, no charge, what locks after, the price) are shown before it starts')
        check(await pg.locator('#pcOffer').count() == 1, 'Parent Corner has "Have an offer code?"')
        check(await pg.locator('#pcAdH').count() == 0, 'no reward-ads switch without ads')
        # The report: a marked sample in the free version, never the child's own.
        check('Unlock Everything' in await pg.inner_text('#pcBuy'), 'the purchase is called Unlock Everything')
        perks = await pg.locator('.buycard .perks li').all_inner_texts(); check(len(perks) == 3 and not any('ads' in x.lower() or 'offline' in x.lower() for x in perks), f'the card lists what the unlock gives on iOS {perks}')
        await pg.click('[data-rep]'); txt = await pg.inner_text('#sheet')
        check('Sample report' in txt and 'Aarav' in txt and 'Manan' not in txt, 'free version: a sample report, marked as one'); await pg.screenshot(path=str(OUT / 'report-sample.png'))
        check(await pg.locator('#repShare').count() == 0 and '₹149' in await pg.inner_text('#repBuy'), 'the sample offers the unlock and cannot be shared')
        await pg.click('#repBuy'); await pg.wait_for_selector('#emSkip'); check(True, 'the sample leads to the purchase')
        await pg.evaluate("document.getElementById('sheet').hidden = true"); await parent(pg); await pg.click('[data-lang="hi"]'); await pg.click('[data-rep]'); await pg.screenshot(path=str(OUT / 'report-sample-hi.png'))
        await pg.click('#repBack'); await pg.screenshot(path=str(OUT / 'parent-free-hi.png')); await pg.click('[data-lang="en"]')
        await pg.click('#pcTrial'); await pg.wait_for_timeout(1200)
        end = await pg.evaluate("window.__shell.S.trialEnd || 0"); now = await pg.evaluate("Date.now()")
        check(6.9 * 86400e3 < end - now < 7.1 * 86400e3, 'trial runs for 7 days')
        check(await pg.locator('.pc .trial').count() == 1, 'Parent Corner shows the days left'); await pg.click('[data-rep]'); check('Sample report' in await pg.inner_text('#sheet'), 'the trial still shows the sample report'); await pg.click('#repBack'); await pg.screenshot(path=str(OUT / 'parent-trial.png'), full_page=True)
        await pg.evaluate("document.querySelector('#sheet [data-close]').click()")
        await enter(pg, 'graph'); check(await pg.locator('.world-frame').count() == 1, 'during the trial a locked lab opens'); await back(pg)
        # Trial over.
        await pg.evaluate("window.__shell.S.trialEnd = Date.now() - 1000; window.__shell.hub()"); await pg.click('#hAll', force=True)
        check(await pg.locator('.sheet [data-lab="graph"] .tag.lock').count() == 1, 'after the trial the lab locks again, even though it was opened')
        await pg.evaluate("document.querySelector('#sheet [data-close]').click()")
        await parent(pg); txt = await pg.inner_text('.pc')
        check('trial has ended' in txt and await pg.locator('#pcTrial').count() == 0, 'ended trial is not offered again')
        # The app reports the unlock the same way for a purchase, a restored purchase and Apple's offer code.
        await pg.click('#pcBuy'); await pg.wait_for_selector('#emSkip'); await pg.click('#emSkip'); await pg.wait_for_timeout(300)
        await pg.evaluate("window.curioNative.receive({ t: 'adFree', value: true })"); await pg.wait_for_timeout(900)
        check(await pg.evaluate("window.__shell.S.adFree") is True, 'the unlock sets the whole island open')
        if await sheet_kind(pg) != 'parent': await parent(pg)
        txt = await pg.inner_text('.pc'); check('unlocked' in txt and await pg.locator('#pcOffer').count() == 0, 'Parent Corner thanks the family'); await pg.click('[data-rep]'); txt = await pg.inner_text('#sheet'); check('Manan' in txt and 'Sample' not in txt and await pg.locator('#repShare').count() == 1, 'unlocked: the child\'s own report'); await pg.click('#repBack'); await pg.screenshot(path=str(OUT / 'parent-owned.png'), full_page=True)
        await pg.evaluate("document.querySelector('#sheet [data-close]').click()")
        await pg.click('#hAll', force=True); check(await pg.locator('.sheet .tag.lock').count() == 0, 'unlocked: no lab is locked'); await pg.evaluate("document.querySelector('#sheet [data-close]').click()")
        check(not errs, f'no page errors {errs[:2]}'); await pg.close()
        # --- iOS while a parent's approval of the locks is awaited (app/src/age/changePolicy.ts): as before 0.2.4, every lab open and nothing to buy.
        pg, errs = await setup(b, True)
        locks = lambda v: pg.evaluate(f"window.curioNative.receive({{ t: 'locks', value: {v} }})")
        cards = lambda: pg.locator('.sheet .tag.lock').count()
        close = lambda: pg.evaluate("document.querySelector('#sheet [data-close]').click()")
        await locks('false'); await pg.click('#hAll', force=True); check(await cards() == 0, 'awaiting approval: no lab is locked'); await close()
        await enter(pg, 'graph'); check(await pg.locator('.world-frame').count() == 1 and await sheet_kind(pg) != 'lock', 'awaiting approval: a lab outside the free 15 opens'); await back(pg)
        await parent(pg); check(await pg.locator('#pcTrial, #pcBuy, #pcOffer').count() == 0, 'awaiting approval: Parent Corner sells nothing')
        await locks('true'); await pg.wait_for_timeout(300); check(await pg.locator('#pcTrial').count() == 1 and await pg.locator('#pcBuy').count() == 1, 'approved while Parent Corner is open: the trial and the unlock appear'); await close()
        await pg.click('#hAll', force=True); check(await cards() > 0, 'approved: the labs lock'); await close()
        check(not errs, f'no page errors (approval) {errs[:2]}'); await pg.close()
        # --- Default build (Android / browser): nothing locked
        pg, errs = await setup(b, False)
        await seed(pg, 'inventor', {'tab': 'nets', 'netsLevel': 3, 'netsDone': {'0': True, '1': True}}, 'launch', ['nets'])
        await enter(pg, 'nets'); check(await sheet_kind(pg) != 'lock', 'Android/browser: no lock')
        sv = await wsave(pg, 'curio-inventor-v1'); check(sv.get('netsLevel') == 3, 'Android/browser: level 4 opens')
        await back(pg); await parent(pg)
        check(await pg.locator('#pcTrial').count() == 0 and 'Ad-free' in await pg.inner_text('.pc'), 'Android/browser Parent Corner unchanged (Ad-free, no trial)')
        await pg.click('[data-rep]'); txt = await pg.inner_text('#sheet'); check('Manan' in txt and 'Sample' not in txt, 'Android/browser: the report is still free')
        check(not errs, f'no page errors (default) {errs[:2]}')
        await b.close()
    print('FAILS:', fails)
    if fails: sys.exit(1)
asyncio.run(main())
