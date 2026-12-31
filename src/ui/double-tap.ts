/** A digit that went into a cell, and when. */
export interface DigitTap {
  digit: number;
  cell: number;
  at: number;
}

/** A little more than the longest double tap, because the first of the two is that old by then. */
const TAKE_BACK_MS = 1000;

/**
 * How many of the last taps a double tap takes back before it writes the answer: the
 * two it is made of, or none. Each has done its work by the time the double tap is
 * known. If they went into two different cells it was no double tap but one digit
 * for each cell.
 */
export function tapsToTakeBack(taps: readonly DigitTap[], digit: number, cell: number, now: number): 0 | 2 {
  const both = taps.slice(-2);
  return both.length === 2 && both.every((tap) => tap.digit === digit && tap.cell === cell && now - tap.at <= TAKE_BACK_MS) ? 2 : 0;
}
