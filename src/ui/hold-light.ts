/** How far a finger may slide and still be on the key it landed on, as in the kit's taps.ts. */
const SLID_PX = 10;

/**
 * The light under a finger that is holding a key: on as it lands, out as it lifts,
 * leaves the key, or the hold has gone off, which the caller says. `keyOf` tells which
 * key an element belongs to, for a control of several keys. Returns the way to put the
 * light out.
 */
export function holdLight(control: HTMLElement, keyOf: (node: Element) => HTMLElement | null = () => control): () => void {
  let lit: HTMLElement | null = null;
  let from: { x: number; y: number } | null = null;
  const out = (): void => {
    lit?.classList.remove('holding');
    lit = null;
    from = null;
  };
  // Gone from its key, where the hold will not go off either.
  const follow = (x: number, y: number): void => {
    if (from === null || Math.hypot(x - from.x, y - from.y) <= SLID_PX) return;
    const under = document.elementFromPoint(x, y);
    if (under === null || !control.contains(under) || keyOf(under) !== lit) out();
  };
  control.addEventListener('pointerdown', (e) => {
    out();
    lit = keyOf(e.target as Element);
    from = { x: e.clientX, y: e.clientY };
    lit?.classList.add('holding');
  });
  control.addEventListener('pointermove', (e) => follow(e.clientX, e.clientY));
  // A mouse is not held to the key as a finger is: nothing more is heard of it here.
  control.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') out();
  });
  // A finger that the browser has taken for a scroll sends no pointer events any more, but
  // its touches still come to the element it landed on.
  control.addEventListener('touchmove', (e) => follow(e.changedTouches[0].clientX, e.changedTouches[0].clientY), { passive: true });
  for (const type of ['pointerup', 'touchend', 'touchcancel'] as const) control.addEventListener(type, out);
  return out;
}
