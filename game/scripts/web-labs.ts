// Web build only, after `vite build --mode web`: the lab library and one page per lab, at
// groundlearn.com/play/curio-island/labs/ and …/labs/<id>/. Plain HTML (fast, readable by search
// engines), styled like curioisland.groundlearn.com. Each page has a Play button that opens the
// game straight into that lab (?lab=<id>), and a small script that shows this browser's progress.
// Run with Node 22.6+ (it reads the game's TypeScript data directly): node --experimental-strip-types
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LABS, SOON_LABS, type Lab, type Band } from '../src/labs.ts';
import { EXAMPLES } from '../src/examples.ts';
import { LAB_PAGES } from '../web/lab-pages.ts';
import { APP_STORE_ID, APP_STORE_URL, BEACON, PLAY_STORE_URL } from '../web/site-tags.ts';

const here = dirname(fileURLToPath(import.meta.url));
const game = resolve(here, '..');
const dist = resolve(game, 'dist-web');
const out = resolve(dist, 'labs');
const BASE = 'https://groundlearn.com/play/curio-island/';
const TODAY = new Date().toISOString().slice(0, 10);

const BANDS: Record<Band, { name: string; hi: string; ages: string; min: number; max: number }> = {
  explorer: { name: 'Explorer', hi: 'खोजी', ages: 'ages 4 to 7', min: 4, max: 7 },
  tinkerer: { name: 'Tinkerer', hi: 'जुगाड़ू', ages: 'ages 7 to 10', min: 7, max: 10 },
  inventor: { name: 'Inventor', hi: 'आविष्कारक', ages: 'ages 10+', min: 10, max: 14 },
};
const SUBJECTS: Record<Lab['subject'], { name: string; hi: string; cls: string; place: string }> = {
  colour: { name: 'Colour', hi: 'रंग', cls: 's-colour', place: 'Kavya’s Colour Studio' },
  chem: { name: 'Chemistry', hi: 'रसायन', cls: 's-chem', place: 'Amma Jaya’s Kitchen' },
  phy: { name: 'Physics', hi: 'भौतिकी', cls: 's-phy', place: 'Raju’s Workshop Yard' },
  math: { name: 'Maths', hi: 'गणित', cls: 's-maths', place: 'Gauri’s Garden' },
  bio: { name: 'Biology', hi: 'जीव विज्ञान', cls: 's-bio', place: 'Bittu’s Pond' },
};
const SUBJECT_ORDER: Lab['subject'][] = ['colour', 'chem', 'phy', 'math', 'bio'];

