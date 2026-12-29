// Explorer (ages 4 to 7) can't read yet, so what the island needs to say is said aloud. Every line here has a
// recording in vo.ts, looked up by its exact text: change a line and it needs recording again.
// Names and numbers are left out because a recording can't say them.
import { getLang } from './i18n';
import { S } from './state';
import type { ZoneId } from './island';

type Line = { en: string; hi: string };

/** Sheru's lines on the island. */
export const SHERU = {
  hi: { en: 'Hi! I am Sheru the lion. Tap a house to play!', hi: 'नमस्ते! मैं शेरू शेर हूँ। खेलने के लिए किसी घर को छुओ!' },
  back: { en: 'Hello again! Tap a house to play!', hi: 'फिर से नमस्ते! खेलने के लिए किसी घर को छुओ!' },
  play: { en: 'Tap a house to play!', hi: 'खेलने के लिए किसी घर को छुओ!' },
  chest: { en: 'Your treasure chest is ready. Tap it!', hi: 'तुम्हारा ख़ज़ाना तैयार है। उसे छुओ!' },
  gift: { en: 'Look, a present! Tap the gift!', hi: 'देखो, एक तोहफ़ा! उसे छुओ!' },
  grow: { en: 'Look! Something new on your island!', hi: 'देखो! तुम्हारे टापू पर कुछ नया है!' },
  grown: { en: 'Your island is complete. You are a champion!', hi: 'तुम्हारा टापू पूरा हो गया। तुम चैंपियन हो!' },
  great: { en: 'You are doing great!', hi: 'तुम बहुत अच्छा कर रहे हो!' },
  love: { en: 'I love learning with you!', hi: 'तुम्हारे साथ सीखना मुझे बहुत पसंद है!' },
  roar: { en: 'Roar! Science is fun!', hi: 'दहाड़! विज्ञान मज़ेदार है!' },
  pick: { en: 'Which game shall we play?', hi: 'कौन सा खेल खेलें?' },
} satisfies Record<string, Line>;

/** Said when someone adds a player: choosing an age needs reading, so it is a grown-up's job. */
export const ASK_GROWN: Line = { en: 'Ask a grown-up to help you!', hi: 'किसी बड़े से मदद माँगो!' };

/** How fast the recordings play for Explorers. English is at half speed, asked for after listening to them on 29 Dec 2026;
 * the pitch stays the same. The Explorer world reads it too (`curioVoiceRate`). */
export const VOICE_RATE = { en: 0.5, hi: 1 };
(window as unknown as Record<string, unknown>).curioVoiceRate = VOICE_RATE;

/** What to do in each lab, said with the pointing hand on a first visit and from the "?" button. */
export const HOW: Record<string, Line> = {
  colour: { en: 'Tap a paint pot, then tap another one!', hi: 'एक रंग छुओ, फिर दूसरा रंग छुओ!' },
  mix: { en: 'Tap two colours to mix them!', hi: 'मिलाने के लिए दो रंग छुओ!' },
  fizz: { en: 'Tap two things to put them in the bowl!', hi: 'कटोरे में डालने के लिए दो चीज़ें छुओ!' },
  seesaw: { en: 'Tap an animal to put it on the see-saw!', hi: 'सी-सॉ पर बिठाने के लिए किसी जानवर को छुओ!' },
  bulb: { en: 'Tap something to try it!', hi: 'आज़माने के लिए कोई चीज़ छुओ!' },
  scales: { en: 'Tap the fruit to add one more!', hi: 'एक और फल रखने के लिए फल को छुओ!' },
  baby: { en: 'Tap the mum!', hi: 'माँ को छुओ!' },
  pond: { en: 'Tap the food it likes!', hi: 'इसका खाना छुओ!' },
  share: { en: 'Tap a friend to give a sweet!', hi: 'मिठाई देने के लिए किसी दोस्त को छुओ!' },
  clock: { en: 'Look at the short hand, then tap the number!', hi: 'छोटी सुई देखो, फिर नंबर छुओ!' },
  pattern: { en: 'Tap the one that comes next!', hi: 'जो आगे आएगा, उसे छुओ!' },
  daynight: { en: 'Tap the sun or the moon!', hi: 'सूरज या चाँद को छुओ!' },
  states: { en: 'Tap the brick for solid, or the drop for liquid!', hi: 'ठोस के लिए ईंट, या तरल के लिए बूँद छुओ!' },
  count: { en: 'Count them, then tap the number!', hi: 'गिनो, फिर नंबर छुओ!' },
  float: { en: 'Tap up for float, or down for sink!', hi: 'तैरने के लिए ऊपर, डूबने के लिए नीचे छुओ!' },
  home: { en: 'Tap its home!', hi: 'इसका घर छुओ!' },
};

/** The picture on each house: something a child can name, not a subject symbol. */
export const HOUSE: Record<ZoneId, string> = { studio: '🎨', kitchen: '🧼', yard: '💡', garden: '🍎', pond: '🐸' };

let clip: HTMLAudioElement | null = null, waiting: (() => void) | null = null, timer = 0;
/** Stop talking and forget whatever was waiting for the line to end. */
export function silence() {
  waiting = null; clearTimeout(timer);
  if (clip) { clip.onended = clip.onerror = null; clip.pause(); clip = null; }
  try { speechSynthesis.cancel(); } catch { /* not supported */ }
}
/** Say a line aloud (recorded voice, or the device's own), then call `done`. With the voice or sound off,
 * `done` runs straight away. It never waits more than `max` ms, so a slow download can't hold a child up. */
export function speak(text: string, done?: () => void, max = 2500) {
  silence();
  if (!S.sound || S.voice === false) { done?.(); return; }
  if (done) { waiting = done; timer = window.setTimeout(() => { const go = waiting; waiting = null; go?.(); }, max); }
  const end = () => { clip = null; clearTimeout(timer); const go = waiting; waiting = null; go?.(); };
  try {
    const src = (window as unknown as { curioVO?: Record<string, string> }).curioVO?.[`${getLang()}:${text}`];
    if (src) { clip = new Audio(src); clip.defaultPlaybackRate = clip.playbackRate = VOICE_RATE[getLang()]; clip.onended = clip.onerror = end; const mine = clip; mine.play()?.catch(() => { if (clip === mine) end(); }); return; } // refused before the first tap: carry on
    if (!window.speechSynthesis) { end(); return; }
    const u = new SpeechSynthesisUtterance(text); u.lang = getLang() === 'hi' ? 'hi-IN' : 'en-IN'; u.rate = getLang() === 'hi' ? 0.85 : VOICE_RATE.en; u.pitch = 1.15; u.onend = u.onerror = end; speechSynthesis.speak(u);
  } catch { end(); }
}
