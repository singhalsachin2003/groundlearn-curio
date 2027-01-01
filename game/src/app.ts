// The app shell: choose a player, the island hub, coins and hearts, the Journal,
// the parent gate and Parent Corner, and entering or leaving a world.
import { t, spoken, setLang, getLang, type Key } from './i18n';
import { US, us, americanise, keepNames } from './us';
import { applyUiScale, uiScale } from './scale';
import { LABS, FREE_LABS, COMING, NEW_LABS, WORLD_SAVE_KEY, LEVEL_FIELDS, FOUND_FIELDS, labProgress, type Band, type Lab, type WorldId } from './labs';
import { S, RULES, active, addProfile, removeProfile, resetProgress, saveShell, readSlot, loadWorldSave, storeWorldSave, regen, msToNextHeart, loseHeart, gainHeart, buyHeart, adHeartsLeft, countAdHeart, addCoins, snapshot, onSave, type Profile } from './state';
import { send, onNative, inApp, isIOS, isWeb, realAds, adsOn, locksOn, codesOn, offerCodesOn, trialDays } from './native';
import { fixCanvasText } from './canvasText';
import { startOfflineGuard, refreshOfflineGuard } from './offline';
import { mountWorld, unmountWorld, worldDialogOpen, worldEscape, setWorldLang, loadWorld, preloadWorlds } from './worlds';
import { mascot, chestSvg, setOutfit, MASCOT, WEAR, type Mood } from './mascot';
import { createIsland, ZONE_OF, GROWTH, type Island, type ZoneId, type ZoneState } from './island';
import { EXAMPLES } from './examples';
import { EXAMPLES_HI } from './examples_hi';
import { saveParentEmail, validEmail } from './subscribe';
import { LICENSES } from './licenses';
import { HERO, FACTS, factOfDay } from './home';
import { sfx, type Fx, today, hintUse, hintCounts, markPlayed, streakOf, badgeFor, raiseBadge, STREAK_GIFTS, badgesOf, BADGE_ICON, BADGE_COINS, STICKERS, STICKER_COST, stickersOf, addSticker, confetti, music } from './fun';
import { labOpen } from './access';
import { SHERU, ASK_GROWN, HOW, HOUSE, speak, silence } from './young';
import { pointHand } from './hand';
import { dailyFor, dailyProgress, dailyText, labsFor } from './daily';

export const PRIVACY_URL = 'https://groundlearn.com/curio/privacy';
const AVATARS = ['🦊', '🐼', '🐯', '🐸', '🦉', '🐬', '🐘', '🦋'];
const NEXT: Partial<Record<Band, Band>> = { explorer: 'tinkerer', tinkerer: 'inventor' };
const BANDS: { id: Band; name: Key; ages: Key; icon: string }[] = [
  { id: 'explorer', name: 'explorer', ages: 'ages46', icon: '🎈' },
  { id: 'tinkerer', name: 'tinkerer', ages: 'ages79', icon: '🔧' },
  { id: 'inventor', name: 'inventor', ages: 'ages1013', icon: '🔬' },
];

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const mmss = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const nm = (o: { en: string; hi: string }) => us(o[getLang()] || o.en);
/** Dates in the reader's own style. */
const dateLocale = () => getLang() === 'hi' ? 'hi-IN' : US ? 'en-US' : 'en-IN';

let root: HTMLElement;
let frame: HTMLIFrameElement | null = null;
let current: { lab: Lab; world: WorldId; pid: string } | null = null;
const sessionStart = Date.now();
/** Reward ads may be offered: this build has ads and a grown-up has not turned them off. */
const rewardsOn = () => adsOn && S.adsForHearts;
let trialAsked = false;
let lastLabId = '';
let lastOut = 0, lastAd = 0, adsShown = 0, levelThisVisit = false, levelSinceBreak = false, bannerMode = 'off', bannerTimer = 0;
/** The store's price for the unlock, in the reader's own currency. Empty until the store reports it: never guess one. */
let price = '';
/** During a sale: the regular price, shown struck through before the sale price. Empty otherwise. */
let wasPrice = '';
/** The price as shown on buy buttons: "<s>₹149</s> ₹99" during a sale, else just the price. */
/** A trial string with its length in: 7 days, longer during a campaign (the app sets it). */
const tn = (k: Key) => t(k).replace(/\{days\}/g, String(trialDays));
const fmtDate = (ms: number) => new Date(ms).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' });
/** Ad-free from a promo code that has run out: back to the free version. (The app also tells us when it comes to the front.) */
function expireAdFree() { if (S.adFree && S.adFreeUntil && Date.now() >= S.adFreeUntil) { S.adFree = false; S.adFreeUntil = 0; saveShell(); } }
let codeAsked = false;
const priceHtml = () => wasPrice ? `<s class="was">${esc(wasPrice)}</s> ${esc(price)}` : esc(price);
/** " · ₹149" after a buy button's words, or nothing while the price is not known. */
const priceTag = () => price ? ` · ${priceHtml()}` : '';
let island: Island | null = null;
const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* =================================================================== boot */
export function start(el: HTMLElement) {
  fixCanvasText(window); applyUiScale(); window.addEventListener('resize', applyUiScale);
  keepNames(() => S.profiles.map(p => p.name)); americanise(window);
  root = el; if (isWeb) webLanguage(); setLang(S.lang);
  root.innerHTML = `
    <div id="islandHost" class="island-host" hidden></div>
    <main id="screen" class="screen"></main>
    <div id="world" class="world" hidden>
      <div id="worldHost" class="world-host"></div>
      <div class="worldbar">
        <button class="pill back" id="wBack" >‹ <span id="wBackTxt"></span></button>
        <span class="wlab" id="wLab"></span>
        <span class="grow"></span>
        <button class="pill" id="wHelp">?<span class="long" id="wHelpTxt"></span></button>
        <button class="pill coins" id="wCoins"></button>
        <button class="pill hearts" id="wHearts"></button>
      </div>
    </div>
    <div id="toasts" class="toasts" aria-live="polite"></div>
    <div id="sheet" class="sheet-wrap" hidden><div class="sheet" role="dialog" aria-modal="true"></div></div>`;
  // iOS reports a rotation before it has laid the page out again, so also refit once the screen has really changed size.
  if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(fitIsland)).observe($('#screen'));
  $('#wBack').onclick = () => leaveWorld();
  // On the web each lab world is its own file: fetch them quietly once the island is up.
  setTimeout(preloadWorlds, 2500);
  $('#wHelp').onclick = () => { if (current) help(current.lab); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) silence(); });
  $('#wCoins').onclick = () => coinsInfo();
  $('#wHearts').onclick = () => heartsInfo();

  // Keep the native app's copy of saves up to date.
  let saveTimer = 0;
  onSave(() => { clearTimeout(saveTimer); saveTimer = window.setTimeout(() => send({ t: 'save', data: snapshot() }), 600); });

  // A world writes its save to localStorage; mirror it into the player's slot and pay rewards.
  window.addEventListener('storage', e => {
    if (!current || e.key !== WORLD_SAVE_KEY[current.world]) return;
    storeWorldSave(current.pid, current.world, e.newValue);
    rewardDiff(current.world, e.oldValue, e.newValue);
  });

  onNative(m => {
    if (m.t === 'rewarded' && !m.ok && m.why) lastAdWhy = m.why.slice(0, 200);
    if (m.t === 'adFree') { S.adFree = m.value; S.adFreeUntil = m.value && m.until ? m.until : 0; refreshOfflineGuard(); syncBanner(!$('#islandHost').hidden); if (m.price) { price = m.price; wasPrice = m.was || ''; } saveShell(); refreshPills(); if (!$('#sheet').hidden && $('#sheet').dataset.kind === 'parent') parentCorner(); }
    if (m.t === 'locks' && !$('#sheet').hidden && $('#sheet').dataset.kind === 'parent') parentCorner();
    if (m.t === 'purchase' && !m.ok && m.message) toast(m.message);
    // A purchase or trial that did not go through: redraw Parent Corner so its buttons work again.
    if (m.t === 'purchase' && !m.ok) { trialAsked = false; if (!$('#sheet').hidden && $('#sheet').dataset.kind === 'parent') parentCorner(); }
    if (m.t === 'trial') {
      S.trialEnd = m.end; saveShell();
      if (trialAsked && m.end > Date.now()) { trialAsked = false; toast(`⏳ ${tn('trialStarted')}`); }
      if (!$('#sheet').hidden && $('#sheet').dataset.kind === 'parent') parentCorner();
    }
    if (m.t === 'redeem') {
      const why = { invalid: 'codeInvalid', expired: 'codeExpired', used_up: 'codeUsedUp', already: 'codeAlready', offline: 'codeOffline', error: 'codeError' } as const;
      const text = m.ok ? t('codeOk').replace('{date}', fmtDate(m.until || Date.now() + 30 * 86_400_000)) : t(why[m.reason || 'error']);
      codeAsked = false;
      if (m.ok) toast(text);
      const box = document.getElementById('pcCodeMsg'), btn = document.getElementById('pcRedeem') as HTMLButtonElement | null;
      if (box) { box.textContent = text; box.className = m.ok ? 'trial' : 'err'; }
      if (btn) btn.disabled = false;
    }
    if (m.t === 'back') onBack();
  });

  (window as unknown as Record<string, unknown>).curioSetVoice = (v: boolean) => { if ((S.voice !== false) !== v) { S.voice = v; saveShell(); } };
  (window as unknown as Record<string, unknown>).curioVoiceOn = () => S.voice !== false; // Colour Studio reads aloud for Explorers
  (window as unknown as Record<string, unknown>).curioWorld = {
    canAnswer(): boolean {
      const p = active(); if (!p) return true; regen(p);
      if (p.hearts > 0 || p.band === 'explorer') return true;
      // Don't nag: the out-of-hearts sheet shows at most once a minute; otherwise a quiet toast.
      if (Date.now() - lastOut > 60_000) { lastOut = Date.now(); outOfHearts(); } else toast(`${t('outTitle')} 💔`, 'bad');
      return false;
    },
    /** A world asks before showing a hint. Free hints first; then an optional ad; hints never become unavailable. */
    hint(open: () => void) {
      const p = active();
      if (!p || S.adFree || p.band === 'explorer' || !rewardsOn()) { open(); return; }
      const c = hintCounts(p);
      if (c.free < RULES.freeHintsPerDay) { hintUse(p, 'free'); saveShell(); open(); if (c.free + 1 === RULES.freeHintsPerDay) toast(t('hintLastFree')); return; }
      if (c.ads >= RULES.adHintsPerDay) { open(); return; }
      hintAsk(p, open);
    },
    /** Whether "Show me" is free right now (Ad-free bought, or a build with no ads), so a world labels its button
     * "Show me" instead of "Show me (ad)". A family who paid to remove ads never sees the word "ad". */
    showMeFree(): boolean { return !active() || S.adFree || !adsOn; },
    /** "Show me" plays the level's solution. It always costs a reward ad (never a free hint), except for families who bought Ad-free,
     * and when no ad network has an ad to give (then it plays anyway: see hintAsk). */
    showMe(open: () => void) {
      const p = active();
      // A build without ads cannot ask for one, so "Show me" is simply free there.
      if (!p || S.adFree || !adsOn) { open(); return; }
      if (!S.adsForHearts) { toast(t('showOff'), 'bad'); return; }
      if (hintCounts(p).ads >= RULES.adHintsPerDay) { toast(t('showCap'), 'bad'); return; }
      hintAsk(p, open, true);
    },
    /** A world's "Back to the island" button, offered once every level of a lab is done. */
    home() { if (current) setTimeout(leaveWorld, 0); },
    /** A world asks before starting a level (0-based). Returns the level to start: the one asked for, or the first with a
     * friendly lock sheet on top when the lab is locked (only if a trial ends while the child is inside). */
    levelOpen(lab: string, i: number): number {
      if (i > 0 && !labOpen(lab)) { lockSheet(lab); return 0; }
      // Starting the next level after finishing one is a natural break: the celebration and the level's question are
      // over. A full-screen ad may come here (same limits as everywhere), never while a sheet is open.
      if (levelSinceBreak && $('#sheet').hidden) { levelSinceBreak = false; maybeInterstitial(true); }
      return i;
    },
    /** A discovery lab asks before recording a new discovery. */
    findOpen(lab: string): boolean {
      if (labOpen(lab)) return true;
      lockSheet(lab); return false;
    },
    answer(correct: boolean, lab?: string) {
      const p = active(); if (!p) return;
      const sj = LABS.find(l => l.id === lab)?.subject; if (sj) { const q = (p.quiz ||= {}); const c = (q[sj] ||= [0, 0]); c[1]++; if (correct) c[0]++; saveShell(); }
      if (correct) { addCoins(p, RULES.coins.correct); toast(isYoung(p) ? `+${RULES.coins.correct} 🪙` : `+${RULES.coins.correct} ${t('plusCoins')} · ${t('correct')}`); }
      else if (p.band !== 'explorer') { loseHeart(p); toast(`−1 ❤️ ${t('lostHeart')}`, 'bad'); }
      if (!correct && p.band !== 'explorer' && ++missesThisVisit === 2) setTimeout(() => { toast(`💡 ${t('hintNudge')}`); try { document.querySelector<HTMLIFrameElement>('.world-frame')?.contentDocument?.getElementById('mHintBtn')?.classList.add('nudge'); } catch { /* the world is closing */ } }, 1400);
      refreshPills();
    },
  };

  (window as unknown as Record<string, unknown>).__shell = { S, active, hub, storeWorldSave, mysterySheet, certPng }; // test hook
  setInterval(refreshPills, 1000);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !frame) onBack(); });
  window.addEventListener('keydown', islandKeys);
  if (!inApp) browserBack();
  // Free players get 10 minutes a day without internet (ads pay for the game); Ad-free players are never limited.
  startOfflineGuard(() => realAds && adsOn && !S.adFree, msg => toast(msg));
  if (active()) hub(); else players();
  send({ t: 'ready' });
}

