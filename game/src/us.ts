// American English for families in the United States: spelling (color, math), a few words
// (mom, flashlight, candy) and US coins in Coins and Change. The game is written in British
// English; this layer changes only what is drawn on screen, so lab ids, saved progress and
// the recorded voice lines (looked up by their original text) are untouched.

const US_ZONES = new Set(['America/New_York', 'America/Detroit', 'America/Louisville', 'America/Indianapolis', 'America/Fort_Wayne', 'America/Chicago', 'America/Menominee', 'America/Denver', 'America/Boise',
  'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'America/Juneau', 'America/Sitka', 'America/Metlakatla', 'America/Yakutat', 'America/Nome', 'America/Adak', 'Pacific/Honolulu', 'America/Puerto_Rico']);

/** In the US by the device's time zone (many phones in India are set to "English (US)", so the
 * language alone is not enough), and not set to another country's English. */
export function isAmerican(language: string, zone: string): boolean {
  if (/^en-(?!US\b)[A-Z]{2}\b/i.test(language)) return false;
  return US_ZONES.has(zone) || /^(US\/|America\/(Indiana|Kentucky|North_Dakota)\/)/.test(zone);
}
export const US = (() => {
  try { return isAmerican(navigator.language || '', Intl.DateTimeFormat().resolvedOptions().timeZone || ''); } catch { return false; }
})();

/** British → American. Longer phrases first; the case of the first letters is kept. */
const WORDS: [RegExp, string][] = [
  [/travelling round\b/gi, 'traveling around'], [/(?<!\ba )\bround(?= (?:the|each|it|its|your|them)\b)/gi, 'around'], [/\bsweet shop\b/gi, 'candy shop'], [/\bone sweet\b/gi, 'one candy'], [/\bsweets\b/gi, 'candies'],
  [/colour/gi, 'color'], [/\bmaths\b/gi, 'math'], [/\bgrey/gi, 'gray'], [/metre(?=s?\b)/gi, 'meter'], [/litre(?=s?\b)/gi, 'liter'],
  [/\bfibre/gi, 'fiber'], [/\bcentre(?=s?\b)/gi, 'center'], [/neighbour/gi, 'neighbor'], [/\bmould/gi, 'mold'], [/travell(?=ing|ed|er)/gi, 'travel'],
  [/vapour/gi, 'vapor'], [/aluminium/gi, 'aluminum'], [/\btyre/gi, 'tire'], [/see-saw/gi, 'seesaw'], [/anticlockwise/gi, 'counterclockwise'],
  [/ladybird/gi, 'ladybug'], [/\bmum(?=s?\b)/gi, 'mom'], [/\blicence/gi, 'license'], [/neutralis(?=e|i|a)/gi, 'neutraliz'], [/\btowards\b/gi, 'toward'],
  [/(?<!welding )\btorch(?:es)?\b/gi, 'flashlight'],
];
const ANY = new RegExp(WORDS.map(([re]) => re.source).join('|'), 'i');
const matchCase = (from: string, to: string) =>
  from.length > 1 && from === from.toUpperCase() ? to.toUpperCase() : from[0] !== from[0].toLowerCase() ? to[0].toUpperCase() + to.slice(1) : to;

export function american(s: string): string {
  if (!ANY.test(s)) return s;
  for (const [re, to] of WORDS) s = s.replace(re, m => matchCase(m, to === 'flashlight' && /es$/i.test(m) ? 'flashlights' : to));
  return s;
}

/** Names people typed (a child called Grey) are never changed. */
let names: () => string[] = () => [];
export function keepNames(get: () => string[]) { names = get; }
export function us(s: string): string {
  if (!US || !s) return s;
  const out = american(s);
  return out !== s && names().some(n => n && american(n) !== n && s.includes(n)) ? s : out;
}

const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
function walk(n: Node) {
  if (n.nodeType === 3) { const v = n.nodeValue || '', w = us(v); if (w !== v) n.nodeValue = w; return; }
  if (n.nodeType !== 1) return;
  const el = n as Element; if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
  for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const w = us(v); if (w !== v) el.setAttribute(a, w); } }
  el.childNodes.forEach(walk);
}
/** Keep everything a page shows in American English: its text, its labels and words drawn on a canvas. */
export function americanise(win: Window) {
  if (!US) return;
  const w = win as Window & typeof globalThis, doc = w.document;
  for (const P of [w.CanvasRenderingContext2D?.prototype, w.OffscreenCanvasRenderingContext2D?.prototype] as (CanvasRenderingContext2D | undefined)[]) {
    if (!P) continue;
    const { fillText, strokeText, measureText } = P;
    P.fillText = function (s, ...a) { return fillText.call(this, us(String(s)), ...a); };
    P.strokeText = function (s, ...a) { return strokeText.call(this, us(String(s)), ...a); };
    P.measureText = function (s) { return measureText.call(this, us(String(s))); };
  }
  const start = () => {
    walk(doc.body);
    new w.MutationObserver(list => list.forEach(m => { if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'attributes') { const el = m.target as Element, v = el.getAttribute(m.attributeName!); if (v) { const x = us(v); if (x !== v) el.setAttribute(m.attributeName!, x); } } else walk(m.target); }))
      .observe(doc.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTRS });
  };
  if (doc.body) start(); else doc.addEventListener('DOMContentLoaded', start);
}
