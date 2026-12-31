import type { Size } from '../core/types.ts';

const NS = 'http://www.w3.org/2000/svg';
const COLOURS = ['plain', 'blue', 'coral', 'gold'];

/** The cages of a real puzzle on each board, a letter for each, and which of the colours each cage has. No two neighbours have the same. */
const BOARDS: Record<Size, [rows: string, colours: string]> = {
  4: ['aabc dbbc deff deef', '023130'],
  5: ['aabcc ddbce ffgge hfiie hhijj', '0231001231'],
  6: ['abbbcc addeff gdeefh gijkhh gijkll mmjnnn', '32001321303012'],
  7: ['aabbcdd eeebcdf gghiiif hhhjkll mnnjkop mmnqkop rrqqkoo', '101220303101133220'],
};

/** A board in small. All four are about the same size, with cells of whole pixels, so that every line is sharp. */
export function boardIcon(size: Size): SVGSVGElement {
  const [text, colours] = BOARDS[size];
  const rows = text.split(' ');
  const cell = Math.round(49 / size);
  const side = cell * size;
  const filled = COLOURS.map(() => '');
  let walls = `M0 0h${side}v${side}h${-side}z`;
  rows.forEach((row, r) =>
    [...row].forEach((cage, c) => {
      const [x, y] = [c * cell, r * cell];
      filled[Number(colours[cage.charCodeAt(0) - 97])] += `M${x} ${y}h${cell}v${cell}h${-cell}z`;
      if (c + 1 < size && row[c + 1] !== cage) walls += `M${x + cell} ${y}v${cell}`;
      if (r + 1 < size && rows[r + 1][c] !== cage) walls += `M${x} ${y + cell}h${cell}`;
    }),
  );

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'board-icon');
  svg.setAttribute('aria-hidden', 'true');
  // The frame is two pixels wide, and half of it lies outside the cells.
  svg.setAttribute('viewBox', `-1 -1 ${side + 2} ${side + 2}`);
  svg.setAttribute('width', String(side + 2));
  svg.setAttribute('height', String(side + 2));
  [...filled, walls].forEach((d, i) => {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('class', COLOURS[i] ?? 'walls');
    path.setAttribute('d', d);
    svg.append(path);
  });
  return svg;
}