/* =================================================================== rewards */
function rewardDiff(world: WorldId, oldRaw: string | null, newRaw: string | null) {
  const p = active(); if (!p || !newRaw) return;
  let a: Record<string, unknown> = {}, b: Record<string, unknown> = {};
  try { a = oldRaw ? JSON.parse(oldRaw) : {}; b = JSON.parse(newRaw); } catch { return; }
  let gained = 0; const notes: string[] = []; const moved = new Set<string>();
  if (world !== 'colour') {
    for (const [field, lab] of Object.entries(LEVEL_FIELDS)) {
      const nv = (b[field] || {}) as Record<string, unknown>;
      for (const [lvl, val] of Object.entries(nv)) {
        const key = `${lab}:${lvl}`, stars = typeof val === 'number' ? val : 0, had = p.levels[key];
        if (had === undefined) { gained += RULES.coins.level + stars * RULES.coins.star; p.levels[key] = stars; notes.push(t('levelDone')); moved.add(lab); levelThisVisit = true; levelSinceBreak = true; }
        else if (stars > had) { gained += (stars - had) * RULES.coins.star; p.levels[key] = stars; moved.add(lab); notes.push(`★ ${stars - had} ${stars - had === 1 ? t('star') : t('stars')}`); }
      }
    }
  }
  for (const [field, lab] of Object.entries(FOUND_FIELDS[world])) {
    const was = new Set(Array.isArray(a[field]) ? (a[field] as string[]) : []);
    for (const item of (Array.isArray(b[field]) ? (b[field] as string[]) : [])) {
      const key = `${lab}:${item}`;
      if (!was.has(item) && !p.disc.includes(key)) { p.disc.push(key); gained += RULES.coins.discovery; notes.push(t('newDiscovery')); moved.add(lab); }
    }
  }
  // One toast for everything this save earned (the Curio of the day included), so rewards don't stack over the level's card.
  const daily = dailyProgress(p, moved);
  if (gained > 0) { addCoins(p, gained); toast(isYoung(p) ? `+${gained + (daily ? RULES.coins.daily : 0)} 🪙${daily ? ' ⭐' : ''}` : `+${gained + (daily ? RULES.coins.daily : 0)} ${t('plusCoins')} · ${notes[0]}${daily ? ` · ${t('curioDay')} ✓` : ''}`); played(p); if (notes.includes(t('levelDone'))) setTimeout(() => offerDouble(p, gained), 2700); }
  if (notes.includes(t('levelDone'))) { confetti(reduceMotion, true); fx('win'); } else if (gained > 0) fx('coin'); // side bursts: keep the quiz in the middle clear
  refreshPills();
}


/** A day counts toward the streak once the player earns something. */
function played(p: Profile) {
  const n = markPlayed(p); saveShell();
  const gift = STREAK_GIFTS.find(g => n >= g.days && !(p.wearOwn || []).includes(g.id));
  if (gift) {
    const w = WEAR.find(x => x.id === gift.id)!; p.wearOwn = [...(p.wearOwn || []), w.id]; p.wear = { ...(p.wear || {}), [w.slot]: w.id }; addCoins(p, gift.coins); setOutfit(p.wear);
    setTimeout(() => { toast(t('streakGift').replace('{n}', String(gift.days)).replace('{item}', nm(w)).replace('{c}', String(gift.coins))); confetti(reduceMotion); fx('chest'); refreshPills(); const hb = document.getElementById('hBuddy'); if (hb) hb.innerHTML = mascot('cheer'); }, 1600);
  }
  if (n > 1) setTimeout(() => toast(`🔥 ${n} ${t('streakDays')}`), 900);
}
/** Bronze, silver and gold per island zone, for a quarter, 60% and all of it. */
function checkBadges() {
  const p = active(); if (!p) return;
  let delay = 1200;
  zoneStates(p).forEach(z => {
    if (z.locked) return;
    const up = raiseBadge(p, z.id, badgeFor(z.progress)); if (!up) return;
    addCoins(p, BADGE_COINS[up]); saveShell();
    setTimeout(() => { toast(`${BADGE_ICON[up]} ${z.label} · +${BADGE_COINS[up]} ${t('plusCoins')}`); confetti(reduceMotion); refreshPills(); }, delay); delay += 1600;
  });
}

/* =================================================================== screens */
function players() {
  setOutfit(undefined); silence();
  closeSheet(); showIsland(false);
  const list = S.profiles.map(p => `<button class="player" data-pid="${p.id}"><span class="av">${p.avatar}</span><b>${esc(p.name || '—')}</b><small>${t(p.band)}</small></button>`).join('');
  $('#screen').innerHTML = `
    <div class="floaters" aria-hidden="true">${['⚛️', '🧪', '🔭', '🧲', '🌱', '🎨', '📐', '💡'].map((e, i) => `<i style="--i:${i}">${e}</i>`).join('')}</div>
    <section class="center home">
      <div class="hero">${HERO}</div>
      <div class="logo"><b>Curio Island</b><small class="by">${t('byGl')}</small></div>
      <p class="tagline">${t('homeTag')}</p>
      <div class="subjects">${(['colour', 'chem', 'phy', 'math', 'bio'] as const).map(s => `<span class="subj s-${s}">${({ colour: '🎨', chem: '⚗️', phy: '⚡', math: '🔢', bio: '🌱' })[s]} ${t(('subj_' + s) as Key)}</span>`).join('')}</div>
      <div class="homebuddy">${mascot('wave')}<div class="bubble show static"><small>${t('homeHi')}</small><h1>${t('whoPlaying')}</h1></div></div>
      <div class="players">${list}<button class="player add" id="pAdd"><span class="av">＋</span><b>${t('addPlayer')}</b></button></div>
      <div class="fact card"><small>💡 ${t('didYouKnow')}</small><p id="factTx"></p><button class="link" id="factNext">${t('anotherFact')} →</button></div>
      <p class="stats">${t('homeStats')}</p>
      <div class="homefoot"><button class="link" id="pRules">ℹ️ ${t('rulesBtn')}</button><button class="link" id="pTell">💌 ${t('tellFriend')}</button><button class="link" id="pLang">${getLang() === 'en' ? 'हिंदी' : 'English'}</button></div>
      <small class="copy">© 2026 GroundLearn</small>
    </section>`;
  let fi = factOfDay();
  const showFact = () => { $('#factTx').textContent = FACTS[fi][getLang()] || FACTS[fi].en; };
  showFact(); $('#factNext').onclick = () => { fi = (fi + 1) % FACTS.length; showFact(); };
  document.querySelectorAll<HTMLElement>('[data-pid]').forEach(b => b.onclick = () => { S.active = b.dataset.pid!; saveShell(); hub(); });
  $('#pAdd').onclick = () => newPlayer();
  $('#pRules').onclick = () => rules();
  $('#pTell').onclick = () => gate(() => send({ t: 'share', text: t('tellText') })); // sharing leaves the app: grown-ups only
  $('#pLang').onclick = () => { S.lang = getLang() === 'en' ? 'hi' : 'en'; setLang(S.lang); saveShell(); players(); };
}