/** Which band a lab is played in: the Explorer and Tinkerer labs are for one band; the rest are Inventor labs, and Colour Studio is for everyone. */
const bandOf = (l: Lab): Band | 'all' => (l.id === 'colour' ? 'all' : l.only || 'inventor');
const agesOf = (l: Lab) => { const b = bandOf(l); return b === 'all' ? 'All ages' : `${BANDS[b].name}, ${BANDS[b].ages}`; };
const countOf = (l: Lab) => `${l.progress.total} ${l.progress.kind === 'levels' ? 'levels' : 'discoveries'}`;
const esc = (s: string) => s.replace(/(\w)'(?=\w)/g, '$1’').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const shot = (id: string) => existsSync(resolve(game, 'web/shots', id + '.webp'));

// Every lab needs page text; fail the build if one is missing or extra. Labs held back as "coming soon" keep their text
// ready but get no page, no sitemap entry and no screenshot copy until they are released.
const missing = LABS.filter(l => !LAB_PAGES[l.id]).map(l => l.id);
const extra = Object.keys(LAB_PAGES).filter(id => !LABS.some(l => l.id === id) && !SOON_LABS.some(l => l.id === id));
if (missing.length || extra.length) throw new Error(`web/lab-pages.ts: missing ${missing.join(', ') || '-'}; unknown ${extra.join(', ') || '-'}`);

const FONTS = `@font-face{font-family:"Bricolage";src:url(fonts/display.woff2) format("woff2");font-weight:200 800;font-display:swap}
@font-face{font-family:"Lexend";src:url(fonts/body.woff2) format("woff2");font-weight:100 900;font-display:swap}`;

// The stylesheet lives in web/labs-stamp.css (Hallmark stamp), web/labs-tokens.css (the design tokens, shared with
// curioisland.groundlearn.com) and web/labs.css; one file is served, with the fonts between the stamp and the tokens.
const css = (f: string) => readFileSync(resolve(game, 'web', f), 'utf8');
const CSS = `${css('labs-stamp.css')}${FONTS}\n${css('labs-tokens.css')}\n${css('labs.css')}`;

// Progress from this browser's saves (same site as the game). Reads only; nothing is sent anywhere.
const JS = `(function(){
function read(k){try{var v=localStorage.getItem(k);return v?JSON.parse(v):null}catch(e){return null}}
var sh=read('gl:shell');if(!sh||!sh.profiles||!sh.profiles.length)return;
var p=sh.profiles.filter(function(x){return x.id===sh.active})[0]||sh.profiles[0];
function prog(el){var s=read('gl:p:'+p.id+':'+el.dataset.world);if(!s)return 0;var v=s[el.dataset.field];
if(Array.isArray(v))return v.length;if(v&&typeof v==='object')return Object.keys(v).length;return 0}
document.querySelectorAll('[data-field]').forEach(function(el){var n=prog(el),t=+el.dataset.total,o=el.querySelector('.prog')||el;
if(!n)return;var done=n>=t;o.textContent=done?'Finished':n+' of '+t;if(o.classList)o.classList.toggle('part',!done)});
document.querySelectorAll('[data-who]').forEach(function(el){var t=el.dataset.who.replace('{who}',(p.avatar||'')+' '+(p.name||'your player'));el.textContent=t;el.hidden=false});
})();`;

const FILTER_JS = `(function(){
var bs=document.querySelectorAll('.filters button');bs.forEach(function(b){b.onclick=function(){
bs.forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});var f=b.dataset.band;
document.querySelectorAll('.lab[data-bands]').forEach(function(c){c.hidden=f!=='all'&&c.dataset.bands.indexOf(f)<0});
document.querySelectorAll('.subject').forEach(function(s){s.hidden=!s.querySelector('.lab:not([hidden])')});
try{history.replaceState(null,'',f==='all'?location.pathname:'#'+f)}catch(e){}}});
var h=location.hash.slice(1);bs.forEach(function(b){if(b.dataset.band===h)b.click()});
})();`;

function head(o: { title: string; desc: string; url: string; img: string; depth: number; ld: object[] }) {
  const up = '../'.repeat(o.depth);
  return `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<link rel="canonical" href="${o.url}">
<meta name="theme-color" content="#1b9fe0">
<meta property="og:type" content="website"><meta property="og:site_name" content="GroundLearn">
<meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(o.desc)}">
<meta property="og:url" content="${o.url}"><meta property="og:image" content="${o.img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}">
<link rel="icon" type="image/png" href="${up}icon-192.png"><link rel="apple-touch-icon" href="${up}icon-180.png">
<link rel="preload" href="${up}labs/fonts/display.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}labs/labs.css">
${o.ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head><body>`;
}

function bar(depth: number) {
  const up = '../'.repeat(depth);
  return `<header class="bar"><div class="wrap">
<a class="brand" href="${up}labs/"><img src="${up}icon-192.png" alt="" width="32" height="32">Curio Island</a>
<nav class="nav" aria-label="Main"><a href="${up}labs/">All labs</a><a href="https://curioisland.groundlearn.com/">About</a><a class="keep" href="${up}">Play free</a></nav>
</div></header>`;
}

const footer = (depth: number) => `<footer><div class="wrap"><span>Curio Island by <a href="https://groundlearn.com/">GroundLearn</a>. Free in your browser, no sign-up. Progress stays on this device.</span>
<span><span class="sp"><a href="https://groundlearn.com/curio/privacy/">Privacy</a></span><span class="sp"><a href="https://curioisland.groundlearn.com/">About Curio Island</a></span><span class="sp"><a href="${'../'.repeat(depth)}labs/">All labs</a></span></span></div></footer>
<script src="${'../'.repeat(depth)}labs/labs.js" defer></script>
${BEACON}</body></html>`;

const publisher = { '@type': 'Organization', name: 'GroundLearn', url: 'https://groundlearn.com/' };

function card(l: Lab, depth: number) {
  const s = SUBJECTS[l.subject], b = bandOf(l);
  const bands = b === 'all' ? 'explorer tinkerer inventor' : b;
  return `<a class="lab ${s.cls}" href="${'../'.repeat(depth)}labs/${l.id}/" data-bands="${bands}" data-world="${l.world}" data-field="${l.progress.field}" data-total="${l.progress.total}">
${shot(l.id) ? `<span class="th" aria-hidden="true"><img src="${'../'.repeat(depth - 1)}img/${l.id}.webp" width="540" height="960" alt="" loading="lazy"></span>` : ''}
<span class="ti"><span><h3>${esc(l.name.en)}</h3><span class="hn" lang="hi">${esc(l.name.hi)}</span></span></span>
<p>${esc(l.blurb.en)}</p>
<span class="meta"><span class="sp">${esc(agesOf(l))}</span><span class="sp">${esc(countOf(l))}</span><span class="prog"></span></span></a>`;
}

function labPage(l: Lab) {
  const pg = LAB_PAGES[l.id], ex = EXAMPLES[l.id], s = SUBJECTS[l.subject], b = bandOf(l);
  const url = `${BASE}labs/${l.id}/`, img = shot(l.id) ? `${BASE}labs/img/${l.id}.webp` : 'https://curioisland.groundlearn.com/img/og.jpg';
  const title = `${l.name.en}: ${l.blurb.en} (free ${s.name.toLowerCase()} lab for kids) | Curio Island`;
  const desc = `${pg.about} Free to play in your browser, ${b === 'all' ? 'for all ages' : BANDS[b].ages}, in English and Hindi.`;
  const related = LABS.filter(x => x.id !== l.id && x.subject === l.subject).sort((x, y) => Number(bandOf(y) === b) - Number(bandOf(x) === b)).slice(0, 4);
  const age = b === 'all' ? { min: 4, max: 14 } : BANDS[b];
  const ld = [
    { '@context': 'https://schema.org', '@type': 'LearningResource', name: `${l.name.en} (Curio Island)`, description: pg.about, url, image: img,
      learningResourceType: 'Interactive game', educationalLevel: agesOf(l), inLanguage: ['en', 'hi'], isAccessibleForFree: true,
      teaches: pg.learn, about: s.name, typicalAgeRange: `${age.min}-${age.max}`,
      audience: { '@type': 'EducationalAudience', educationalRole: 'student' }, publisher, provider: publisher },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'GroundLearn', item: 'https://groundlearn.com/' },
      { '@type': 'ListItem', position: 2, name: 'Curio Island labs', item: `${BASE}labs/` },
      { '@type': 'ListItem', position: 3, name: l.name.en, item: url } ] },
  ];
  return head({ title, desc, url, img, depth: 2, ld }) + bar(2) + `
<main>
<div class="wrap"><p class="crumbs"><span class="sp"><a href="../">All labs</a></span><span class="sp">${esc(s.name)}</span><span class="sp">${esc(l.name.en)}</span></p></div>
<section class="hero ${s.cls}"><div class="wrap">
<div class="hero__text">
<h1>${esc(l.name.en)}</h1>
<p class="where">${esc(s.name)} lab in ${esc(s.place)}</p>
<p class="hi" lang="hi"><span class="sp">${esc(l.name.hi)}</span><span class="sp">${esc(l.blurb.hi)}</span></p>
<p class="lede">${esc(pg.about)}</p>
<ul class="chips"><li class="subj">${esc(s.name)}</li><li>${esc(agesOf(l))}</li><li>${esc(countOf(l))}</li><li>English and हिंदी</li><li>Free, no sign-up</li></ul>
<div class="btns"><a class="btn btn-sun" href="../../?lab=${l.id}">Play ${esc(l.name.en)}</a><a class="btn btn-line" href="../../?lab=${l.id}&amp;lang=hi" lang="hi">हिंदी में खेलो</a></div>
<p class="mine" data-world="${l.world}" data-field="${l.progress.field}" data-total="${l.progress.total}"><span data-who="Playing as {who} in this browser" hidden></span> <span class="prog"></span></p>
</div>
${shot(l.id) ? `<div class="stage"><div class="phone"><img src="../img/${l.id}.webp" width="540" height="960" alt="A screen from the ${esc(l.name.en)} lab in Curio Island"></div></div>` : ''}
</div></section>

<section class="blk"><div class="wrap row"><h2>How ${esc(l.name.en)} works</h2><div>
<h3>${esc(ex?.title || 'Try it')}</h3>
<ol class="steps" style="margin-top:var(--space-sm)">${(ex?.steps || []).map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ol>
${b === 'explorer' ? '<p class="note">Explorer labs read instructions aloud, and a wrong try never costs anything.</p>' : '<p class="note">Stuck? Every level has a hint, and a “Show me” walk-through.</p>'}</div></div></section>

<section class="blk"><div class="wrap row"><h2>The big idea</h2><p class="big">${esc(pg.why)}</p></div></section>

<section class="blk"><div class="wrap row"><h2>Skills in this lab</h2>
<ul class="learn">${pg.learn.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></section>

<section class="blk"><div class="wrap row"><h2>For parents and teachers</h2><div class="prose">
<p>${b === 'all' ? 'Colour Studio is open to every player, whatever their age band.' : `This lab is in the <strong>${BANDS[b].name}</strong> band (${BANDS[b].ages}). Each player picks a band, and sees only the labs made for it.`}</p>
<p>Curio Island is free in the browser with no sign-up. Progress is saved on this device only. Ads are child-safe and non-personalised, and never appear inside a lab.</p>
<p class="note">Part of ${esc(s.place)} on the island. ${esc(countOf(l))} to finish.</p>
<p style="margin-top:var(--space-md)"><a class="btn btn-line btn-small" href="${APP_STORE_URL}">Get the app for iPhone and iPad</a> <a class="btn btn-line btn-small" href="${PLAY_STORE_URL}">Get the Android app</a></p></div></div></section>

${related.length ? `<section class="blk more"><div class="wrap"><h2 style="margin-bottom:var(--space-md)">More ${esc(s.name.toLowerCase())} labs</h2><div class="cards">${related.map(r => card(r, 2)).join('')}</div></div></section>` : ''}
</main>` + footer(2);
}

