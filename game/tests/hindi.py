"""Plays the older labs in Hindi with their own "Show me" and reports any English left on screen or in the 3D scene.
Run: python3 -I tests/hindi.py [inventor|tinkerer|both]   (after `npm run build`)."""
import sys, re, pathlib, asyncio
from playwright.async_api import async_playwright
DIST = (pathlib.Path(__file__).resolve().parent.parent / 'dist' / 'index.html').read_text()
LABS = {'inventor': 'forge react genes launch light circuit mach nets eco body graph balance'.split(), 'tinkerer': 'atom kitchen mirror coord pea chain'.split()}
JOURNAL = {'forge': 'fJournal', 'react': 'rJournal', 'nets': 'nJournal'}
# Units, formulas and abbreviations that Hindi textbooks also write in Latin letters.
KEEP = {'CNG', 'PNG', 'LPG', 'VSEPR', 'COOH', 'NaCl', 'MCB', 'sin', 'cos', 'tan', 'max', 'NaOH', 'HCl', 'DNA', 'formica', 'TtPp', 'CuSO', 'NaHCO', 'CHCOOH', 'ZnSO', 'FeSO', 'CaCO', 'NaCO', 'MgO', 'ZnCl', 'MgCl', 'FeCl', 'CaCl', 'CHCOONa'}
WORD = re.compile(r'[A-Za-z]{3,}')
fails = []
def check(c, m):
    print(('ok · ' if c else 'FAIL · ') + m, flush=True)
    if not c: fails.append(m)
def english(texts):
    out = []
    for t in texts:
        flat = re.sub(r'[₀-₉⁺⁻·]', '', t)
        if any(w not in KEEP and not re.fullmatch(r'(?:[A-Z][a-z]?)+', w) for w in WORD.findall(flat)): out.append(t[:90])
    return sorted(set(out))
READ = """()=>{const d=document.querySelector('.world-frame').contentDocument,w=d.createTreeWalker(d.body,4),o=[];while(w.nextNode()){const n=w.currentNode,p=n.parentElement;if(/^(SCRIPT|STYLE)$/.test(p.tagName)||!p.checkVisibility()||!n.nodeValue.trim())continue;o.push(n.nodeValue.trim())}return o}"""
DRAWN = "()=>[...(document.querySelector('.world-frame').contentWindow.__drawn||[])]"
SPY = "(()=>{const p=CanvasRenderingContext2D.prototype,f=p.fillText;window.__drawn=new Set();p.fillText=function(t,...a){window.__drawn.add(String(t));return f.call(this,t,...a)}})()"

async def main():
    which = sys.argv[1] if len(sys.argv) > 1 else 'both'
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        async def band(name):
            pg = await b.new_page(viewport={'width': 430, 'height': 900}, reduced_motion='reduce'); pg.set_default_timeout(15000)
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); await pg.add_init_script(SPY)
            await pg.route('**/*', lambda r: r.fulfill(body=DIST, content_type='text/html') if 'curio.test' in r.request.url else r.abort())
            await pg.goto('https://curio.test/')
            for s in ('#obNext', '#obNext', '#ruOk', '#pLang', '#pAdd', f'[data-band="{name}"]', '#npGo'): await pg.click(s)
            await pg.wait_for_selector('.hub3d')
            for lab in LABS[name]:
                await pg.evaluate("document.querySelector('#sheet:not([hidden]) [data-close]')?.click(); window.__shell.hub()")
                await pg.click('#hAll', force=True); await pg.click(f'.sheet [data-lab="{lab}"]'); await pg.wait_for_selector('.world-frame')
                await pg.wait_for_function("lab=>document.querySelector('.world-frame').contentWindow.__curio?.[lab]", arg=lab)
                await pg.wait_for_timeout(900); await pg.evaluate("document.querySelector('#sheet:not([hidden]) [data-close]')?.click()")
                texts = await pg.evaluate(READ)
                await pg.evaluate("document.querySelector('.world-frame').contentDocument.getElementById('mHintBtn')?.click()"); await pg.wait_for_timeout(100); texts += await pg.evaluate(READ)
                await pg.evaluate("lab=>{const w=document.querySelector('.world-frame').contentWindow;w.__curio[lab].show()}", lab)
                for _ in range(12 if lab == 'kitchen' else 24):
                    await pg.wait_for_timeout(500); now = await pg.evaluate(READ); texts += now
                    if await pg.evaluate("(()=>{const o=document.querySelector('.world-frame').contentDocument.getElementById('overlay');return !!o&&!o.hidden})()"): break
                if lab == 'kitchen': won = await pg.evaluate("document.querySelector('.world-frame').contentWindow.__curio.kitchen._state().found.length > 0")
                else: won = await pg.evaluate("(()=>{const o=document.querySelector('.world-frame').contentDocument.getElementById('overlay');return !!o&&!o.hidden})()")
                await pg.wait_for_timeout(200); texts += await pg.evaluate(READ)
                if lab in JOURNAL:
                    await pg.evaluate("id=>{const d=document.querySelector('.world-frame').contentDocument;d.querySelector('#modal .btn')?.click();d.getElementById(id).click()}", JOURNAL[lab]); await pg.wait_for_timeout(300); texts += await pg.evaluate(READ)
                left = english(texts + await pg.evaluate(DRAWN))
                check(won, f'{lab}: Show me finishes the level'); check(not left, f'{lab}: all Hindi' + ('' if not left else ' — left in English: ' + ' | '.join(left)))
                await pg.evaluate("document.getElementById('wBack').click()"); await pg.wait_for_selector('.hub3d')
            check(not errs, f'{name}: no page errors {errs[:3]}'); await pg.close()
        await asyncio.gather(*(band(n) for n in LABS if which in (n, 'both')))
        await b.close()
    print('\nRESULT:', 'all ok' if not fails else f'{len(fails)} failed'); sys.exit(bool(fails))
asyncio.run(main())
