import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { WEB_ADS } from './web-ads.config';
import { BEACON } from './web/site-tags';

// App build (default): everything (three.js, fonts, worlds, voices) is inlined into one HTML
// file, because the Android and iOS apps load the game from a string with no file server.
//
// Web build (`vite build --mode web`, for groundlearn.com/play/curio-island/): normal split
// files, so the island loads first and each lab world and voice clip downloads when needed.
export default defineConfig(({ mode }) => {
  if (mode !== 'web') {
    return {
      base: './',
      plugins: [viteSingleFile()],
      build: { target: 'es2019', assetsInlineLimit: 100_000_000, cssCodeSplit: false, chunkSizeWarningLimit: 4000 },
    };
  }
  return {
    base: './',
    publicDir: 'public-web',
    plugins: [webVoices(), webHead()],
    build: {
      target: 'es2019',
      outDir: 'dist-web',
      emptyOutDir: true,
      assetsInlineLimit: 4096,
      chunkSizeWarningLimit: 1200,
      rollupOptions: { output: { manualChunks: id => (id.includes('node_modules/three/') ? 'three' : undefined) } },
    },
  };
});

/** On the web, modules that inline big files are swapped for ones that fetch them:
 * `./vo` → the map of small .mp3 files made by scripts/web-vo.mjs, `./fonts` → fonts as separate files. */
const WEB_SWAP: Record<string, string> = { './vo': 'vo.web.gen.ts', './fonts': 'fonts.web.ts' };
function webVoices(): Plugin {
  return {
    name: 'curio-web-voices',
    enforce: 'pre',
    resolveId(source, importer) {
      const swap = WEB_SWAP[source];
      if (swap && importer && /[\\/]src[\\/][^\\/]+\.ts$/.test(importer)) return importer.replace(/[^\\/]+\.ts$/, swap);
      return null;
    },
  };
}

/** Page title, description, icons, install manifest and the offline cache, for the web page only. */
function webHead(): Plugin {
  const url = 'https://groundlearn.com/play/curio-island/';
  const desc = 'Play Curio Island free in your browser: 50+ hands-on science and maths labs for kids aged 4 to 10+, in English and Hindi, with Sheru the lion. By GroundLearn.';
  return {
    name: 'curio-web-head',
    transformIndexHtml(html) {
      return html
        .replace('<title>Curio Island</title>', `<title>Play Curio Island free: science and maths labs for kids | GroundLearn</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#141c35">
<meta property="og:type" content="website">
<meta property="og:site_name" content="GroundLearn">
<meta property="og:title" content="Play Curio Island free in your browser">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="https://curioisland.groundlearn.com/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<style>html,body{background:#141c35;margin:0}#app:empty::before{content:"Loading Curio Island…";display:grid;place-items:center;height:100vh;color:#f6ecd6;font:600 18px system-ui,sans-serif}#seo{text-align:left;padding:24px 16px 40px;color:#f6ecd6;font:16px/1.55 system-ui,sans-serif;-webkit-user-select:text;user-select:text}#seo h1{font-size:26px;line-height:1.2;margin:8px 0 12px}#seo h2{font-size:18px;margin:22px 0 6px;color:#ffd166}#seo p{margin:0 0 12px}#seo ul{margin:0 0 12px;padding-left:20px}#seo a{color:#ffd166}#seo .seo-load{font-weight:600;color:#b9bfd6;margin:0 0 8px}</style><noscript><style>#seo .seo-load{display:none}</style></noscript>
<script>/* Phones go to the app. Crawlers, home-screen installs and ?web=1 keep the browser game. */
(function(){try{var IOS_APP='https://apps.apple.com/app/apple-store/id6838385970?pt=129851090&ct=website&mt=8',ANDROID_APP='https://play.google.com/store/apps/details?id=com.groundlearn.curio&referrer=utm_source%3Dwebsite%26utm_medium%3Dweb%26utm_campaign%3Dlaunch';var ua=navigator.userAgent||'',s=window.sessionStorage;
if(/[?&]web=1(&|$)/.test(location.search))s.setItem('curio-web','1');
if(s.getItem('curio-web')==='1'||/bot|crawl|spider|slurp|mediapartners|google-|lighthouse|preview/i.test(ua))return;
if(navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches))return;
var ios=/iPhone|iPod|iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),to=ios?IOS_APP:/Android/.test(ua)?ANDROID_APP:'';
if(to)location.replace(to)}catch(e){}})();</script>
<script>window.__CURIO_PLATFORM='web';window.__CURIO_ADS=${!!WEB_ADS.client};window.__CURIO_WEBADS=${JSON.stringify(WEB_ADS)};</script>`)
        .replace('<div id="app"></div>', `<div id="app"><section id="seo">
<p class="seo-load">Loading Curio Island…</p>
<h1>Play Curio Island free</h1>
<p>Curio Island is a free science and maths game for children aged 4 to 10+. It has 50+ short, hands-on labs in colour, chemistry, physics, maths and biology, with 6 more on the way. It plays in your browser in English and हिंदी (Hindi), with no sign-up.</p>
<h2>How it works</h2>
<p>Each lab is a short game with levels, a worked example and hints. Children mix paint and light, snap atoms into molecules, steer a laser, share sweets equally, solve for x and grow pea plants. Sheru the lion is the guide. Each player picks a nickname and an age band, and sees only the labs made for that band. The youngest children hear the instructions read aloud, and a wrong try never costs anything: the lab resets and they try again.</p>
<h2>Three age bands</h2>
<ul>
<li><strong>Explorer, ages 4 to 7.</strong> Labs such as Colour Mixing, Fizz Kitchen, See-saw Animals, Fruit Scales, Share the Sweets and Clock Time.</li>
<li><strong>Tinkerer, ages 7 to 10.</strong> Labs such as Atom Snap, Mirror Maze, Water Cycle, Push and Pull and Coordinate Pictures.</li>
<li><strong>Inventor, ages 10 and up.</strong> Labs such as Molecules, Circuits, Launch, Balance, Graphs and Cube Nets.</li>
</ul>
<h2>Five areas to explore</h2>
<p>Colour (3 labs), Chemistry (9), Physics (11), Maths (18) and Biology (10). Every lab has its own page explaining how it works, the big idea behind it and what children learn from it.</p>
<h2>For parents and teachers</h2>
<p>Curio Island is free in the browser, with no sign-up and no account. Progress is saved on this device only. Ads are child-safe and non-personalised, and never appear inside a lab. Settings and links out of the game sit behind a grown-up check.</p>
<p><a href="/play/curio-island/labs/">See all 50+ labs and what each one teaches</a> · <a href="/curio/privacy/">Privacy policy</a> · <a href="https://curioisland.groundlearn.com/">About Curio Island</a> · <a href="/about/">About GroundLearn</a></p>
</section></div>
<script>(function(){var a=document.getElementById('app'),s=document.getElementById('seo');if(!a||!s)return;var o=new MutationObserver(function(){if(a.children.length>1||!s.parentNode){if(s.parentNode)s.remove();o.disconnect();}});o.observe(a,{childList:true});})();</script>
<noscript><p style="color:#fff;font:16px system-ui;padding:24px">Curio Island needs JavaScript turned on. <a style="color:#ffd166" href="https://curioisland.groundlearn.com/">About Curio Island</a></p></noscript>
<script>if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){})});</script>
${BEACON}`);
    },
  };
}
