// Curio Island: a thin native shell around the game, which runs in a full-screen WebView.
// The shell keeps saves, shows ads, sells the Ad-free upgrade and handles the back button.
import { useCallback, useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { AppState, BackHandler, KeyboardAvoidingView, Linking, Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as NavigationBar from 'expo-navigation-bar';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import gameHtml from './src/game/gameHtml';
// Ads and billing are loaded lazily: if either native module fails, the game still opens.
type AdsMod = typeof import('./src/ads');
type PurchasesMod = typeof import('./src/purchases');
function load<T>(name: string, get: () => T): T | null { try { return get(); } catch (e) { reportError(e, name); return null; } }
let adsMod: AdsMod | null | undefined; let buyMod: PurchasesMod | null | undefined;
const ads = () => (adsMod === undefined ? (adsMod = load('Ads module', () => require('./src/ads') as AdsMod)) : adsMod);
// The store's own rating prompt, asked for by the game only after a grown-up passes the parent check into Parent Corner.
// The store decides whether it actually appears (both cap how often), so a refusal or a missing module is simply ignored.
type ReviewMod = typeof import('expo-store-review');
let reviewMod: ReviewMod | null | undefined;
async function askReview() {
  if (reviewMod === undefined) reviewMod = load('Store review module', () => require('expo-store-review') as ReviewMod);
  try { if (reviewMod && await reviewMod.isAvailableAsync()) await reviewMod.requestReview(); } catch (e) { reportError(e, 'Store review'); }
}
type BannerMod = typeof import('./src/Banner');
let bannerMod: BannerMod | null | undefined;
const bannerView = () => (bannerMod === undefined ? (bannerMod = load('Banner module', () => require('./src/Banner') as BannerMod)) : bannerMod);
const billing = () => (buyMod === undefined ? (buyMod = load('Purchases module', () => require('./src/purchases') as PurchasesMod)) : buyMod);
import { onCrash, reportError, LAST_ERROR_KEY } from './src/crash';
import { CONFIG } from './src/config';
import { startAgeCheck } from './src/age/ageCheck';
import { loadHeld, watchChange } from './src/age/changeApproval';
import { Component, type ReactNode } from 'react';

// The library's class typing collapses to `never` under current TypeScript; describe what we use.
type WebViewHandle = { injectJavaScript(script: string): void; reload(): void };
const GameView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;

const SAVE_KEY = 'curio-save-v1';
const ADFREE_KEY = 'curio-adfree-v1';
const BASE_URL = 'https://curio.groundlearn.app/';
// Only our own pages and the support email (Parent Corner's "Report a problem"), and only from Parent Corner.
const OPEN_OK = /^(https:\/\/(www\.)?groundlearn\.com\/|mailto:support@groundlearn\.com\?)/;

type FromGame =
  | { t: 'ready' } | { t: 'save'; data: Record<string, string> } | { t: 'interstitial' } | { t: 'banner'; mode: 'off' | 'space' | 'ad' } | { t: 'rewarded'; id: number }
  | { t: 'buyAdFree' } | { t: 'startTrial' } | { t: 'restore' } | { t: 'redeem'; code: string } | { t: 'offerCode' } | { t: 'openUrl'; url: string } | { t: 'review' } | { t: 'exit' }
  | { t: 'share'; text: string; png?: string };

/** Open Android's share sheet with a message, or with a picture (the certificate). The game only sends this from behind the parent gate. */
async function shareOut(text: string, png?: string) {
  try {
    if (png && (await Sharing.isAvailableAsync())) {
      const file = new File(Paths.cache, 'curio-island-certificate.png');
      file.create({ overwrite: true });
      file.write(png, { encoding: 'base64' });
      await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: text });
    } else await Share.share({ message: text });
  } catch (e) { reportError(e, 'Share'); }
}

/** Shows what went wrong instead of closing, so a tester can send a screenshot. */
function CrashScreen({ msg }: { msg: string }) {
  return (
    <ScrollView style={styles.root} contentContainerStyle={{ padding: 24, paddingTop: 60 }}>
      <Text style={{ color: '#ffb423', fontSize: 22, fontWeight: '700', marginBottom: 12 }}>Something went wrong</Text>
      <Text style={{ color: '#fbf8f1', fontSize: 15, marginBottom: 16 }}>Please take a screenshot of this screen and send it to GroundLearn.</Text>
      <Text selectable style={{ color: '#c9cde4', fontSize: 12, fontFamily: 'monospace' }}>{msg}</Text>
    </ScrollView>
  );
}
class Boundary extends Component<{ children: ReactNode }, { msg: string | null }> {
  state = { msg: null as string | null };
  static getDerivedStateFromError(e: unknown) { return { msg: String((e as Error)?.stack || e) }; }
  componentDidCatch(e: unknown) { reportError(e, 'Render'); }
  render() { return this.state.msg ? <CrashScreen msg={this.state.msg} /> : this.props.children; }
}

export default function Root() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => onCrash(setMsg), []);
  if (msg) return <CrashScreen msg={msg} />;
  return <Boundary><App /></Boundary>;
}

