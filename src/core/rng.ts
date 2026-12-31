/**
 * Random numbers from 0 up to 1, on every device the same ones for the same start. This is
 * sfc32 by Chris Doty-Humphrey. It is this one because it remembers 128 bits: the search for
 * a puzzle can take a million numbers, and when there were only 32 bits, two searches would
 * come across each other and end at the same board.
 */
export function randomFrom(a: number, b = 0, c = 0): () => number {
  let count = 1;
  const next = (): number => {
    const out = (a + b + count) | 0;
    count = (count + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (((c << 21) | (c >>> 11)) + out) | 0;
    return out >>> 0;
  };
  // The start is three small numbers. After these rounds nothing can be seen of that.
  for (let i = 0; i < 20; i++) next();
  return () => next() / 2 ** 32;
}

export function shuffle<T>(list: T[], rnd: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const held = list[i];
    list[i] = list[j];
    list[j] = held;
  }
  return list;
}