function newPlayer() {
  showIsland(false); speak(ASK_GROWN[getLang()]);
  let avatar = AVATARS[S.profiles.length % AVATARS.length], band: Band | null = null;
  $('#screen').innerHTML = `
    <section class="center form">
      <p class="npgrown">👪 ${t('npGrown')}</p>
      <h1>${t('newPlayer')}</h1>
      <label class="lbl" for="npName">${t('name')}</label>
      <input id="npName" class="input" maxlength="20" autocomplete="off" enterkeyhint="done" placeholder="${t('namePh')}">
      <div class="lbl">${t('pickAvatar')}</div>
      <div class="avatars">${AVATARS.map(a => `<button class="avbtn" data-av="${a}" aria-pressed="${a === avatar}">${a}</button>`).join('')}</div>
      <div class="lbl">${t('pickBand')}</div>
      <div class="bands">${BANDS.map(b => `<button class="band" data-band="${b.id}" aria-pressed="false"><span>${b.icon}</span><b>${t(b.ages)}</b><small>${t(b.name)}</small></button>`).join('')}</div>
      <div class="row-btns"><button class="btn" id="npCancel">${t(S.profiles.length ? 'cancel' : 'back')}</button><button class="btn primary" id="npGo" disabled>${t('start')}</button></div>
    </section>`;
  const name = $('#npName') as HTMLInputElement, hideKeys = () => name.blur(); // the keyboard covers the buttons below
  const sync = () => { ($('#npGo') as HTMLButtonElement).disabled = !band; };
  document.querySelectorAll<HTMLElement>('[data-av]').forEach(b => b.onclick = () => { hideKeys(); avatar = b.dataset.av!; document.querySelectorAll('[data-av]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
  document.querySelectorAll<HTMLElement>('[data-band]').forEach(b => b.onclick = () => { hideKeys(); band = b.dataset.band as Band; document.querySelectorAll('[data-band]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); sync(); });
  $('#npCancel').onclick = () => players();
  const go = () => {
    if (!band) return; const b = band, add = () => { addProfile(name.value, avatar, b); hub(); };
    silence();
    // The picture cards are about coins and hearts. Explorers never lose hearts and can't read them: Sheru tells them what to do.
    if (S.seenRules || b === 'explorer') add(); else onboard(add);
  };
  $('#npGo').onclick = go;
  name.onkeydown = e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); hideKeys(); go(); };
}

/** The Explorer band (ages 4 to 7) plays by pictures and voice. */
const isYoung = (p: Profile | null) => p?.band === 'explorer';
/** Open a lab from a card. An Explorer hears its name first, while the card bounces. */
function pick(lab: Lab, from?: HTMLElement) {
  if (!isYoung(active()) || !labOpen(lab.id)) { closeSheet(); enterWorld(lab); return; }
  const go = () => { closeSheet(); enterWorld(lab); };
  if (from?.classList.contains('picked')) { silence(); go(); return; } // a second tap doesn't wait for the name
  from?.classList.add('picked');
  speak(lab.name[getLang()], go, 4000);
}
const wireLabs = (box: HTMLElement) => box.querySelectorAll<HTMLElement>('[data-lab]').forEach(b => b.onclick = () => pick(LABS.find(l => l.id === b.dataset.lab)!, b));
const closeText = (p: Profile) => `${isYoung(p) ? '✕ ' : ''}${t('close')}`;
/** The one big Play button for Explorers: today's Curio, then the next game they have not finished. */
function nextLab(p: Profile): Lab | undefined {
  const dl = dailyFor(p), open = labsFor(p.band).filter(l => labOpen(l.id));
  return (dl && !dl.done && LABS.find(l => l.id === dl.lab)) || open.find(l => labProgress(l, readSlot(p.id, l.world)) < l.progress.total) || open[(p.chestN || 0) % open.length];
}

/** Open labs first, so a child on the free version meets what they can play before what is locked. */
const openFirst = (labs: Lab[]) => [...labs].sort((a, b) => +labOpen(b.id) - +labOpen(a.id));
function labCard(lab: Lab, p: Profile) {
  const save = readSlot(p.id, lab.world), n = labProgress(lab, save), tot = lab.progress.total;
  const locked = !labOpen(lab.id);
  // Explorers can't read yet: a big picture, the name underneath, and up to three stars instead of a count.
  if (isYoung(p)) {
    const st = Math.floor(3 * n / tot);
    return `<button class="lab young s-${lab.subject}${n >= tot ? ' complete' : ''}" data-lab="${lab.id}">${locked ? `<span class="tag lock" aria-label="${t('lockTag')}">🔒</span>` : ''}
      <span class="ic">${lab.icon}</span><b>${esc(nm(lab.name))}</b><span class="stars" aria-hidden="true">${[1, 2, 3].map(i => `<i class="${i <= st ? 'on' : ''}">⭐</i>`).join('')}</span>
      <span class="cnt sr-only">${n}/${tot} ${lab.progress.kind === 'found' ? t('found') : t('levelsDone')}</span></button>`;
  }
  const tag = locked ? `<span class="tag lock" aria-label="${t('lockTag')}">🔒</span>` : n >= tot ? `<span class="tag done" aria-label="${t('labDone')}">⭐</span>` : !n && NEW_LABS.has(lab.id) ? `<span class="tag new">${t('labNew')}</span>` : '';
  return `<button class="lab s-${lab.subject}${n >= tot ? ' complete' : ''}" data-lab="${lab.id}">${tag}
    <span class="ic">${lab.icon}</span><b>${esc(nm(lab.name))}</b><small>${esc(nm(lab.blurb))}</small>
    <span class="bar"><i style="width:${Math.round(100 * n / tot)}%"></i></span><span class="cnt">${n}/${tot} ${lab.progress.kind === 'found' ? t('found') : t('levelsDone')}</span></button>`;
}
function soonCard(c: { icon: string; en: string; hi: string; subject: string }) {
  return `<div class="lab soon s-${c.subject}" aria-disabled="true"><span class="ic">${c.icon}</span><b>${esc(nm(c))}</b><small>${t('comingSoon')}</small></div>`;
}

/* ------------------------------------------------------------------ Sheru, the growing island and the daily chest */
/** Labs that must be finished for each island decoration, scaled to how many labs this age band has. */
function growthNeeds(p: Profile) { const tot = labsFor(p.band).length; return [0.01, 0.15, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map((f, i) => Math.min(tot, Math.max(i + 1, Math.ceil(tot * f)))); }
function labsFinished(p: Profile) { return labsFor(p.band).filter(l => labProgress(l, readSlot(p.id, l.world)) >= l.progress.total).length; }
function growthStage(p: Profile) { const fin = labsFinished(p); return growthNeeds(p).filter(n => fin >= n).length; }
const chestReady = (p: Profile) => p.chestDay !== today();
const fx = (k: Fx) => { if (S.sound) sfx(k); };
/** Monday-based week id, the same for Saturday and Sunday of one weekend. */
function weekId() { const d = new Date(), mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); return `${mon.getFullYear()}-${mon.getMonth() + 1}-${mon.getDate()}`; }
const isWeekend = () => { const d = new Date().getDay(); return d === 0 || d === 6; };
/** This weekend's mystery lab: the same lab all weekend, picked from the ones the player has not finished. */
function mysteryLab(p: Profile): Lab | null {
  const all = labsFor(p.band).filter(l => labOpen(l.id)), open = all.filter(l => labProgress(l, readSlot(p.id, l.world)) < l.progress.total), pool = open.length ? open : all; if (!pool.length) return null;
  let h = 0; for (const ch of weekId() + p.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}
function mysterySheet() {
  const p = active(); if (!p) return; const lab = mysteryLab(p); if (!lab) return;
  const first = p.mystWeek !== weekId();
  if (first) { p.mystWeek = weekId(); addCoins(p, RULES.coins.mystery); saveShell(); refreshPills(); fx('chest'); confetti(reduceMotion); const g = document.getElementById('hGift'); if (g) g.classList.remove('ready'); }
  sheet('myst', `<div class="big-ic">🎁</div><h2>${t('mystTitle')}</h2>${first ? `<p class="chest-msg">${t('chestGot').replace('{n}', String(RULES.coins.mystery))}</p>` : ''}<p>${t('mystBody')}</p>
    <div class="labs in-sheet one">${labCard(lab, p)}</div><div class="row-btns"><button class="btn" data-close>${t('close')}</button></div>`);
  wireLabs($('.sheet'));
}
/** A certificate for finishing every lab of one subject. Shown on screen for a grown-up to screenshot. */
function certSheet(z: ZoneState) {
  const p = active(); if (!p) return;
  const date = new Date().toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
  sheet('cert', `<div class="cert"><div class="cert-in"><div class="cert-lion">${mascot('cheer')}</div><small>Curio Island · GroundLearn</small><h2>${t('certTitle')}</h2><p>${t('certThis')}</p>
    <b class="cert-name">${esc(p.name || t(p.band))}</b><p>${t('certFor').replace('{place}', esc(z.label))}</p><div class="cert-foot"><span>🥇</span><span>${date}</span><span>⭐⭐⭐</span></div></div></div>
    <div class="row-btns"><button class="btn" id="certShare">📤 ${t('certShare')}</button><button class="btn primary" data-close>${t('close')}</button></div>`);
  fx('win'); confetti(reduceMotion);
  const name = p.name || t(p.band), place = z.label;
  // Sharing leaves the app, so it sits behind the parent gate; the gate replaces this sheet, so the picture is made first.
  $('#certShare').onclick = async () => { const png = await certPng(name, place, date); gate(() => { send({ t: 'share', text: t('certShareText').replace('{name}', name).replace('{place}', place) + ' https://curioisland.groundlearn.com', png }); }); };
}
/** Draw the certificate as a picture (PNG, base64 without the data: prefix) for sharing. */
async function certPng(name: string, place: string, date: string): Promise<string> {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const font = (px: number, w = 700) => `${w} ${px}px "Bricolage Grotesque", "Baloo 2", "Lexend", system-ui, sans-serif`;
  g.fillStyle = '#ffb423'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#121528'; for (let i = -H; i < W; i += 80) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 40, 0); g.lineTo(i + 40 + H, H); g.lineTo(i + H, H); g.closePath(); g.globalAlpha = 0.1; g.fill(); } g.globalAlpha = 1;
  g.fillStyle = '#fffdf6'; g.strokeStyle = '#121528'; g.lineWidth = 8; const r = 44, x = 50, y = 50, w = W - 100, h = H - 100;
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); g.stroke();
  await new Promise<void>(res => { const im = new Image(); im.onload = () => { g.drawImage(im, W / 2 - 150, 110, 300, 325); res(); }; im.onerror = () => res();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(mascot('cheer').replace('<svg ', '<svg width="480" height="520" ')); });
  g.textAlign = 'center'; g.fillStyle = '#8a5200'; g.font = font(30); g.fillText('CURIO ISLAND · GROUNDLEARN', W / 2, 500);
  g.fillStyle = '#121528'; g.font = font(74, 800); g.fillText(t('certTitle'), W / 2, 600, w - 80);
  g.font = font(38, 500); g.fillText(t('certThis'), W / 2, 690);
  g.fillStyle = '#c2410c'; g.font = font(110, 800); g.fillText(name, W / 2, 830, w - 120);
  g.strokeStyle = '#ffb423'; g.lineWidth = 6; g.setLineDash([14, 12]); g.beginPath(); g.moveTo(240, 866); g.lineTo(W - 240, 866); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#121528'; g.font = font(40, 500);
  const words = t('certFor').replace('{place}', place).split(' '); let line = '', yy = 950;
  for (const wd of words) { if (g.measureText(line + wd).width > w - 200 && line) { g.fillText(line.trim(), W / 2, yy); yy += 58; line = ''; } line += wd + ' '; } g.fillText(line.trim(), W / 2, yy);
  g.font = font(64); g.fillText('🥇 ⭐⭐⭐', W / 2, 1130);
  g.fillStyle = '#5b607a'; g.font = font(32, 500); g.fillText(t('certAward').replace('{date}', date), W / 2, 1200); g.fillText('curioisland.groundlearn.com', W / 2, 1250);
  return c.toDataURL('image/png').split(',')[1] || '';
}
let bubbleTimer = 0, cheerIx = 0;
let missesThisVisit = 0;
function buddySay(text: string, mood: Mood = 'happy', ms = 6500) {
  const b = document.getElementById('hBubble'), f = document.getElementById('hBuddy'); if (!b || !f) return;
  f.innerHTML = mascot(mood); b.textContent = text; b.classList.add('show');
  f.classList.remove('hop'); void f.offsetWidth; f.classList.add('hop');
  clearTimeout(bubbleTimer); bubbleTimer = window.setTimeout(() => { b.classList.remove('show'); f.innerHTML = mascot('happy'); }, ms);
}
function nextGrowthLine(p: Profile) {
  const st = growthStage(p); if (st >= GROWTH.length) return t('buddyAllGrown');
  // Free version with every open lab finished: cheer, rather than ask for labs that are locked.
  if (labsFor(p.band).filter(l => labOpen(l.id)).every(l => labProgress(l, readSlot(p.id, l.world)) >= l.progress.total)) return t('buddyC1');
  const n = growthNeeds(p)[st] - labsFinished(p), thing = t(('grow_' + GROWTH[st]) as Key);
  return t(n === 1 ? 'buddyNext1' : 'buddyNext').replace('{n}', String(n)).replace('{thing}', thing);
}
let sheruLine: keyof typeof SHERU = 'play', lastGreet = 0;
/** Sheru talks to an Explorer: the bubble shows the words, the voice says them. Not over a lab or an open sheet. */
function sheruSay(k: keyof typeof SHERU, mood: Mood = 'happy') {
  if (current || opening || $('#islandHost').hidden) return;
  sheruLine = k; buddySay(SHERU[k][getLang()], mood, 11_000);
  if ($('#sheet').hidden) speak(SHERU[k][getLang()]);
}
function youngGreet(p: Profile, grew: boolean) {
  const first = !p.met; if (first) { p.met = true; saveShell(); }
  // Coming back from every game to the same greeting would be tiring, so it is at most once a minute. News is always told.
  if (!first && !grew && Date.now() - lastGreet < 60_000) return;
  lastGreet = Date.now();
  const k = first ? 'hi' : grew ? 'grow' : chestReady(p) ? 'chest' : isWeekend() && p.mystWeek !== weekId() && mysteryLab(p) ? 'gift' : growthStage(p) >= GROWTH.length ? 'grown' : 'back';
  setTimeout(() => { sheruSay(k, grew ? 'cheer' : 'wave'); if (grew) { confetti(reduceMotion, true); fx('grow'); } }, 700);
}
function buddyGreet(p: Profile, newStage: number) {
  if (isYoung(p)) { youngGreet(p, !!newStage && p.grown !== undefined); return; }
  const name = p.name || t(p.band), h = new Date().getHours();
  if (!p.met) { p.met = true; saveShell(); setTimeout(() => buddySay(t('buddyHi').replace('{name}', name), 'wave', 9000), 700); return; }
  if (newStage && p.grown !== undefined) { setTimeout(() => { buddySay(t('buddyGrow').replace('{thing}', t(('grow_' + GROWTH[newStage - 1]) as Key)), 'cheer', 9000); confetti(reduceMotion, true); fx('grow'); }, 900); return; }
  const line = chestReady(p) ? t('buddyChest') : isWeekend() && p.mystWeek !== weekId() && mysteryLab(p) ? t('buddyMyst') : streakOf(p) >= 3 && Math.random() < 0.4 ? t('buddyStreak').replace('{n}', String(streakOf(p)))
    : Math.random() < 0.5 ? nextGrowthLine(p) : t(h < 12 ? 'buddyMorning' : h < 17 ? 'buddyDay' : 'buddyEvening').replace('{name}', name);
  setTimeout(() => buddySay(line, chestReady(p) ? 'wave' : 'happy'), 700);
}
function buddyTap() {
  const p = active(); if (!p) return;
  if (isYoung(p)) { // a tap while Sheru is talking says it again; after that, the next line
    const next = (['play', 'great', 'love', 'roar'] as const)[cheerIx % 4], again = document.getElementById('hBubble')?.classList.contains('show');
    if (!again) cheerIx++;
    fx('tap'); sheruSay(again ? sheruLine : next, 'wave'); return;
  }
  const lines = [nextGrowthLine(p), t('buddyC1'), isWeekend() ? t('buddyMyst') : t('buddyMystSoon'), t('buddyC2'), t('buddyC3'), t('buddyWear'), t('buddyC4')];
  fx('tap');
  buddySay(lines[cheerIx++ % lines.length], cheerIx % 2 ? 'cheer' : 'wave');
}
/** Opt-in "double my coins": a rewarded ad the child chooses. Never for the youngest band, never past the daily cap; Ad-free families get it free. */
function canDouble(p: Profile) {
  if (p.band === 'explorer') return false;
  if (S.adFree) return true;
  // The lighter iOS profile has no "double my coins" ad.
  return !isIOS && rewardsOn() && (p.dblDay === today() ? p.dblN || 0 : 0) < RULES.doubleAdsPerDay;
}
function doubleCoins(p: Profile, n: number, btn: HTMLButtonElement, done: () => void) {
  const pay = () => { addCoins(p, n); toast(t('dblGot').replace('{n}', String(n))); fx('coin'); confetti(reduceMotion); refreshPills(); done(); };
  if (S.adFree) { pay(); return; }
  const id = ++adId; btn.disabled = true; btn.textContent = t('adLoading');
  const off = (m: { t: string; id?: number; ok?: boolean }) => {
    if (m.t !== 'rewarded' || m.id !== id) return;
    if (m.ok) { p.dblN = (p.dblDay === today() ? p.dblN || 0 : 0) + 1; p.dblDay = today(); saveShell(); pay(); }
    else { toast(t('adFailed'), 'bad'); btn.disabled = false; btn.textContent = t('dblBtn').replace('{n}', String(n)); }
  };
  onNative(off as never); send({ t: 'rewarded', id });
}
let dblChip: HTMLElement | null = null;
function clearChip() { dblChip?.remove(); dblChip = null; }
/** After a level is finished in a lab: a small, optional chip for a few seconds. Ignoring it changes nothing. */
function offerDouble(p: Profile, n: number) {
  clearChip(); if (n < RULES.doubleMin || !canDouble(p)) return;
  if (Date.now() - lastAd < 15_000) return; // a full-screen ad just came between levels: no second ad offer on top
  const b = document.createElement('button'); b.className = 'btn primary dbl-chip'; b.textContent = t('dblBtn').replace('{n}', String(n)); dblChip = b;
  b.onclick = () => doubleCoins(p, n, b, clearChip);
  $('#app').appendChild(b); setTimeout(() => { if (dblChip === b && !b.disabled) clearChip(); }, 8000);
  // It sits over the lab's mission card, so it goes as soon as the player taps on in the lab (Next level, the next move).
  // Answering the level's bonus question doesn't count as moving on.
  try {
    const d = frame?.contentDocument;
    const off = (e: Event) => { if ((e.target as Element | null)?.closest?.('.qopts, .qopt')) return; d?.removeEventListener('pointerdown', off, true); if (dblChip === b && !b.disabled) clearChip(); };
    d?.addEventListener('pointerdown', off, true);
  } catch { /* the world is closing */ }
}

function chestSheet() {
  const p = active(); if (!p) return;
  const ready = chestReady(p), n = p.chestN || 0, week = RULES.chest, at = n % week.length;
  // The track shows every reward in advance: nothing here is a surprise or a gamble.
  const track = week.map((c, i) => `<li class="${(ready ? i < at : i <= (n - 1) % week.length) ? 'got' : i === at && ready ? 'now' : ''}"><b>${i + 1}</b><span><i class="coin" aria-hidden="true"></i>${c}</span></li>`).join('');
  sheet('chest', `<div class="chest-art ${ready ? 'ready' : ''}" id="chArt">${chestSvg(!ready)}</div><h2>${t('chestTitle')}</h2><p class="muted">${t('chestBody')}</p>
    <ol class="chest-track">${track}</ol><p id="chMsg" class="chest-msg">${ready ? '' : t('chestTomorrow')}</p>
    <div class="row-btns">${ready ? `<button class="btn primary" id="chGo">${t('chestOpen')}</button>` : ''}<button class="btn" data-close>${t('close')}</button></div>`);
  const go = document.getElementById('chGo');
  if (go) go.onclick = () => {
    if (!chestReady(p)) return; const c = week[at];
    p.chestDay = today(); p.chestN = n + 1; addCoins(p, c); played(p); saveShell(); fx('chest');
    $('#chArt').innerHTML = chestSvg(true); $('#chArt').classList.remove('ready'); $('#chMsg').textContent = t('chestGot').replace('{n}', String(c)) + ' ' + t('chestTomorrow');
    document.querySelectorAll('.chest-track li')[at]?.classList.replace('now', 'got'); go.remove();
    const hc = document.getElementById('hChest'); if (hc) { hc.innerHTML = chestSvg(true); hc.classList.replace('ready', 'open'); }
    confetti(reduceMotion); refreshPills();
    if (canDouble(p)) {
      const d = document.createElement('button'); d.className = 'btn'; d.id = 'chDbl'; d.textContent = t('dblBtn').replace('{n}', String(c));
      d.onclick = () => doubleCoins(p, c, d, () => { d.remove(); $('#chMsg').textContent = t('chestGot').replace('{n}', String(c * 2)) + ' ' + t('chestTomorrow'); });
      document.querySelector('#sheet .row-btns, .sheet .row-btns')?.prepend(d);
    }
  };
}

function hub() {
  expireAdFree();
  clearChip();
  const p = active(); if (!p) return players();
  setOutfit(p.wear);
  closeSheet();
  const dl = dailyFor(p), dt = dl ? dailyText(dl, getLang()) : null;
  // The card shows only while today's ask is open. Once it is done (or every lab is finished) it leaves the hub:
  // the reward toast already said "Curio of the day ✓", and a finished card only takes room.
  // Explorers can't read the ask yet: they get one big Play button with the lab's own picture.
  const young = isYoung(p), next = young ? nextLab(p) : undefined;
  const daily = next ? `<button class="bigplay" data-lab="${next.id}" aria-label="${t('go')}: ${esc(nm(next.name))}"><span class="dic">${next.icon}</span><b>${esc(nm(next.name))}</b><span class="tri" aria-hidden="true">▶</span></button>`
    : dt && !dl!.done ? `<div class="daily card"><span class="dic">${dt.icon}</span><div class="dtx"><small>${t('curioDay')} · ${esc(dt.who)}</small><p>${esc(dt.ask)}</p></div>
       <button class="btn primary" data-lab="${dt.lab.id}">${dt.lab.icon} ${t('go')}</button></div>` : '';
  const musicText = (on: boolean) => `${on ? '🎵' : '🔇'}${young ? '' : ` ${t(on ? 'musicOn' : 'musicOff')}`}`;
  $('#screen').innerHTML = `
    <div class="hub3d">
      <header class="topbar">
        <button class="pill who" id="hWho" aria-label="${t('switchPlayer')}"><span class="av">${p.avatar}</span><span class="nm">${esc(p.name || t(p.band))}</span>${streakOf(p) ? `<span class="streak" aria-label="${streakOf(p)} ${t(streakOf(p) === 1 ? 'streakDay' : 'streakDays')}">🔥${streakOf(p)}</span>` : ''}</button>
        <span class="grow"></span>
        <button class="pill coins" id="hCoins"></button>
        <button class="pill hearts" id="hHearts"></button>
        <button class="pill" id="hJournal" aria-label="${t('journal')}">📖<span class="long"> ${t('journal')}</span></button>
        <button class="pill" id="hParent" aria-label="${t('grownUps')}">👪<span class="long"> ${t('grownUps')}</span></button>
      </header>
      <div class="hubfoot" id="hubFoot">
        <div class="hubside">
          <div class="buddy"><button class="buddy-fig" id="hBuddy" aria-label="${MASCOT[getLang()]}">${mascot('happy')}</button><div class="bubble" id="hBubble" role="status"></div></div>
          <span class="hubtreats">${isWeekend() && mysteryLab(p) ? `<button class="gift ${p.mystWeek !== weekId() ? 'ready' : ''}" id="hGift" aria-label="${t('mystTitle')}">🎁</button>` : ''}
          <button class="chest ${chestReady(p) ? 'ready' : 'open'}" id="hChest" aria-label="${t('chestAria')}">${chestSvg(!chestReady(p))}</button></span>
        </div>
        ${daily}
        ${young ? '' : `<button class="btn" id="hAll">🗺️ ${t('allWorkshops')}</button>`}
        <div class="hubrow">${young ? `<button class="pill hmap" id="hAll" aria-label="${t('allWorkshops')}">🗺️</button>` : `<button class="pill hrules" id="hRules">ℹ️ ${t('rulesBtn')}</button>`}
          ${canFullscreen() ? `<button class="pill hfull" id="hFull" aria-label="${t('fullScreen')}">⛶</button>` : ''}
          <button class="pill hmusic" id="hMusic" aria-pressed="${S.sound && S.music !== false}" aria-label="${t('musicLbl')}">${musicText(S.sound && S.music !== false)}</button></div>
      </div>
    </div>`;
  $('#screen').classList.add('over-island');
  $('#hWho').onclick = () => players();
  $('#hCoins').onclick = () => coinsInfo();
  $('#hHearts').onclick = () => heartsInfo();
  $('#hJournal').onclick = () => journal();
  $('#hParent').onclick = () => gate(() => { parentCorner(); maybeAskReview(); });
  $('#hAll').onclick = () => allWorkshops();
  const ru = document.getElementById('hRules'); if (ru) ru.onclick = () => rules(); // Explorers: on the players screen
  const full = document.getElementById('hFull'); if (full) full.onclick = () => toggleFullscreen();
  // Computers: icon-only buttons show their name on hover.
  document.querySelectorAll<HTMLElement>('#screen button[aria-label]:not([title])').forEach(b => b.title = b.getAttribute('aria-label')!);
  $('#hMusic').onclick = () => {
    // Turning music on also turns sound back on, since music cannot play with all sound off.
    const on = !(S.sound && S.music !== false); S.music = on; if (on) S.sound = true; saveShell();
    music(on && !$('#islandHost').hidden);
    const b = $('#hMusic'); b.setAttribute('aria-pressed', String(on)); b.textContent = musicText(on);
  };
  wireLabs($('#hubFoot'));
  $('#hChest').onclick = () => chestSheet();
  const gift = document.getElementById('hGift'); if (gift) gift.onclick = () => mysterySheet();
  $('#hBuddy').onclick = () => buddyTap();
  if (young) { const bb = $('#hBubble'); bb.classList.add('tappable'); bb.onclick = () => buddyTap(); }
  showIsland(true);
  island!.setZones(zoneStates(p));
  const st = growthStage(p), fresh = st > (p.grown || 0);
  island!.setGrowth(st, fresh && p.grown !== undefined);
  island!.setStickers(stickersOf(p));
  buddyGreet(p, fresh ? st : 0);
  if (fresh || p.grown === undefined) { p.grown = st; saveShell(); }
  requestAnimationFrame(fitIsland);
  refreshPills();
  openLinkedLab(p);
}

/** Computers: on the island, ← → (or A D) walk between workshops, Enter or Space opens one,
 * 1-5 open a workshop straight away, F toggles full screen on the web. */
const KEY_ZONES: ZoneId[] = ['studio', 'kitchen', 'yard', 'garden', 'pond'];
function islandKeys(e: KeyboardEvent) {
  if (frame || !island || $('#islandHost').hidden || !$('#sheet').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const tgt = e.target as HTMLElement | null;
  if (tgt && /^(INPUT|TEXTAREA|SELECT)$/.test(tgt.tagName)) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'a' || k === 'd') {
    e.preventDefault();
    const id = island.focusStep(k === 'ArrowLeft' || k === 'a' ? -1 : 1);
    toast(`${t(id)} · ${t('keyOpen')}`);
  } else if ((k === 'Enter' || k === ' ') && tgt?.tagName !== 'BUTTON' && tgt?.tagName !== 'A') {
    if (island.openFocused()) e.preventDefault();
  } else if (/^[1-5]$/.test(k)) {
    const id = KEY_ZONES[+k - 1]; island.focusZone(id); zoneSheet(id);
  } else if (k === 'f' && canFullscreen()) toggleFullscreen();
}
/** Web: `?lang=hi` (from the lab pages) sets the language; on a first visit with no saves,
 * a browser set to Hindi starts in Hindi. The players screen keeps its EN/हिं button. */
function webLanguage() {
  try {
    const u = new URL(location.href), q = u.searchParams.get('lang');
    if (q === 'hi' || q === 'en') {
      S.lang = q; saveShell();
      u.searchParams.delete('lang'); history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } else if (!S.profiles.length && /^hi\b/i.test(navigator.language || '')) S.lang = 'hi';
  } catch { /* keep the saved language */ }
}
function canFullscreen() { return isWeb && !!document.fullscreenEnabled; }
function toggleFullscreen() {
  try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { /* refused */ }); } catch { /* not supported */ }
}

/** The web lab pages link to `…/play/curio-island/?lab=<id>`: open that lab once a player is on
 * the island. If it is made for another age band, say so (a grown-up can add a player for it). */
let linkedLab = (() => {
  try { const u = new URL(location.href), id = u.searchParams.get('lab'); if (id) { u.searchParams.delete('lab'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } return id; } catch { return null; }
})();
function openLinkedLab(p: Profile) {
  if (!linkedLab) return;
  const lab = LABS.find(l => l.id === linkedLab); linkedLab = null;
  if (!lab) return;
  if (labsFor(p.band).includes(lab)) { setTimeout(() => enterWorld(lab), 400); return; }
  const band = (['explorer', 'tinkerer', 'inventor'] as const).find(b => labsFor(b).includes(lab));
  toast(t('labOtherBand').replace('{lab}', lab.name[getLang()]).replace('{band}', band ? t(band) : ''), 'bad');
}

const ZONE_SUBJECT: Record<ZoneId, Lab['subject']> = { studio: 'colour', kitchen: 'chem', yard: 'phy', garden: 'math', pond: 'bio' };
function zoneLabs(p: Profile, z: ZoneId) { return labsFor(p.band).filter(l => ZONE_OF[l.subject] === z); }
function zoneStates(p: Profile): ZoneState[] {
  return (Object.keys(ZONE_SUBJECT) as ZoneId[]).map(z => {
    const labs = zoneLabs(p, z);
    const done = labs.reduce((s, l) => s + labProgress(l, readSlot(p.id, l.world)), 0), tot = labs.reduce((s, l) => s + l.progress.total, 0);
    return { id: z, label: t(z), icon: isYoung(p) ? HOUSE[z] : undefined, progress: tot ? done / tot : 0, locked: !labs.length, badge: !labs.length ? t('soonBadge') : labs.some(l => NEW_LABS.has(l.id) && !labProgress(l, readSlot(p.id, l.world))) ? t('labNew') : undefined };
  });
}
function zoneSheet(z: ZoneId) {
  const p = active(); if (!p) return;
  const young = isYoung(p), labs = zoneLabs(p, z), soon = young ? [] : COMING[p.band].filter(c => ZONE_OF[c.subject] === z);
  sheet('zone', `<h2>${young ? `${HOUSE[z]} ` : ''}${t(z)}</h2><div class="labs in-sheet">${openFirst(labs).map(l => labCard(l, p)).join('')}${soon.map(soonCard).join('')}</div>
    <div class="row-btns"><button class="btn primary" data-close>${closeText(p)}</button></div>`);
  if (young) speak(spoken(z));
  wireLabs($('.sheet'));
}
const SUBJ_ORDER: Lab['subject'][] = ['colour', 'chem', 'phy', 'math', 'bio'];
const SUBJ_ICON: Record<string, string> = { colour: '🎨', chem: '⚗️', phy: '⚡', math: '🔢', bio: '🌱' };
function allWorkshops() {
  const p = active(); if (!p) return;
  const mine = labsFor(p.band), young = isYoung(p);
  // Explorers: one wall of pictures, no subject headings and nothing they can't open yet.
  const body = young ? `<div class="labs in-sheet">${openFirst(mine).map(l => labCard(l, p)).join('')}</div>` : SUBJ_ORDER.map(sj => {
    const labs = mine.filter(l => l.subject === sj), soon = COMING[p.band].filter(c => c.subject === sj); if (!labs.length && !soon.length) return '';
    const fin = labs.filter(l => labProgress(l, readSlot(p.id, l.world)) >= l.progress.total).length;
    return `<h3 class="subjhead s-${sj}"><span>${SUBJ_ICON[sj]} ${t(('subj_' + sj) as Key)}</span><small>${fin}/${labs.length} ⭐</small></h3>
      <div class="labs in-sheet">${openFirst(labs).map(l => labCard(l, p)).join('')}${soon.map(soonCard).join('')}</div>`;
  }).join('');
  sheet('all', `<h2>${young ? '🗺️ ' : ''}${t('allWorkshops')}</h2>${body}<div class="row-btns"><button class="btn primary" data-close>${closeText(p)}</button></div>`);
  if (young) speak(SHERU.pick[getLang()]);
  wireLabs($('.sheet'));
}
function showIsland(on: boolean) {
  const host = $('#islandHost');
  if (on && !island) island = createIsland(host, z => zoneSheet(z), reduceMotion);
  host.hidden = !on; island?.pause(!on); syncBanner(on); music(on && S.sound && S.music !== false);
  if (!on) $('#screen').classList.remove('over-island');
}
function fitIsland() {
  if (!island || $('#islandHost').hidden) return;
  const w = innerWidth, h = innerHeight, top = $('.topbar').getBoundingClientRect().bottom + 8, foot = $('#hubFoot').getBoundingClientRect().top - 8;
  island.fit(w, h, top, h - foot, uiScale());
}
window.addEventListener('resize', () => requestAnimationFrame(fitIsland));

/* =================================================================== worlds */
let opening = false;
/** Open a lab. Its world page may still be downloading on the web, so wait for it first. */
function enterWorld(lab: Lab) {
  if (!active() || opening || current) return;
  if (!labOpen(lab.id)) { lockSheet(lab.id); return; }
  opening = true;
  loadWorld(lab.world).then(
    () => { opening = false; openWorld(lab); },
    () => { opening = false; toast(t('netErr'), 'bad'); },
  );
}

function openWorld(lab: Lab) {
  const p = active(); if (!p || current) return;
  silence();
  const patch: Record<string, unknown> = lab.world !== 'colour'
    ? { tab: lab.id, sound: S.sound, voice: S.voice !== false }
    : { mode: p.band, lang: S.lang, sound: S.sound };
  loadWorldSave(p.id, lab.world, patch);
  current = { lab, world: lab.world, pid: p.id }; missesThisVisit = 0; lastLabId = lab.id;
  $('#wLab').textContent = `${lab.icon} ${nm(lab.name)}`;
  // set each time, as the language can change between labs
  $('#wBackTxt').textContent = t('island'); $('#wBack').setAttribute('aria-label', t('back'));
  $('#wHelpTxt').textContent = ' ' + t('example'); $('#wHelp').setAttribute('aria-label', t('example'));
  $('#world').hidden = false; $('#screen').hidden = true; showIsland(false);
  setWorldLang(S.lang);
  frame = mountWorld($('#worldHost'), lab.world);
  refreshPills();
  if (!(p.ex || []).includes(lab.id) && EXAMPLES[lab.id]) { (p.ex = p.ex || []).push(lab.id); saveShell(); setTimeout(() => current && help(current.lab, true), 700); }
}

let stopHand: (() => void) | null = null;
/** Explorers are shown, not told: a hand points at what to tap and one short line is said. Everyone else gets the worked example. */
function help(lab: Lab, first = false) {
  const win = frame?.contentWindow;
  if (!isYoung(active()) || !win || !HOW[lab.id]) { example(lab, first); return; }
  stopHand?.();
  stopHand = pointHand(win, () => speak(HOW[lab.id][getLang()]), () => { stopHand = null; silence(); });
}

/** A worked example for the lab, shown the first time a player opens it and from the "?" button. */
function example(lab: Lab, first = false) {
  const ex = (S.lang === 'hi' && EXAMPLES_HI[lab.id]) || EXAMPLES[lab.id]; if (!ex) return;
  sheet('example', `<div class="big-ic">${lab.icon}</div><h2>${t('example')}: ${esc(ex.title)}</h2>
    <ol class="exsteps">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>${ex.tip ? `<p class="muted">💡 ${esc(ex.tip)}</p>` : ''}
    <div class="row-btns"><button class="btn primary" data-close>${t('gotIt')}</button></div>
    <p class="muted center"><button class="link" id="exBug">🐞 ${t('bugLink')}</button></p>`);
  $('#exBug').onclick = () => gate(() => reportProblem(lab.id));
  if (first) $('.sheet').querySelector<HTMLElement>('[data-close]')!.addEventListener('click', () => setTimeout(pointControls, 250));
}

/** First visit to a lab: after the worked example, make the lab's controls glow for a few seconds and say where they are,
 * because on a phone they sit at the bottom of the screen, far from the task at the top (beside the picture when it is on its side). */
function pointControls() {
  const d = frame?.contentDocument; if (!d || !current) return;
  // a lab with nothing in its tray (its controls are on the picture) gets no tip
  const el = [...d.querySelectorAll<HTMLElement>('.hud-bottom .dock:not([hidden]), .hud-bottom .mixbar, #ctrl, #tray')].find(x => x.childElementCount && x.getBoundingClientRect().height);
  if (!el) return;
  if (!d.getElementById('curio-point-css')) {
    const st = d.createElement('style'); st.id = 'curio-point-css';
    st.textContent = '.curio-point{animation:curio-point .9s ease-in-out 5;border-radius:18px}@keyframes curio-point{0%,100%{box-shadow:0 0 0 0 rgba(255,210,63,0)}50%{box-shadow:0 0 0 6px rgba(255,210,63,.95),0 0 26px 8px rgba(255,210,63,.6)}}@media (prefers-reduced-motion:reduce){.curio-point{animation:none;box-shadow:0 0 0 5px #ffd23f}}';
    d.head.appendChild(st);
  }
  el.classList.add('curio-point'); setTimeout(() => el.classList.remove('curio-point'), 4800);
  const r = el.getBoundingClientRect(), W = d.documentElement.clientWidth, side = r.width < W * 0.6 && (r.left > W * 0.4 || r.right < W * 0.6);
  toast(side ? `${r.left > W * 0.4 ? '👉' : '👈'} ${t('controlsSide')}` : `👇 ${t('controlsHere')}`);
}

function leaveWorld() {
  if (!current) return;
  stopHand?.(); silence();
  try { const raw = localStorage.getItem(WORLD_SAVE_KEY[current.world]); storeWorldSave(current.pid, current.world, raw); } catch { /* ignore */ }
  unmountWorld(frame); frame = null; current = null;
  $('#world').hidden = true; $('#screen').hidden = false;
  hub(); checkBadges();
  const finished = levelThisVisit; levelThisVisit = false; levelSinceBreak = false;
  maybeInterstitial(finished);
}

/** Ads only at natural breaks: starting the next level after finishing one, or leaving a lab (sooner after a finished
 * level). None in the first minutes, spaced out, capped per session. On iOS and the web, leaving a lab brings one only
 * if a level was finished there. */
function maybeInterstitial(afterLevel = false) {
  if (S.adFree || !realAds || !adsOn) return;
  if ((isIOS || isWeb) && !afterLevel) return;
  const now = Date.now();
  if (now - sessionStart < RULES.ads.quietStartSec * 1000) return;
  if (adsShown >= RULES.ads.maxPerSession) return;
  const gap = (afterLevel ? RULES.ads.levelGapSec : RULES.ads.gapSec) * 1000;
  if (lastAd && now - lastAd < gap) return;
  lastAd = now; adsShown++; send({ t: 'interstitial' });
}

/** A small banner under the island hub and Parent Corner only (Android; iOS has no banner): never in a lab, never in the first minutes, never with Ad-free.
 * Its space is kept from the moment the hub shows, so nothing moves under a child's finger when the ad arrives. */
function syncBanner(hubShown: boolean) {
  clearTimeout(bannerTimer);
  const parentOpen = !$('#sheet').hidden && $('#sheet').dataset.kind === 'parent';
  const want = (hubShown || parentOpen) && !S.adFree && realAds && adsOn && !isIOS;
  const wait = RULES.ads.quietStartSec * 1000 - (Date.now() - sessionStart);
  const mode: 'off' | 'space' | 'ad' = !want ? 'off' : wait > 0 ? 'space' : 'ad';
  if (want && wait > 0) bannerTimer = window.setTimeout(() => syncBanner(!$('#islandHost').hidden), wait + 500);
  if (mode === bannerMode) return;
  bannerMode = mode; send({ t: 'banner', mode });
}

function onBack() {
  if (!backStep()) send({ t: 'exit' });
}

/** One step back inside the game (close a panel, leave a lab, back to players). False when there is nowhere left to go. */
function backStep(): boolean {
  if (!$('#sheet').hidden) { closeSheet(); return true; }
  if (frame) { if (worldDialogOpen(frame)) worldEscape(frame); else leaveWorld(); return true; }
  if (active() && $('#screen').querySelector('.hub3d')) { players(); return true; }
  if ($('#screen').querySelector('.form') && S.profiles.length) { players(); return true; }
  return false;
}

/** In a browser, the Back button (or swipe) steps back inside the game like Android's Back
 * button, instead of leaving the page mid-lab. A spare history entry is kept for it; browsers
 * only honour one added after a tap, so it is re-armed on the next tap. */
function browserBack() {
  let armed = false;
  const arm = () => { if (!armed) { armed = true; history.pushState({ curio: 1 }, ''); } };
  window.addEventListener('pointerdown', arm, true);
  window.addEventListener('popstate', () => {
    if (!armed) return;
    armed = false;
    if (!backStep()) history.back();
  });
}

/* =================================================================== coins and hearts */
function refreshPills() {
  const p = active(); if (!p) return;
  regen(p);
  const c = `<i class="coin" aria-hidden="true"></i>${p.coins}`;
  const h = `❤️ ${p.hearts}${p.hearts < RULES.maxHearts ? `<small>${mmss(msToNextHeart(p))}</small>` : ''}`;
  document.querySelectorAll('#hCoins,#wCoins').forEach(e => { const up = e.getAttribute('data-n') !== null && +e.getAttribute('data-n')! < p.coins; e.innerHTML = c; e.setAttribute('data-n', String(p.coins)); e.setAttribute('aria-label', `${t('coins')}: ${p.coins}`); if (up) { e.classList.remove('bump'); void (e as HTMLElement).offsetWidth; e.classList.add('bump'); } });
  // Explorers (4 to 7) never lose hearts, so a hearts counter would only puzzle them.
  document.querySelectorAll<HTMLElement>('#hHearts,#wHearts').forEach(e => { e.hidden = p.band === 'explorer'; e.innerHTML = h; e.setAttribute('aria-label', `${t('hearts')}: ${p.hearts}`); });
  const live = document.getElementById('ohTimer'); if (live) live.textContent = p.hearts > 0 ? '' : mmss(msToNextHeart(p));
  if (p.hearts > 0) lastOut = 0; // got a heart back: the next time they run out, show the sheet again
  if (p.hearts > 0 && $('#sheet').dataset.kind === 'out') closeSheet();
}

function coinsInfo() {
  const p = active(); if (!p) return;
  sheet('coins', `<div class="big-ic"><i class="coin big" aria-hidden="true"></i></div><h2>${t('coinsTitle')}: ${p.coins}</h2><p>${t('coinsBody')}</p>
    <ul class="rules"><li>+${RULES.coins.level} · ${t('levelDone')}</li><li>+${RULES.coins.star} · ${t('star')}</li><li>+${RULES.coins.discovery} · ${t('newDiscovery')}</li><li>+${RULES.coins.correct} · ${t('correct')}</li></ul>
    <div class="row-btns"><button class="btn primary" data-close>${t('ok')}</button></div>`);
}

function heartsInfo() {
  const p = active(); if (!p) return; regen(p);
  if (p.hearts === 0) return outOfHearts();
  sheet('hearts', `<div class="big-ic">${'❤️'.repeat(p.hearts)}<span class="empty">${'♥'.repeat(RULES.maxHearts - p.hearts)}</span></div><h2>${t('heartsTitle')}</h2><p>${t('heartsBody')}</p>
    ${p.hearts < RULES.maxHearts ? `<p class="muted">${t('nextHeart')} <b>${mmss(msToNextHeart(p))}</b></p>` : `<p class="muted">${t('full')}</p>`}
    <div class="row-btns"><button class="btn primary" data-close>${t('ok')}</button></div>`);
}

let adId = 0;
function outOfHearts() {
  const p = active(); if (!p) return; regen(p);
  const left = adHeartsLeft(p), canAd = rewardsOn() && !S.adFree && left > 0;
  sheet('out', `<div class="big-ic lion">${mascot('sleep')}</div><h2>${t('outTitle')}</h2><p>${t('outBody')}</p><p class="muted">${t('chestRest')}</p>
    <p class="muted">${t('waitIn')} <b id="ohTimer">${mmss(msToNextHeart(p))}</b></p>
    <div class="col-btns">
      <button class="btn" id="ohBuy" ${p.coins < RULES.heartCost ? 'disabled' : ''}><i class="coin" aria-hidden="true"></i>${(p.coins < RULES.heartCost ? t('needCoins') : t('buyHeart')).replace('{cost}', String(RULES.heartCost))}</button>
      ${rewardsOn() && !S.adFree ? `<button class="btn" id="ohAd" ${canAd ? '' : 'disabled'}>▶ ${left > 0 ? `${t('watchAd')} (${left} ${t('adsLeft')})` : t('noAdsLeft')}</button>` : ''}
      <button class="btn primary" data-close>${t('keepExploring')}</button>
    </div>`);
  $('#ohBuy').onclick = () => { if (buyHeart(p)) { toast(`+1 ❤️ ${t('gotHeart')}`); refreshPills(); closeSheet(); } };
  const ad = document.getElementById('ohAd');
  if (ad) ad.onclick = () => {
    const id = ++adId; (ad as HTMLButtonElement).disabled = true; ad.textContent = t('adLoading');
    const off = (m: { t: string; id?: number; ok?: boolean }) => {
      if (m.t !== 'rewarded' || m.id !== id) return;
      if (m.ok) { countAdHeart(p); gainHeart(p); toast(`+1 ❤️ ${t('thanksAd')}`); refreshPills(); closeSheet(); }
      else { toast(t('adFailed'), 'bad'); outOfHearts(); }
    };
    onNative(off as never); send({ t: 'rewarded', id });
  };
}

/** The free version's friendly stop when a child taps a locked lab. They can pick another lab or fetch a grown-up; the
 * trial and the unlock are only behind the parent gate. */
function lockSheet(labId: string) {
  if (!$('#sheet').hidden && $('#sheet').dataset.kind === 'lock') return;
  const lab = LABS.find(l => l.id === labId), name = lab ? `${lab.icon} ${nm(lab.name)}` : '';
  sheet('lock', `<div class="big-ic">🔒</div><h2>${t('lockTitle')}</h2><p>${t('lockBody').replace('{lab}', esc(name))}</p>
    <div class="col-btns"><button class="btn primary" id="lkBack">${t('lockOther')}</button><button class="btn" id="lkAsk">👪 ${t('grownUps')}</button></div>`);
  $('#lkBack').onclick = () => { closeSheet(); if (current) leaveWorld(); allWorkshops(); };
  $('#lkAsk').onclick = () => gate(parentCorner);
}

/** What a purchase gives and the button for it, for the highlighted card at the top of Parent Corner. The price is the store's own. */
const buyBlock = (perks: Key[], label: Key) => `<ul class="perks">${perks.map(k => `<li>${t(k)}</li>`).join('')}</ul><button class="btn primary" id="pcBuy">${t(label)}${priceTag()}</button><p class="muted">${t('payOnce')}</p>`;

/** Parent Corner on the free version (iOS): what is free, the 7-day trial and the one-time unlock, all behind the parent gate.
 * Before the trial starts it says how long it lasts, what locks again afterwards and what the unlock costs. */
function fullSection() {
  const end = S.trialEnd || 0, now = Date.now(), left = Math.max(1, Math.ceil((end - now) / 86_400_000));
  const when = fmtDate(end);
  const trial = end > now ? `<p class="trial">⏳ ${t('trialLeft').replace('{n}', left === 1 ? t('trialDay') : t('trialDays').replace('{n}', String(left))).replace('{date}', esc(when))}</p>`
    : end ? `<p class="muted">${t('trialOver')}</p>`
    : `<p class="muted">${price ? tn('trialNote').replace('{price}', priceHtml()) : tn('trialNote').replace('{price}, ', '')}</p><div class="row-btns left"><button class="btn" id="pcTrial">${tn('trialStart')}</button></div>`;
  return `<section${S.adFree ? '' : ' class="buycard"'}><h3>${t('fullTitle')}</h3>${S.adFree ? `<p>${t('fullOwned')}</p>`
    : `${buyBlock(['perkLabs', 'perkReports', 'perkHearts'], 'fullBuy')}${trial}<p class="muted">${t('fullFree').replace('{n}', String(FREE_LABS.size))}</p>`}
    <button class="link" id="pcRestore">${t('restore')}</button>${offerCodesOn && !S.adFree ? ` <button class="link" id="pcOffer">${t('offerCodeBtn')}</button>` : ''}</section>`;
}

/** Out of free hints today: offer a short ad, or keep trying. Opt-in only; closing the sheet changes nothing. */
function hintAsk(p: Profile, open: () => void, show = false) {
  sheet('hint', `<div class="big-ic${show ? ' lion' : ''}">${show ? mascot('think') : '💡'}</div><h2>${t(show ? 'showTitle' : 'hintTitle')}</h2><p>${show ? t('showBody') : t('hintBody').replace('{n}', String(RULES.freeHintsPerDay))}</p>
    <div class="row-btns"><button class="btn" data-close>${t('hintNo')}</button><button class="btn primary" id="hiAd">▶ ${t(show ? 'showAd' : 'hintAd')}</button></div>`);
  const b = $('#hiAd') as HTMLButtonElement;
  b.onclick = () => {
    const id = ++adId; b.disabled = true; b.textContent = t('adLoading');
    const off = (m: { t: string; id?: number; ok?: boolean; noAd?: boolean }) => {
      if (m.t !== 'rewarded' || m.id !== id) return;
      closeSheet();
      if (m.ok) { hintUse(p, 'ad'); saveShell(); open(); toast(`💡 ${t('thanksAd')}`); }
      // No ad network had an ad (common where kids' ads are scarce): not the child's fault, so the hint or "Show me"
      // they asked for plays anyway. It still counts toward the daily limit. Closing an ad early gives nothing.
      else if (m.noAd) { hintUse(p, 'ad'); saveShell(); open(); toast(`🎁 ${t('noAdFree')}`); }
      else toast(t('adFailed'), 'bad');
    };
    onNative(off as never); send({ t: 'rewarded', id });
  };
}

/* =================================================================== journal */
function journal() {
  const p = active(); if (!p) return;
  const labs = labsFor(p.band);
  const rows = labs.map(l => { const n = labProgress(l, readSlot(p.id, l.world)), tot = l.progress.total;
    return `<div class="jrow s-${l.subject}"><span class="ic">${l.icon}</span><span class="jt"><b>${esc(nm(l.name))}</b><span class="bar"><i style="width:${Math.round(100 * n / tot)}%"></i></span></span><span class="cnt">${n}/${tot}</span></div>`; }).join('');
  const bg = badgesOf(p), zs = zoneStates(p).filter(z => !z.locked);
  const badges = `<div class="badges">${zs.map(z => bg[z.id] === 3 ? `<button class="bdg cert-btn" data-cert="${z.id}"><b>🥇</b><small>${esc(z.label)}</small><em>📜 ${t('certOpen')}</em></button>` : `<span class="bdg ${bg[z.id] ? '' : 'off'}"><b>${bg[z.id] ? BADGE_ICON[bg[z.id]] : '🏅'}</b><small>${esc(z.label)}</small></span>`).join('')}</div>`;
  const ownW = p.wearOwn || [], wearing = p.wear || {};
  const wardrobe = `<div class="wardrobe"><div class="ward-lion" id="jLion">${mascot('happy', '', wearing)}</div><div class="ward-items">${WEAR.map(w => ownW.includes(w.id)
    ? `<button class="wear got" data-wear="${w.id}" aria-pressed="${wearing[w.slot] === w.id}"><span class="wi ${w.slot}">${mascot('happy', '', { [w.slot]: w.id })}</span><small>${esc(nm(w))}</small></button>`
    : `<button class="wear" data-wear="${w.id}"><span class="wi ${w.slot}">${mascot('happy', '', { [w.slot]: w.id })}</span><small>${esc(nm(w))}</small><em>${w.streak ? `🔥 ${w.streak}` : `<i class="coin" aria-hidden="true"></i>${w.cost}`}</em></button>`).join('')}</div></div>`;
  const own = stickersOf(p);
  const book = `<div class="stickers">${STICKERS.map(st => own.includes(st) ? `<span class="stk got">${st}</span>` : `<button class="stk" data-stk="${st}" aria-label="${t('stickerBuy')}"><b>${st}</b><small><i class="coin" aria-hidden="true"></i>${STICKER_COST}</small></button>`).join('')}</div>`;
  const streak = streakOf(p);
  sheet('journal', `<h2>${t('journalTitle')}</h2>${streak ? `<p class="streakline">🔥 ${streak} ${t(streak === 1 ? 'streakDay' : 'streakDays')}${STREAK_GIFTS.find(g => g.days > streak) ? ` · ${t('streakNext').replace('{n}', String(STREAK_GIFTS.find(g => g.days > streak)!.days))}` : ''}</p>` : ''}<h3>${t('badgesTitle')}</h3>${badges}<h3>${t('wardTitle')}</h3><p class="muted">${t('wardNote')}</p>${wardrobe}<h3>${t('stickersTitle')} · ${own.length}/${STICKERS.length}</h3><p class="muted">${t('stickersNote').replace('{cost}', String(STICKER_COST))}</p>${book}<h3>${t('labsTitle')}</h3><div class="jlist">${rows}</div><div class="row-btns"><button class="btn" id="jRules">ℹ️ ${t('rulesBtn')}</button><button class="btn" id="jReset">↺ ${t('resetBtn')}</button><button class="btn primary" data-close>${t('close')}</button></div>`);
  $('#jRules').onclick = () => rules();
  document.querySelectorAll<HTMLElement>('[data-stk]').forEach(b => b.onclick = () => {
    if (p.coins < STICKER_COST) { toast(t('stickerNeed').replace('{cost}', String(STICKER_COST)), 'bad'); return; }
    addCoins(p, -STICKER_COST); addSticker(p, b.dataset.stk!); saveShell(); refreshPills(); confetti(reduceMotion); fx('wear'); island?.setStickers(stickersOf(p)); toast(t('stickerPlaced')); journal();
  });
  document.querySelectorAll<HTMLElement>('[data-cert]').forEach(b => b.onclick = () => { const z = zs.find(x => x.id === b.dataset.cert); if (z) certSheet(z); });
  document.querySelectorAll<HTMLElement>('[data-wear]').forEach(b => b.onclick = () => {
    const w = WEAR.find(x => x.id === b.dataset.wear)!; p.wearOwn = p.wearOwn || []; p.wear = p.wear || {};
    if (!p.wearOwn.includes(w.id)) {
      if (w.streak) { toast(t('streakLocked').replace('{n}', String(w.streak)), 'bad'); return; }
      if (p.coins < w.cost) { toast(t('stickerNeed').replace('{cost}', String(w.cost)), 'bad'); return; }
      addCoins(p, -w.cost); p.wearOwn.push(w.id); p.wear[w.slot] = w.id; confetti(reduceMotion);
    } else if (p.wear[w.slot] === w.id) delete p.wear[w.slot]; else p.wear[w.slot] = w.id;
    saveShell(); setOutfit(p.wear); fx('wear'); refreshPills();
    const hb = document.getElementById('hBuddy'); if (hb) hb.innerHTML = mascot('happy');
    const top = $('.sheet').scrollTop; journal(); $('.sheet').scrollTop = top;
  });
  $('#jReset').onclick = () => gate(() => resetAsk(p));
}

function resetAsk(p: Profile) {
  sheet('reset', `<div class="big-ic">↺</div><h2>${t('resetTitle')}</h2><p>${t('resetBody').replace('{name}', esc(p.name || t(p.band)))}</p>
    <div class="row-btns"><button class="btn" data-close>${t('cancel')}</button><button class="btn danger" id="rsGo">${t('resetDo')}</button></div>`);
  $('#rsGo').onclick = () => { resetProgress(p); closeSheet(); hub(); toast(t('resetDone')); };
}

/** Before the Ad-free purchase, a grown-up may leave an email (optional) for receipts and news. */
function emailAsk() {
  if (S.parentEmail) { send({ t: 'buyAdFree' }); return; }
  sheet('email', `<div class="big-ic">✉️</div><h2>${t('emailTitle')}</h2><p>${t('emailBody')}</p>
    <input id="emIn" class="input" type="email" inputmode="email" autocomplete="email" maxlength="254" placeholder="parent@example.com" aria-label="${t('emailTitle')}">
    <p class="err" id="emErr" hidden>${t('emailBad')}</p><p class="muted">${t('emailConsent')}</p>
    <div class="row-btns"><button class="btn" id="emSkip">${t('emailSkip')}</button><button class="btn primary" id="emGo">${t('emailGo')}</button></div>`);
  $('#emSkip').onclick = () => { S.parentEmail = 'skipped'; saveShell(); parentCorner(); send({ t: 'buyAdFree' }); };
  $('#emGo').onclick = () => {
    const v = ($('#emIn') as HTMLInputElement).value.trim();
    if (!validEmail(v)) { $('#emErr').hidden = false; return; }
    S.parentEmail = 'given'; saveShell(); void saveParentEmail(v, getLang()); parentCorner(); send({ t: 'buyAdFree' });
  };
}

/** Before the first Tinkerer or Inventor starts: three picture cards instead of a page of rules. "How to play" still opens the full rules. */
const OB: { ic: string; tk: Key; bk: Key; bg: string }[] = [
  { ic: mascot('wave'), tk: 'ob1T', bk: 'ob1B', bg: 'linear-gradient(160deg,#bfe9ff,#7fd0c9)' },
  { ic: '🪙', tk: 'ob2T', bk: 'ob2B', bg: 'linear-gradient(160deg,#fff1bf,#ffcf5c)' },
  { ic: '❤️', tk: 'ob3T', bk: 'ob3B', bg: 'linear-gradient(160deg,#ffd9e2,#ff9fb4)' },
];
function onboard(then: () => void, i = 0) {
  const c = OB[i], last = i === OB.length - 1;
  const dots = OB.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('');
  sheet('rules', `<div class="ob-art" style="background:${c.bg}" aria-hidden="true"><span>${c.ic}</span></div>
    <p class="ob-step">${t('obStep').replace('{n}', String(i + 1))}</p><h2>${t(c.tk)}</h2><p class="ob-body">${t(c.bk)}</p>
    <div class="ob-dots" aria-hidden="true">${dots}</div>
    <div class="row-btns ob-btns">${last ? '' : `<button class="btn" id="obSkip">${t('obSkip')}</button>`}<button class="btn primary" id="${last ? 'ruOk' : 'obNext'}">${t(last ? 'obGo' : 'obNext')}</button></div>`);
  const done = () => { S.seenRules = true; saveShell(); closeSheet(); then(); };
  if (last) $('#ruOk').onclick = done;
  else { $('#obNext').onclick = () => onboard(then, i + 1); $('#obSkip').onclick = done; }
}

/** The "how it works" page: shown once on first launch, and from the player screen and Journal. */
function rules(first = false) {
  const f = (k: Key) => t(k).replace('{level}', String(RULES.coins.level)).replace('{star}', String(RULES.coins.star)).replace('{disc}', String(RULES.coins.discovery))
    .replace('{ok}', String(RULES.coins.correct)).replace('{daily}', String(RULES.coins.daily)).replace('{max}', String(RULES.maxHearts)).replace('{min}', String(RULES.refillMin))
    .replace('{cost}', String(RULES.heartCost)).replace('{ads}', String(RULES.adHeartsPerDay));
  sheet('rules', `<h2>${t('rulesTitle')}</h2>
    <div class="rulelist"><p><i class="coin" aria-hidden="true"></i> ${f('rulesCoins')}</p><p>❤️ ${f('rulesHearts')}</p><p>💔 ${f(adsOn ? 'rulesBuy' : 'rulesBuyNoAds')}</p><p class="muted">👪 ${f(adsOn ? 'rulesGrown' : 'rulesGrownNoAds')}</p></div>
    <div class="row-btns"><button class="btn primary" id="ruOk">${t('gotIt')}</button></div>`);
  $('#ruOk').onclick = () => { if (first || !S.seenRules) { S.seenRules = true; saveShell(); } closeSheet(); };
  if (first) { S.seenRules = true; saveShell(); }
}

/* =================================================================== parents */
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** Hindi number words 0–88 (the gate never goes higher). */
const HI_NUM = 'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी'.split(' ');
function gate(then: () => void) {
  const a = 21 + Math.floor(Math.random() * 68), b = 3 + Math.floor(Math.random() * 7);
  const hi = getLang() === 'hi';
  const aw = hi ? HI_NUM[a] : a % 10 ? `${TENS[Math.floor(a / 10)]}-${WORDS[a % 10]}` : TENS[a / 10];
  sheet('gate', `<h2>${t('gateTitle')}</h2><p>${t('gateBody')}</p><p class="gate-q">${aw} × ${hi ? HI_NUM[b] : WORDS[b]} = ?</p>
    <input id="gIn" class="input num" inputmode="numeric" autocomplete="off" maxlength="4" aria-label="Answer">
    <p class="err" id="gErr" hidden>${t('gateWrong')}</p>
    <div class="row-btns"><button class="btn" data-close>${t('cancel')}</button><button class="btn primary" id="gOk">${t('ok')}</button></div>`);
  const go = () => { if (Number(($('#gIn') as HTMLInputElement).value) === a * b) { closeSheet(); then(); } else { $('#gErr').hidden = false; ($('#gIn') as HTMLInputElement).value = ''; } };
  $('#gOk').onclick = go; ($('#gIn') as HTMLInputElement).onkeydown = e => { if (e.key === 'Enter') go(); };
  setTimeout(() => ($('#gIn') as HTMLInputElement)?.focus(), 50);
}

/** The free iOS version shows a sample report; each child's own report comes with the purchase, not with the trial. */
const reportOpen = () => !locksOn || S.adFree;

/** How far the made-up child in the sample report is in each lab (repeats down the list of labs). */
const SAMPLE_PROGRESS = [1, 0.5, 1, 0.25, 0];

/** A child's progress report. With `sample`, a made-up child in the same age group, marked as a sample, and the unlock. */
function report(child: Profile, sample = false) {
  const p: Profile & { best?: number } = sample ? { ...child, name: t('repSampleName'), avatar: '🦁', levels: {}, quiz: { math: [18, 20], chem: [15, 18], phy: [9, 14] }, best: 9 } : child;
  const mine = labsFor(p.band), prog = (l: Lab) => sample ? Math.round(l.progress.total * SAMPLE_PROGRESS[mine.indexOf(l) % SAMPLE_PROGRESS.length]) : labProgress(l, readSlot(p.id, l.world));
  const fin = mine.filter(l => prog(l) >= l.progress.total), open = mine.filter(l => prog(l) < l.progress.total);
  const levels = sample ? mine.reduce((n, l) => n + (l.progress.kind === 'found' ? 0 : prog(l)), 0) : Object.keys(p.levels).length;
  const subs = (['colour', 'chem', 'phy', 'math', 'bio'] as const).map(s => { const ls = mine.filter(l => l.subject === s); const d = ls.reduce((a, l) => a + Math.min(prog(l), l.progress.total), 0), tot = ls.reduce((a, l) => a + l.progress.total, 0); return { s, n: ls.filter(l => prog(l) >= l.progress.total).length, c: ls.length, f: tot ? d / tot : 0 }; }).filter(x => x.c);
  const quiz = p.quiz || {}, qs = Object.entries(quiz).filter(([, v]) => v[1] >= 3).map(([s, v]) => ({ s, r: v[0] / v[1] })).sort((a, b) => b.r - a.r);
  const qr = Object.values(quiz).reduce((a, v) => a + v[0], 0), qt = Object.values(quiz).reduce((a, v) => a + v[1], 0), pct = qt ? Math.round(100 * qr / qt) : 0;
  const best = p.best || 0, st = sample ? 6 : streakOf(p), nm = p.name || t(p.band);
  const nxt = open.slice(0, 3).map(l => `<li>${l.icon} ${esc(l.name[S.lang])}</li>`).join('');
  const text = t('repText').replace('{n}', nm).replace('{t}', String(mine.length)).replace('{f}', String(fin.length)).replace('{l}', String(levels)).replace('{s}', String(st)).replace('{a}', String(pct));
  sheet('report', `<h2>${p.avatar} ${esc(nm)} · ${t('repTitle')}</h2>
    ${sample ? `<p class="repsample"><b>${t('repSample')}</b> ${t('repSampleNote')}</p>` : ''}
    <div class="rep">
      <div class="repgrid"><div><b>${fin.length}/${mine.length}</b><small>${t('repLabs')}</small></div><div><b>${levels}</b><small>${t('repLevels')}</small></div><div><b>🔥 ${st}</b><small>${t('repStreak')} · ${t('repBest')} ${best}</small></div></div>
      <h3>${t('repSubj')}</h3>${subs.map(x => `<div class="repbar"><span>${t(('subj_' + x.s) as 'subj_math')} <small>${x.n}/${x.c}</small></span><i><u style="width:${Math.round(x.f * 100)}%"></u></i></div>`).join('')}
      <h3>${t('repQuiz')}</h3>${qt ? `<p><b>${pct}%</b> ${t('repRight')} (${qr}/${qt})</p>${qs.length > 1 ? `<p>👍 ${t('repStrong')}: <b>${t(('subj_' + qs[0].s) as 'subj_math')}</b><br>💪 ${t('repPractice')}: <b>${t(('subj_' + qs[qs.length - 1].s) as 'subj_math')}</b></p>` : ''}` : `<p class="muted">${t('repNoQuiz')}</p>`}
      <h3>${t('repNext')}</h3>${nxt ? `<ul>${nxt}</ul>` : `<p>${t('repAllDone')}</p>`}
    </div>
    <div class="row-btns">${sample ? `<button class="btn" id="repBack">${t('close')}</button><button class="btn primary" id="repBuy">${t('fullBuy')}${priceTag()}</button>` : `<button class="btn" id="repShare">📤 ${t('repShare')}</button><button class="btn primary" id="repBack">${t('close')}</button>`}</div>`);
  document.getElementById('repShare')?.addEventListener('click', () => send({ t: 'share', text }));
  document.getElementById('repBuy')?.addEventListener('click', () => { parentCorner(); emailAsk(); });
  $('#repBack').onclick = () => parentCorner();
}

/** Android's Ad-free block: the one-time purchase, or "until {date}" while a promo code runs, and the code box. */
function adFreeSection() {
  const promo = S.adFree && (S.adFreeUntil || 0) > Date.now();
  const body = S.adFree && !promo ? `<p>${t('adFreeOwned')}</p>`
    : `${promo ? `<p class="trial">🎟️ ${t('adFreePromo').replace('{date}', esc(fmtDate(S.adFreeUntil!)))}</p>` : ''}${buyBlock(['perkNoAds', 'perkOffline', 'perkHearts'], 'adFreeBuy')}`;
  const code = codesOn && !S.adFree ? `<section><h3>🎟️ ${t('codeTitle')}</h3><p class="muted">${t('codeNote')}</p>
    <input id="pcCode" class="input" type="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="24" placeholder="${t('codePlaceholder')}" aria-label="${t('codeTitle')}">
    <div class="row-btns left"><button class="btn" id="pcRedeem">${t('codeBtn')}</button></div><p id="pcCodeMsg" role="status"></p></section>` : '';
  return `<section${S.adFree && !promo ? '' : ' class="buycard"'}><h3>${t('adFree')}</h3>${body}<button class="link" id="pcRestore">${t('restore')}</button>${offerCodesOn && !S.adFree ? ` <button class="link" id="pcOffer">${t('offerCodeBtn')}</button>` : ''}</section>${code}`;
}

const SUPPORT_EMAIL = 'support@groundlearn.com';
/** The ad network's reason the last chosen ad did not come (Android), added to problem reports. */
let lastAdWhy = '';
const BUG_KINDS = ['bugUnclear', 'bugStuck', 'bugRestart', 'bugLooks', 'bugWrong', 'bugOther'] as const;
/** "Report a problem" (grown-ups only): builds an email to support with what happened, the lab and a little app
 * information, and opens the email app. Nothing is sent or stored by the game itself. */
function reportProblem(labId = lastLabId) {
  const p = active(), mine = p ? labsFor(p.band) : LABS;
  const opts = `<option value="">${t('bugNoLab')}</option>` + mine.map(l => `<option value="${l.id}" ${l.id === labId ? 'selected' : ''}>${l.icon} ${esc(nm(l.name))}</option>`).join('');
  sheet('bug', `<h2>🐞 ${t('bugTitle')}</h2><p class="muted">${t('bugIntro')}</p>
    <div class="bugform">
      <label>${t('bugWhat')}<select id="bgKind">${BUG_KINDS.map(k => `<option value="${k}">${t(k)}</option>`).join('')}</select></label>
      <label>${t('bugWhere')}<select id="bgLab">${opts}</select></label>
      <label>${t('bugMore')}<textarea id="bgText" rows="4" maxlength="800" placeholder="${esc(t('bugPh'))}"></textarea></label>
    </div>
    <p class="muted small">${t('bugNote').replace('{email}', SUPPORT_EMAIL)}</p>
    <div class="row-btns"><button class="btn" data-close>${t('close')}</button><button class="btn primary" id="bgSend">✉️ ${t('bugSend')}</button></div>`);
  $('#bgSend').onclick = () => {
    const kind = ($('#bgKind') as HTMLSelectElement).value as Key, lab = LABS.find(l => l.id === ($('#bgLab') as HTMLSelectElement).value);
    const more = ($('#bgText') as HTMLTextAreaElement).value.trim();
    const lv = lab ? (() => { try { const r = readSlot(active()?.id || '', lab.world); return lab.progress.kind === 'levels' ? `${labProgress(lab, r)}/${lab.progress.total} levels` : `${labProgress(lab, r)}/${lab.progress.total} found`; } catch { return ''; } })() : '';
    const W = window as unknown as { __CURIO_VERSION?: string; __CURIO_PLATFORM?: string };
    const info = [`Curio Island ${W.__CURIO_VERSION || ''}`.trim(), isWeb ? 'web' : (W.__CURIO_PLATFORM || 'browser'), p ? `band: ${p.band}` : '', `lang: ${S.lang}`, S.adFree ? 'ad-free' : '', lastAdWhy ? `last ad problem: ${lastAdWhy}` : '', `screen: ${innerWidth}×${innerHeight}`, navigator.userAgent.replace(/\s*\(KHTML[^)]*\)/, '').slice(0, 160)].filter(Boolean).join(' · ');
    const body = `${t(kind)}\n${lab ? `Lab: ${lab.name.en}${lv ? ` (${lv})` : ''}` : 'Lab: none'}\n\n${more || '(no details)'}\n\n—\n${info}`;
    send({ t: 'openUrl', url: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Curio Island: ${t(kind)}${lab ? ` (${lab.name.en})` : ''}`)}&body=${encodeURIComponent(body)}` });
    toast(`✉️ ${t('bugOpened')}`);
  };
}

/** The store's rating prompt, asked for only when a grown-up has passed the parent check into Parent Corner, after real
 * play (several finished levels), rarely and a few times at most. The child never sees it. The store itself may still
 * decide not to show it (both stores cap how often it appears). In a browser there is no store, so nothing happens. */
function maybeAskReview() {
  if (!inApp) return;
  const r = RULES.review, asks = S.reviewAsks || 0, now = Date.now();
  if (asks >= r.maxAsks || (S.reviewAt && now - S.reviewAt < r.gapDays * 86_400_000)) return;
  if (S.profiles.reduce((n, p) => n + Object.keys(p.levels).length, 0) < r.minLevels) return;
  S.reviewAsks = asks + 1; S.reviewAt = now; saveShell();
  // A moment after the corner opens, so the grown-up sees where they are first.
  setTimeout(() => { if (!$('#sheet').hidden && $('#sheet').dataset.kind === 'parent') send({ t: 'review' }); }, 1500);
}

/** GroundLearn's other apps. Shown only in Parent Corner, so always behind the parent gate. The links go to our own page,
 * which opens the right store and tags the download as coming from Curio Island. */
const MORE_APPS: { slug: string; name: string; blurb: Key }[] = [
  { slug: 'logicubed', name: 'LogiCubed', blurb: 'moreLogi' },
  { slug: 'otc-learn', name: 'OTC Learn', blurb: 'moreOtc' },
  { slug: 'cornerstone', name: 'CornerStone', blurb: 'moreCorner' },
];

function parentCorner() {
  expireAdFree();
  const toggle = (id: string, on: boolean) => `<button class="tog" id="${id}" role="switch" aria-checked="${on}">${on ? t('on') : t('off')}</button>`;
  const plist = S.profiles.map(p => {
    const found = LABS.reduce((s, l) => s + (l.progress.kind === 'found' ? labProgress(l, readSlot(p.id, l.world)) : 0), 0);
    const lv = Object.keys(p.levels).length;
    const nxt = NEXT[p.band], mine = labsFor(p.band), done = mine.filter(l => labProgress(l, readSlot(p.id, l.world)) >= l.progress.total).length;
    const up = nxt && mine.length && done / mine.length >= 0.75 ? `<div class="moveup">🎉 ${t('moveUp')} <button class="btn small" data-up="${p.id}">${t('moveUpGo')}</button></div>` : '';
    return `${up ? '' : ''}<div class="prow"><span class="av">${p.avatar}</span><span class="pt"><b>${esc(p.name || t(p.band))}</b><small>${t('discovered')}: ${found} · ${lv} ${t('levelsDone')} · ${p.coins} ${t('plusCoins')}</small></span>
      <span class="pact"><select data-band-of="${p.id}" aria-label="${t('ageBand')}">${BANDS.map(b => `<option value="${b.id}" ${b.id === p.band ? 'selected' : ''}>${t(b.ages)}</option>`).join('')}</select>
      <button class="btn small" data-rep="${p.id}">${t('repBtn')}${reportOpen() ? '' : ' 🔒'}</button>
      <button class="btn small" data-reset="${p.id}">↺ ${t('resetBtn')}</button>
      <button class="btn small" data-rm="${p.id}">${t('remove')}</button></span></div>${up}`;
  }).join('');
  sheet('parent', `<h2>${t('parentCorner')}</h2>
    <div class="pc">
      ${locksOn ? fullSection() : !isWeb && (adsOn || S.adFree) ? adFreeSection() : ''}
      ${adsOn && !S.adFree ? `<section class="kv"><span><b>${t('adHearts')}</b><small>${t('adHeartsNote')}</small></span>${toggle('pcAdH', S.adsForHearts)}</section>` : ''}
      <section class="kv"><span><b>${t('sound')}</b></span>${toggle('pcSound', S.sound)}</section>
      <section class="kv"><span><b>${t('musicLbl')}</b></span>${toggle('pcMusic', S.music !== false)}</section>
      <section class="kv"><span><b>${t('language')}</b></span><span class="seg"><button data-lang="en" aria-pressed="${S.lang === 'en'}">English</button><button data-lang="hi" aria-pressed="${S.lang === 'hi'}">हिंदी</button></span></section>
      <section><h3>${t('players')}</h3>${plist}</section>
      <button class="link" id="pcRules">ℹ️ ${t('rulesBtn')}</button>
      <section class="tell"><h3>🐞 ${t('bugTitle')}</h3><p class="muted">${t('bugBlurb')}</p><button class="btn" id="pcBug">✉️ ${t('bugBtn')}</button></section>
      <button class="link" id="pcPrivacy">${t('privacy')}</button>
      <section class="about"><h3>${t('aboutTitle')}</h3><p class="muted">${t('aboutBody')}</p><p class="muted">${t('aboutCredits')}</p><p class="muted">${t('aboutNote')}</p><p><b>${t('byGl')}</b> · © 2026</p><button class="link" id="pcLic">${t('licences')}</button></section>
      <section class="tell"><h3>💌 ${t('tellFriend')}</h3><p class="muted">${t('tellBody')}</p><button class="btn primary" id="pcTell">📤 ${t('tellBtn')}</button></section>
      <section><h3>${t('moreApps')}</h3><p class="muted">${t('moreAppsNote')}</p>${MORE_APPS.map(a => `<button class="moreapp" data-more="${a.slug}"><span><b>${a.name}</b><small>${t(a.blurb)}</small></span><i aria-hidden="true">›</i></button>`).join('')}</section>
    </div>
    <div class="row-btns"><button class="btn primary" data-close>${t('close')}</button></div>`);
  document.getElementById('pcBuy')?.addEventListener('click', () => emailAsk());
  document.getElementById('pcRestore')?.addEventListener('click', () => send({ t: 'restore' }));
  document.getElementById('pcOffer')?.addEventListener('click', () => send({ t: 'offerCode' }));
  const redeem = () => {
    const code = ($('#pcCode') as HTMLInputElement).value.trim().toUpperCase().replace(/\s+/g, '');
    if (!code || codeAsked) return;
    if (!/^[A-Z0-9-]{4,24}$/.test(code)) { const b = $('#pcCodeMsg'); b.textContent = t('codeInvalid'); b.className = 'err'; return; }
    codeAsked = true; ($('#pcRedeem') as HTMLButtonElement).disabled = true; $('#pcCodeMsg').textContent = ''; send({ t: 'redeem', code });
  };
  document.getElementById('pcRedeem')?.addEventListener('click', redeem);
  document.getElementById('pcCode')?.addEventListener('keydown', e => { if ((e as KeyboardEvent).key === 'Enter') redeem(); });
  document.getElementById('pcTrial')?.addEventListener('click', e => { (e.currentTarget as HTMLButtonElement).disabled = true; trialAsked = true; send({ t: 'startTrial' }); });
  document.getElementById('pcAdH')?.addEventListener('click', () => { S.adsForHearts = !S.adsForHearts; saveShell(); parentCorner(); });
  $('#pcSound').onclick = () => { S.sound = !S.sound; saveShell(); music(!$('#islandHost').hidden && S.sound && S.music !== false); parentCorner(); };
  $('#pcMusic').onclick = () => { S.music = S.music === false; saveShell(); music(!$('#islandHost').hidden && S.sound && S.music !== false); parentCorner(); };
  document.querySelectorAll<HTMLElement>('[data-lang]').forEach(b => b.onclick = () => { S.lang = b.dataset.lang as 'en' | 'hi'; setLang(S.lang); saveShell(); hub(); parentCorner(); });
  document.querySelectorAll<HTMLSelectElement>('[data-band-of]').forEach(s => s.onchange = () => { const p = S.profiles.find(x => x.id === s.dataset.bandOf); if (p) { p.band = s.value as Band; saveShell(); hub(); parentCorner(); } });
  document.querySelectorAll<HTMLElement>('[data-up]').forEach(b => b.onclick = () => { const p = S.profiles.find(x => x.id === b.dataset.up); if (p && NEXT[p.band]) { p.band = NEXT[p.band]!; saveShell(); hub(); parentCorner(); } });
  document.querySelectorAll<HTMLElement>('[data-rm]').forEach(b => b.onclick = () => { if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = t('removeConfirm'); b.classList.add('danger'); return; } removeProfile(b.dataset.rm!); if (active()) { hub(); parentCorner(); } else players(); });
  $('#pcRules').onclick = () => rules();
  document.querySelectorAll<HTMLElement>('[data-reset]').forEach(b => b.onclick = () => { const p = S.profiles.find(x => x.id === b.dataset.reset); if (p) resetAsk(p); });
  document.querySelectorAll<HTMLElement>('[data-rep]').forEach(b => b.onclick = () => { const p = S.profiles.find(x => x.id === b.dataset.rep); if (p) report(p, !reportOpen()); });
  $('#pcPrivacy').onclick = () => send({ t: 'openUrl', url: PRIVACY_URL });
  document.querySelectorAll<HTMLElement>('[data-more]').forEach(b => b.onclick = () => send({ t: 'openUrl', url: `https://groundlearn.com/get/${b.dataset.more}/?src=curio` }));
  $('#pcBug').onclick = () => reportProblem();
  $('#pcTell').onclick = () => send({ t: 'share', text: t('tellText') }); // already behind the parent gate
  $('#pcLic').onclick = () => sheet('licences', `<h2>${t('licences')}</h2>${LICENSES.map(l => `<h3>${esc(l.name)}</h3><pre class="lic">${esc(l.text)}</pre>`).join('')}<div class="row-btns"><button class="btn primary" data-close>${t('close')}</button></div>`);
}

/* =================================================================== sheets and toasts */
function sheet(kind: string, html: string) {
  const w = $('#sheet'), s = $('.sheet', w);
  if (w.hidden) holdToasts();
  w.dataset.kind = kind; s.innerHTML = html; w.hidden = false; syncBanner(!$('#islandHost').hidden);
  s.querySelectorAll<HTMLElement>('[data-close]').forEach(b => b.onclick = () => closeSheet());
  // A tap that opened this sheet also sends a click to whatever is now under the finger. Ignore it.
  const opened = Date.now();
  w.onclick = e => { if (e.target === w && Date.now() - opened > 500) closeSheet(); };
}
function closeSheet() { const w = $('#sheet'); if (!w) return; const was = !w.hidden; w.hidden = true; if (was) silence(); w.dataset.kind = ''; syncBanner(!$('#islandHost').hidden); if (was) replayToasts(); }

/** Toasts showing when a sheet opens would sit over its title: they wait, and show again when the sheet closes (if still fresh). */
let held: { msg: string; at: number }[] = [];
function holdToasts() {
  const box = document.getElementById('toasts'); if (!box) return;
  // Warnings ("Lost a heart") are about that moment, and the sheet that follows explains it: only good news waits.
  box.querySelectorAll<HTMLElement>('.toast:not(.out):not(.bad)').forEach(el => held.push({ msg: el.dataset.msg || el.textContent || '', at: Date.now() }));
  box.innerHTML = '';
}
function replayToasts() {
  const fresh = held.filter(h => Date.now() - h.at < 10_000).slice(-2); held = [];
  fresh.forEach(h => toast(h.msg));
}

export function toast(msg: string, kind: '' | 'bad' = '') {
  const el = document.createElement('div'); el.className = 'toast ' + kind; el.textContent = msg; el.dataset.msg = msg;
  if (!kind && msg.includes(t('levelDone'))) { el.classList.add('lion'); el.insertAdjacentHTML('afterbegin', mascot('cheer')); }
  const box = $('#toasts'); box.classList.toggle('inworld', !!current);
  // At most two at a time: a pile of toasts covered the level-complete card and its buttons.
  while (box.children.length >= 2) box.firstElementChild!.remove();
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2200); setTimeout(() => el.remove(), 2700);
}
