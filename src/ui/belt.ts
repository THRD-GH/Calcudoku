import type { Level } from '../core/types.ts';

const SVG = 'http://www.w3.org/2000/svg';

/** The colours of the belts, the same in every DanDoku game. The black one is the ink of the words beside it. */
const COLOURS: Record<Level, string> = {
  1: '#fffdfa',
  2: '#efc44f',
  3: '#6c9a72',
  4: '#3979a8',
  5: '#8a563b',
  6: '#17273d',
};

export interface BeltInfo {
  name: string;
  rank: string;
  descriptor: string;
  /** What its puzzles ask for, in a few words. */
  asks: string;
}

/**
 * The names and ranks are those of every DanDoku game. What a belt asks for is this
 * game's own: the hardest kind of deduction its puzzles need, the same on every board.
 */
export const BELTS: Record<Level, BeltInfo> = {
  1: { name: 'White belt', rank: '5th Kyū', descriptor: 'Foundations', asks: 'cages with only one set of digits' },
  2: { name: 'Yellow belt', rank: '4th Kyū', descriptor: 'Developing', asks: 'cages with several sets' },
  3: { name: 'Green belt', rank: '3rd Kyū', descriptor: 'Confident', asks: 'adding up a whole row' },
  4: { name: 'Blue belt', rank: '2nd Kyū', descriptor: 'Advanced', asks: 'cages that rule digits out' },
  5: { name: 'Brown belt', rank: '1st Kyū', descriptor: 'Expert', asks: 'pairs and triples' },
  6: { name: 'Black belt', rank: '1st Dan', descriptor: 'Dan challenge', asks: 'two rows worked together' },
};

/**
 * The belt, with the same lines as in the other DanDoku games: a band with two rows of
 * stitching, the knot on it, and two tails. The black one has its rank on the knot.
 */
export function belt(level: Level, width = 28): SVGSVGElement {
  const colour = COLOURS[level];
  const height = Math.round((width * 22) / 48);

  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 48 22');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'belt');

  const path = (d: string, cls: string, fill: string): void => {
    const node = document.createElementNS(SVG, 'path');
    node.setAttribute('d', d);
    node.setAttribute('fill', fill);
    node.setAttribute('class', cls);
    svg.append(node);
  };

  path('M1 5 H47 V13 H1 Z', 'belt-stroke', colour);
  path('M3 7.3 H45 M3 10.7 H45', 'belt-stitch', 'none');
  path('M23 12.5 L29.5 21 L34.5 21 L27.5 12.5 Z', 'belt-stroke', colour);
  path('M20.5 12.5 L13.5 21 L18.5 21 L25 12.5 Z', 'belt-stroke', colour);
  path('M19.5 3.5 H28.5 V14.5 H19.5 Z', 'belt-stroke', colour);
  path('M19.5 3.5 L28.5 14.5', 'belt-fold', 'none');

  if (level === 6) {
    const dan = document.createElementNS(SVG, 'text');
    dan.setAttribute('x', '24');
    dan.setAttribute('y', '10.8');
    dan.setAttribute('text-anchor', 'middle');
    dan.setAttribute('class', 'belt-dan');
    dan.textContent = 'DAN';
    svg.append(dan);
  }

  return svg;
}