function libraryPage() {
  const url = `${BASE}labs/`;
  const title = `50+ free science and maths labs for kids aged 4 to 10+ | Curio Island`;
  const desc = `Every hands-on lab on Curio Island: colour, chemistry, physics, maths and biology for ages 4 to 10+, in English and Hindi. Free in your browser, no sign-up.`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Curio Island labs', numberOfItems: LABS.length,
    itemListElement: LABS.map((l, i) => ({ '@type': 'ListItem', position: i + 1, url: `${BASE}labs/${l.id}/`, name: l.name.en })) }];
  const groups = SUBJECT_ORDER.map(sj => {
    const labs = LABS.filter(l => l.subject === sj), s = SUBJECTS[sj];
    return `<section class="subject ${s.cls}" id="${sj}"><div class="wrap">
<div class="subject__head"><h2>${esc(s.name)}</h2><p class="count">${labs.length} labs, <span lang="hi">${esc(s.hi)}</span></p><p class="place">${esc(s.place)}</p></div>
<div class="cards">${labs.map(l => card(l, 1)).join('')}</div></div></section>`;
  }).join('');
  const soonStrip = SOON_LABS.length ? `<section class="subject soon" id="soon"><div class="wrap"><div class="subject__head"><h2>Coming soon</h2><p class="count">${SOON_LABS.length} more labs on the way</p></div>
<p class="place">${SOON_LABS.map(l => esc(l.name.en)).join(', ')}</p></div></section>` : '';
  return head({ title, desc, url, img: 'https://curioisland.groundlearn.com/img/og.jpg', depth: 1, ld }) + bar(1) + `
<main class="lib">
<section class="hero"><div class="wrap">
<div class="hero__text">
<h1>50+ hands-on science and maths labs</h1>
<p class="lede">Mix colours, snap atoms, bend light, share ladoos and grow pea plants. Each lab is a short game with levels, a worked example and hints. Pick an age band to see the labs made for it.</p>
<div class="btns"><a class="btn btn-sun" href="../">Play free in your browser</a><a class="btn btn-line" href="../?lang=hi" lang="hi">हिंदी में खेलो</a><a class="btn btn-line" href="${APP_STORE_URL}">Get the iPhone app</a><a class="btn btn-line" href="${PLAY_STORE_URL}">Get the Android app</a></div>
<p class="mine"><span data-who="Showing progress for {who} in this browser" hidden></span></p>
</div>
${shot('colour') ? `<div class="stage"><div class="phone"><img src="img/colour.webp" width="540" height="960" alt="A screen from a Curio Island lab"></div></div>` : ''}
</div></section>
<div class="wrap filterbar"><div class="filters" role="group" aria-label="Age band">
<button data-band="all" aria-pressed="true">All ages</button>
<button data-band="explorer" aria-pressed="false">Explorer (4 to 7)</button>
<button data-band="tinkerer" aria-pressed="false">Tinkerer (7 to 10)</button>
<button data-band="inventor" aria-pressed="false">Inventor (10+)</button>
</div></div>
${groups}
${soonStrip}
</main><script>${FILTER_JS}</script>` + footer(1);
}

