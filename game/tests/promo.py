"""Promo code (Android/browser) and campaign trial (iOS) checks.
Run: python3 -I tests/promo.py [out-dir]   (after `npm run build`)."""
import sys, pathlib, asyncio, json
from playwright.async_api import async_playwright
HERE = pathlib.Path(__file__).resolve().parent
DIST = (HERE.parent / 'dist' / 'index.html').read_text()
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/curio-promo'); OUT.mkdir(parents=True, exist_ok=True)
fails = []
def check(c, m):
    print(('ok · ' if c else 'FAIL · ') + m)
    if not c: fails.append(m)
TODAY = "new Date().toLocaleDateString('en-CA')"

async def setup(b, locks, band='inventor', days=None, offer=False):
    pg = await b.new_page(viewport={'width': 430, 'height': 900})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    if days: await pg.add_init_script(f"window.__CURIO_TRIAL_DAYS = {days};")
    if offer: await pg.add_init_script("window.__CURIO_PLATFORM = 'ios'; window.__CURIO_CODES = false; window.__CURIO_OFFER_CODES = true; window.__sent = []; window.ReactNativeWebView = { postMessage: s => window.__sent.push(JSON.parse(s)) };")
    if locks: await pg.add_init_script("window.__CURIO_LOCKS = true; window.__CURIO_PLATFORM = 'ios'; window.__CURIO_ADS = false;")
    await pg.route('https://curio.test/', lambda r: r.fulfill(body=DIST, content_type='text/html'))
    await pg.goto('https://curio.test/'); await pg.wait_for_selector('#pAdd')
    await pg.click('#pAdd'); await pg.fill('#npName', 'Manan'); await pg.click(f'[data-band="{band}"]'); await pg.click('#npGo')
    if band != 'explorer':  # the picture cards about coins and hearts
        for s in ('#obNext', '#obNext', '#ruOk'): await pg.click(s)
    await pg.wait_for_selector('.hub3d'); await pg.wait_for_timeout(400)
    return pg, errs

async def sheet_kind(pg): return await pg.evaluate("(() => { const w = document.getElementById('sheet'); return w.hidden ? '' : w.dataset.kind; })()")