function App() {
  const web = useRef<WebViewHandle>(null);
  const [boot, setBoot] = useState<string | null>(null);
  // The newest save the game has sent. If the page process dies (low memory, often around a full-screen ad) the page is
  // rebuilt from this, not from the save read at launch, which would undo every level finished since the app opened.
  const latestSave = useRef('{}');
  const [gen, setGen] = useState(0);
  const held = useRef(false); // iOS: the locks wait for a parent's approval (src/age/changePolicy.ts)
  const locks = () => CONFIG.locked && !held.current;
  const bootScript = (save: string) => `window.__CURIO_SAVE = ${save}; window.__CURIO_PLATFORM = '${Platform.OS}'; window.__CURIO_ADS = ${!!ads()?.available}; window.__CURIO_LOCKS = ${locks()}; window.__CURIO_CODES = ${CONFIG.codesOn}; window.__CURIO_OFFER_CODES = ${CONFIG.offerCodesOn}; window.__CURIO_TRIAL_DAYS = ${CONFIG.trialDays}; window.__CURIO_VERSION = ${JSON.stringify(Constants.expoConfig?.version || '')}; true;`;
  const restartGame = useCallback(() => { setBoot(bootScript(latestSave.current)); setGen(g => g + 1); }, []);
  const adFree = useRef(false);
  const adFreeUntil = useRef(0); // a promo code's end (ms); 0 = Ad-free is for good, or off
  const [banner, setBanner] = useState<'off' | 'space' | 'ad'>('off');
  const [adCover, setAdCover] = useState(false); // one ad at a time: no banner while an interstitial is up
  const price = useRef<string | undefined>(undefined);
  const wasPrice = useRef<string | undefined>(undefined); // the regular price, struck through during a sale

  const toGame = useCallback((m: object) => {
    web.current?.injectJavaScript(`window.curioNative && window.curioNative.receive(${JSON.stringify(m)}); true;`);
  }, []);

  // Load the saved game before the page starts, so it can read it synchronously.
  useEffect(() => {
    let gone = false, stopWatching = () => {};
    (async () => {
      const [save, af, wait] = await Promise.all([AsyncStorage.getItem(SAVE_KEY), AsyncStorage.getItem(ADFREE_KEY), loadHeld()]);
      held.current = wait;
      // Saved as '1' (for good), 't:<ms>' (a promo code, until then) or '0'. A promo that ended while offline does not count.
      const until = af?.startsWith('t:') ? Number(af.slice(2)) : 0;
      adFree.current = af === '1' || (until > Date.now());
      adFreeUntil.current = adFree.current && af !== '1' ? until : 0;
      // The game also learns the platform (iOS sells the whole island, not Ad-free), whether this build can show ads at all,
      // and whether labs outside the free ones are locked (iOS).
      latestSave.current = save || '{}';
      setBoot(bootScript(latestSave.current));
      if (!gone) stopWatching = watchChange(() => adFree.current, v => { held.current = v; toGame({ t: 'locks', value: locks() }); });
    })();
    try { NavigationBar.setVisibilityAsync('hidden').catch(() => {}); } catch (e) { reportError(e, 'Navigation bar'); }
    // The age check US state laws ask apps to make. The range changes nothing here: every player is already treated as a
    // child, so the result is dropped. (watchChange asks Apple separately whether a parent must approve the locks.) It never reaches the game, the ads or the save.
    void startAgeCheck();
    // Ads start a moment after launch so a problem there can never stop the app opening.
    const t = setTimeout(() => { try { ads()?.initAds().catch(e => reportError(e, 'Ads')); } catch (e) { reportError(e, 'Ads'); } }, 1500);
    AsyncStorage.getItem(LAST_ERROR_KEY).then(v => { if (v) { console.warn('Last error:', v); AsyncStorage.removeItem(LAST_ERROR_KEY).catch(() => {}); } }).catch(() => {});
    return () => { gone = true; stopWatching(); clearTimeout(t); };
  }, []);

  /** `until` is set when Ad-free comes from a promo code that ends then; leave it out for a purchase (for good). */
  const setAdFree = useCallback((v: boolean, p?: string, was?: string, until = 0) => {
    adFree.current = v; adFreeUntil.current = v ? until : 0; if (p) { price.current = p; wasPrice.current = was; } if (v) setBanner('off');
    AsyncStorage.setItem(ADFREE_KEY, !v ? '0' : until ? `t:${until}` : '1').catch(() => {});
    toGame({ t: 'adFree', value: v, price: price.current, was: wasPrice.current, until: v && until ? until : undefined });
  }, [toGame]);

  // A promo code that ends while the app is open: switch Ad-free off the next time the app comes back to the front.
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => { if (st === 'active' && adFreeUntil.current && Date.now() >= adFreeUntil.current) setAdFree(false); });
    return () => sub.remove();
  }, [setAdFree]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { toGame({ t: 'back' }); return true; });
    return () => sub.remove();
  }, [toGame]);

  const onMessage = useCallback(async (e: WebViewMessageEvent) => {
    let m: FromGame; try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    switch (m.t) {
      case 'ready':
        toGame({ t: 'locks', value: locks() }); // the answer may have come while the page was loading
        toGame({ t: 'adFree', value: adFree.current, price: price.current, was: wasPrice.current, until: adFreeUntil.current || undefined });
        try { billing()?.initPurchases(setAdFree, end => toGame({ t: 'trial', end })).catch(e => reportError(e, 'Purchases')); } catch (e) { reportError(e, 'Purchases'); }
        break;
      case 'save': latestSave.current = JSON.stringify(m.data); AsyncStorage.setItem(SAVE_KEY, latestSave.current).catch(() => {}); break;
      case 'interstitial': if (!adFree.current) { setAdCover(true); if (!ads()?.showInterstitial(() => setAdCover(false))) setAdCover(false); } break;
      case 'banner': setBanner(adFree.current ? 'off' : m.mode); break;
      case 'rewarded': {
        const a = ads(); setAdCover(true);
        const r = adFree.current || !a ? 'closed' : await a.showRewarded();
        setAdCover(false);
        // noAd: no network had an ad at all, so the game can give a help the child asked for anyway.
        toGame({ t: 'rewarded', id: m.id, ok: r === 'earned', noAd: r === 'none', why: r === 'earned' || !a ? undefined : a.lastError() });
        break;
      }
      case 'buyAdFree': { const b = billing(); const r = b ? await b.buyAdFree() : { ok: false, message: 'Purchases are not available right now.' }; if (r.ok) setAdFree(true, undefined, undefined, r.until); toGame({ t: 'purchase', ok: r.ok, message: r.message }); break; }
      case 'startTrial': { const b = billing(); const r = b ? await b.startTrial() : { ok: false, end: 0, message: 'Purchases are not available right now.' }; if (r.end) toGame({ t: 'trial', end: r.end }); if (!r.ok) toGame({ t: 'purchase', ok: false, message: r.message }); break; }
      case 'restore': { const b = billing(); const back = b ? await b.restoreAdFree() : { ok: false, until: 0 }; const ok = back.ok; if (ok) setAdFree(true, undefined, undefined, back.until); toGame({ t: 'purchase', ok, message: ok ? undefined : `No earlier purchase was found on this ${Platform.OS === 'ios' ? 'Apple Account' : 'Google account'}.` }); break; }
      case 'offerCode': if (!(await billing()?.presentOfferCode())) toGame({ t: 'purchase', ok: false, message: 'The offer code page could not open. Please try again.' }); break;
      case 'redeem': {
        const b = billing(); const code = typeof m.code === 'string' ? m.code.trim().toUpperCase() : '';
        const r = b && /^[A-Z0-9-]{4,24}$/.test(code) ? await b.redeemCode(code) : { ok: false as const, reason: code ? 'error' as const : 'invalid' as const };
        if (r.ok) setAdFree(true, undefined, undefined, r.until);
        toGame({ t: 'redeem', ok: r.ok, reason: r.ok ? undefined : r.reason, until: r.ok ? r.until : undefined });
        break;
      }
      case 'openUrl': if (OPEN_OK.test(m.url)) Linking.openURL(m.url).catch(() => {}); break;
      case 'share': if (typeof m.text === 'string' && m.text.length < 600 && (!m.png || m.png.length < 3_000_000)) void shareOut(m.text, m.png); break;
      // Android's back button on the first screen. iOS has no back button, and Apple does
      // not allow an app to close itself, so there it does nothing.
      case 'review': void askReview(); break;
      case 'exit': if (Platform.OS === 'android') BackHandler.exitApp(); break;
    }
  }, [toGame, setAdFree]);

  return (
    <SafeAreaProvider>
      <StatusBar hidden />
      <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
        {/* Android draws edge to edge, so the window no longer shrinks for the keyboard, and it covered the grown-up
            question. This gives the game the space above the keyboard. The banner stays outside, under the keyboard,
            so it takes none of that space. iOS scrolls the page itself. */}
        <KeyboardAvoidingView style={styles.root} behavior="padding" enabled={Platform.OS === 'android'}>
        {boot && (
          <GameView
            key={gen}
            ref={web}
            style={styles.root}
            originWhitelist={['*']}
            source={{ html: gameHtml, baseUrl: BASE_URL }}
            injectedJavaScriptBeforeContentLoaded={boot}
            onMessage={onMessage}
            javaScriptEnabled
            domStorageEnabled
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback
            setSupportMultipleWindows={false}
            overScrollMode="never"
            textZoom={100}
            allowsBackForwardNavigationGestures={false}
            onShouldStartLoadWithRequest={r => r.url.startsWith(BASE_URL) || r.url.startsWith('about:')}
            onRenderProcessGone={restartGame}
            onContentProcessDidTerminate={restartGame}
          />
        )}
        {!boot && <View style={styles.root} />}
        </KeyboardAvoidingView>
        {banner !== 'off' && (() => { const B = bannerView()?.default; return B ? <B adOn={banner === 'ad' && !adCover} /> : null; })()}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#141c35' } });
