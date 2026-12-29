// A pointing hand that shows an Explorer (not reading yet) where to tap, in place of the written example.
// The world says where, through `window.__curioHand`: the middle of each thing to tap next, and whether it is talking.
export interface HandHook { targets(): { x: number; y: number }[]; talking(): boolean }

const CSS = `#curioHand{position:fixed;left:0;top:0;z-index:8;font-size:64px;line-height:1;pointer-events:none;opacity:0;transition:transform .55s cubic-bezier(.4,0,.2,1),opacity .25s;filter:drop-shadow(0 4px 0 rgba(0,0,0,.4))}
#curioHand.on{opacity:1}#curioHand i{display:block;font-style:normal;transform-origin:40% 0}#curioHand.tap i{animation:curio-hand .5s ease-in-out}
@keyframes curio-hand{50%{transform:translateY(-12px) scale(.86)}}
@media (prefers-reduced-motion:reduce){#curioHand{transition:none}#curioHand.tap i{animation:none}}`;

/** Show the hand until the child taps anywhere. `speak` is called once the world has finished saying its task. Returns a stop function. */
export function pointHand(win: Window, speak: () => void, onStop: () => void): () => void {
  const hook = (win as Window & { __curioHand?: HandHook }).__curioHand, d = win.document;
  if (!hook) return () => { /* nothing to point at */ };
  d.getElementById('curioHand')?.remove();
  if (!d.getElementById('curioHandCss')) { const st = d.createElement('style'); st.id = 'curioHandCss'; st.textContent = CSS; d.head.appendChild(st); }
  const el = d.createElement('div'); el.id = 'curioHand'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<i>👆</i>'; d.body.appendChild(el);
  let k = 0, spoken = false, waited = 0, tapTimer = 0;
  const step = () => {
    const list = hook.targets(); if (!list.length) { el.classList.remove('on'); return; }
    const p = list[k++ % list.length];
    el.style.transform = `translate(${Math.round(p.x - 26)}px,${Math.round(p.y + 4)}px)`; el.classList.add('on'); el.classList.remove('tap');
    clearTimeout(tapTimer); tapTimer = window.setTimeout(() => el.classList.add('tap'), 600);
  };
  const mover = window.setInterval(step, 1500);
  const talker = window.setInterval(() => { waited += 250; if (spoken || (hook.talking() && waited < 12000)) return; spoken = true; clearInterval(talker); speak(); }, 250);
  const stop = () => { clearInterval(mover); clearInterval(talker); clearTimeout(tapTimer); d.removeEventListener('pointerdown', stop, true); el.remove(); onStop(); };
  d.addEventListener('pointerdown', stop, true);
  step(); return stop;
}