async def parent(pg):
    await pg.click('#hParent'); q = await pg.inner_text('.gate-q')
    W = {w: i for i, w in enumerate(['zero','one','two','three','four','five','six','seven','eight','nine'])}
    T = {w: i * 10 for i, w in enumerate(['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']) if w}
    a_txt, b_txt = q.split('×'); b_txt = b_txt.split('=')[0].strip(); parts = a_txt.strip().split('-'); a = T[parts[0]] + (W[parts[1]] if len(parts) > 1 else 0)
    await pg.fill('#gIn', str(a * W[b_txt])); await pg.click('#gOk'); await pg.wait_for_selector('#pcSound')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        # --- Android / browser: promo code
        pg, errs = await setup(b, False)
        await parent(pg); await pg.screenshot(path=str(OUT / 'code-box.png'), full_page=True)
        perks = await pg.locator('.buycard .perks li').all_inner_texts(); check(perks == ['No ads', 'Play offline with no daily limit', 'Hearts refill twice as fast'], f'the card lists what Ad-free gives on Android {perks}')
        check(await pg.locator('#pcOffer').count() == 0, 'no Apple offer-code button outside iOS')
        check(await pg.locator('#pcCode').count() == 1 and await pg.locator('#pcRedeem').count() == 1, 'Parent Corner has a promo code box')
        await pg.fill('#pcCode', 'x'); await pg.click('#pcRedeem')
        check('not right' in await pg.inner_text('#pcCodeMsg'), 'a malformed code is refused on the spot')
        await pg.fill('#pcCode', 'nope-1234'); await pg.click('#pcRedeem'); await pg.wait_for_timeout(900)
        check('not right' in await pg.inner_text('#pcCodeMsg') and not await pg.locator('#pcRedeem').is_disabled(), 'a wrong code says so and the button works again')
        await pg.fill('#pcCode', 'bad-code'); await pg.click('#pcRedeem'); await pg.wait_for_timeout(900)
        check('ended' in await pg.inner_text('#pcCodeMsg'), 'an ended code says so')
        await pg.fill('#pcCode', ' curio30 '); await pg.click('#pcRedeem'); await pg.wait_for_timeout(1200)
        st = await pg.evaluate("[window.__shell.S.adFree, window.__shell.S.adFreeUntil - Date.now()]")
        check(st[0] is True and 29.9 * 86400e3 < st[1] < 30.1 * 86400e3, f'a good code (any case, spaces) gives Ad-free for 30 days {st}')
        await parent(pg) if await sheet_kind(pg) != 'parent' else None
        txt = await pg.inner_text('.pc'); await pg.screenshot(path=str(OUT / 'code-active.png'), full_page=True)
        check('Ad-free is on until' in txt and await pg.locator('#pcBuy').count() == 1, 'Parent Corner says "until {date}" and still offers the purchase')
        check(await pg.locator('#pcCode').count() == 0, 'no code box while a code is running')
        # The code runs out.
        await pg.evaluate("window.__shell.S.adFreeUntil = Date.now() - 1000")
        await pg.evaluate("document.querySelector('#sheet [data-close]')?.click()"); await pg.evaluate("window.__shell.hub()"); await pg.wait_for_selector('.hub3d')
        check(await pg.evaluate("window.__shell.S.adFree") is False, 'when the code runs out, the game is no longer Ad-free')
        await parent(pg); check(await pg.locator('#pcCode').count() == 1 and 'until' not in await pg.inner_text('.pc'), 'the code box is back after it runs out')
        # A real purchase afterwards is for good.
        await pg.click('#pcBuy'); await pg.wait_for_selector('#emSkip'); await pg.click('#emSkip'); await pg.wait_for_timeout(1200)
        check(await pg.evaluate("[window.__shell.S.adFree, window.__shell.S.adFreeUntil || 0]") == [True, 0], 'buying Ad-free is for good (no end date)')
        check(not errs, f'no page errors (android) {errs[:2]}'); await pg.close()
        # --- iOS as it ships (every level open): Apple's offer-code sheet, and no code box of our own
        pg, errs = await setup(b, False, offer=True)
        await parent(pg); await pg.screenshot(path=str(OUT / 'ios-offer.png'), full_page=True)
        check(await pg.locator('#pcOffer').count() == 1 and await pg.locator('#pcCode').count() == 0, 'iOS: offer-code button, no code box')
        await pg.click('#pcOffer')
        check(await pg.evaluate("window.__sent.filter(m => m.t === 'offerCode').length") == 1, 'iOS: the button asks the app for the Apple sheet once')
        await pg.evaluate("window.curioNative.receive({ t: 'adFree', value: true })"); await pg.wait_for_timeout(300)
        if await sheet_kind(pg) != 'parent': await parent(pg)
        check(await pg.locator('#pcOffer').count() == 0 and await pg.evaluate("window.__shell.S.adFree") is True, 'iOS: redeemed = Ad-free for good, button gone')
        check(not errs, f'no page errors (ios offer) {errs[:2]}'); await pg.close()
        # --- iOS: no code box at all, and the campaign trial is 30 days
        pg, errs = await setup(b, True, days=30)
        await parent(pg); txt = await pg.inner_text('.pc')
        check(await pg.locator('#pcCode').count() == 0 and 'promo' not in txt.lower(), 'iOS has no code box (App Store 3.1.1)')
        check('30-day' in await pg.inner_text('#pcTrial') and '30 days' in txt and '7' not in await pg.inner_text('#pcTrial'), 'campaign: trial button and terms say 30 days')
        await pg.click('#pcTrial'); await pg.wait_for_timeout(1200)
        end = await pg.evaluate("window.__shell.S.trialEnd || 0"); now = await pg.evaluate("Date.now()")
        check(29.9 * 86400e3 < end - now < 30.1 * 86400e3, 'campaign trial runs for 30 days')
        check(not errs, f'no page errors (ios) {errs[:2]}'); await pg.close()
        await b.close()
    print('FAILS:', fails)
    if fails: sys.exit(1)
asyncio.run(main())