// ---- write ----
if (!existsSync(resolve(dist, 'index.html'))) throw new Error('no web build: run vite build --mode web first');
mkdirSync(resolve(out, 'fonts'), { recursive: true });
mkdirSync(resolve(out, 'img'), { recursive: true });
const nm = resolve(game, 'node_modules/@fontsource-variable');
cpSync(resolve(nm, 'lexend/files/lexend-latin-wght-normal.woff2'), resolve(out, 'fonts/body.woff2'));
cpSync(resolve(nm, 'bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2'), resolve(out, 'fonts/display.woff2'));
if (existsSync(resolve(game, 'web/shots'))) for (const f of readdirSync(resolve(game, 'web/shots'))) if (f.endsWith('.webp') && !SOON_LABS.some(l => f === l.id + '.webp')) cpSync(resolve(game, 'web/shots', f), resolve(out, 'img', f));
writeFileSync(resolve(out, 'labs.css'), CSS);
writeFileSync(resolve(out, 'labs.js'), JS);
writeFileSync(resolve(out, 'index.html'), libraryPage());
for (const l of LABS) { mkdirSync(resolve(out, l.id), { recursive: true }); writeFileSync(resolve(out, l.id, 'index.html'), labPage(l)); }
writeFileSync(resolve(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${BASE}</loc><lastmod>${TODAY}</lastmod></url>
  <url><loc>${BASE}labs/</loc><lastmod>${TODAY}</lastmod></url>
${LABS.map(l => `  <url><loc>${BASE}labs/${l.id}/</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}
</urlset>
`);
const shots = LABS.filter(l => shot(l.id)).length;
console.log(`lab pages: ${LABS.length} labs + library → dist-web/labs/ (${shots} with screenshots), sitemap.xml`);
