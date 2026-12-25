// Safari on iOS 26 draws centred or right-aligned Hindi on a canvas as if it were left-aligned, so signs and
// labels were cut off at the right. The measured width is correct, so Hindi is placed by hand and drawn left-aligned.
const HINDI = /[\u0900-\u097F]/;

/** Fix canvas text in this window (each lab's iframe has its own canvas, so each one asks for it). */
export function fixCanvasText(w: Window & typeof globalThis) {
  const proto = w.CanvasRenderingContext2D?.prototype as (CanvasRenderingContext2D & { curioFixed?: boolean }) | undefined;
  if (!proto || proto.curioFixed) return;
  proto.curioFixed = true;
  for (const name of ['fillText', 'strokeText'] as const) {
    const draw = proto[name];
    proto[name] = function (this: CanvasRenderingContext2D, text: string, x: number, y: number, max?: number) {
      const a = this.textAlign, put = (px: number) => (max === undefined ? draw.call(this, text, px, y) : draw.call(this, text, px, y, max));
      if ((a !== 'center' && a !== 'right') || !HINDI.test(text)) return put(x);
      const wide = Math.min(this.measureText(text).width, max ?? Infinity);
      this.textAlign = 'left';
      put(a === 'center' ? x - wide / 2 : x - wide);
      this.textAlign = a;
    };
  }
}
