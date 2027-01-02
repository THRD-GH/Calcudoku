import { bit, digitsOf } from '../core/lines.ts';
import type { Cage, Puzzle } from '../core/types.ts';
import type { HighlightSettings } from '../game/storage.ts';
import { el } from '../kit/dom.ts';
import { many } from '../kit/words.ts';

/** What the board shows at one moment. */
export interface BoardView {
  /** The digit in each cell, 0 for none. */
  values: readonly number[];
  /** The pencil marks in each cell, as bits. */
  marks: readonly number[];
  /** The picked cell, or -1. */
  selected: number;
  /** Cells with a digit that is known to be wrong. */
  wrong: ReadonlySet<number>;
  /** Cells with a digit that breaks a rule. */
  clashing?: readonly number[];
  /** Cages whose digits do not make their number. */
  missed?: readonly Cage[];
  /** What stands out because of the picked cell: all of it, unless the player wants less. */
  highlights?: HighlightSettings;
}

const ALL_HIGHLIGHTS: HighlightSettings = { highlightLines: true, highlightCage: true, highlightSameDigit: true };

const SVG = 'http://www.w3.org/2000/svg';

const SPOKEN = { '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by' } as const;

/**
 * The lines of the board, in cells: thin inside a cage, heavy around it. Runs
 * of the same kind are drawn as one line, so that a cage is one clean shape.
 */
function linesFor(size: number, cageOf: readonly number[]): { thin: string; heavy: string } {
  let thin = '';
  let heavy = '';
  for (const across of [true, false]) {
    for (let line = 1; line < size; line++) {
      let from = 0;
      const heavyAt = (i: number): boolean =>
        across
          ? cageOf[(line - 1) * size + i] !== cageOf[line * size + i]
          : cageOf[i * size + line - 1] !== cageOf[i * size + line];
      for (let i = 1; i <= size; i++) {
        if (i < size && heavyAt(i) === heavyAt(i - 1)) continue;
        const path = across ? `M${from} ${line}H${i}` : `M${line} ${from}V${i}`;
        if (heavyAt(i - 1)) heavy += path;
        else thin += path;
        from = i;
      }
    }
  }
  return { thin, heavy };
}

/** The grid with its cages. Built once for a puzzle, then painted in place. */
export class Board {
  readonly node: HTMLElement;
  private readonly puzzle: Puzzle;
  private readonly cageOf: number[] = [];
  private readonly cells: HTMLElement[] = [];
  private readonly digits: HTMLElement[] = [];
  private readonly marks: HTMLElement[] = [];
  /** The cells a hint speaks of. */
  private spotlit = new Set<number>();

  constructor(puzzle: Puzzle) {
    this.puzzle = puzzle;
    const { size, cages } = puzzle;
    cages.forEach((cage, k) => cage.cells.forEach((cell) => (this.cageOf[cell] = k)));
    this.node = el('div', {
      class: 'board',
      role: 'grid',
      'aria-label': `Calcudoku, ${size} by ${size}`,
      'aria-rowcount': size,
      'aria-colcount': size,
      // The marks stand in two rows, under the target.
      style: `--n:${size};--mark-columns:${Math.ceil(size / 2)}`,
    });
    for (let cell = 0; cell < size * size; cell++) {
      const cage = cages[this.cageOf[cell]];
      const digit = el('span', { class: 'digit' });
      const marks = el('span', { class: 'marks' });
      for (let d = 1; d <= size; d++) marks.append(el('em'));
      const node = el(
        'i',
        {
          class: 'cell',
          role: 'gridcell',
          tabindex: -1,
          'aria-rowindex': Math.floor(cell / size) + 1,
          'aria-colindex': (cell % size) + 1,
          'data-cell': cell,
        },
        cage.cells[0] === cell && el('b', { class: 'target', text: `${cage.target}${cage.sign}` }),
        digit,
        marks,
      );
      this.cells.push(node);
      this.digits.push(digit);
      this.marks.push(marks);
      this.node.append(node);
    }
    this.node.append(this.outline());
  }

  private outline(): SVGSVGElement {
    const { size } = this.puzzle;
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'cages');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('aria-hidden', 'true');
    for (const [name, d] of Object.entries(linesFor(size, this.cageOf))) {
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('class', name);
      path.setAttribute('d', d);
      svg.append(path);
    }
    return svg;
  }

  /** The cell an element of the board belongs to, or -1. */
  cellAt(node: Element): number {
    const cell = node.closest<HTMLElement>('.cell');
    return cell && this.node.contains(cell) ? Number(cell.dataset.cell) : -1;
  }

  nodesOf(cells: readonly number[]): HTMLElement[] {
    return cells.map((cell) => this.cells[cell]);
  }

  /** Marks these cells, and no others, from the next time the board is painted. */
  spotlight(cells: readonly number[]): void {
    this.spotlit = new Set(cells);
  }

  focus(cell: number): void {
    this.cells[cell]?.focus({ preventScroll: true });
  }

  paint({ values, marks, selected, wrong, clashing = [], missed = [], highlights = ALL_HIGHLIGHTS }: BoardView): void {
    const { size, cages } = this.puzzle;
    const cage = this.cageOf[selected] ?? -1;
    const row = Math.floor(selected / size);
    const col = selected % size;
    this.cells.forEach((node, cell) => {
      const value = values[cell];
      const picked = cell === selected;
      const inLine = selected >= 0 && (Math.floor(cell / size) === row || cell % size === col);
      const fault = wrong.has(cell) ? 'incorrect' : clashing.includes(cell) ? 'breaks a rule' : '';
      const { highlightLines, highlightCage, highlightSameDigit } = highlights;
      node.className = [
        'cell',
        picked && 'sel',
        highlightCage && !picked && this.cageOf[cell] === cage && 'cage-peer',
        highlightLines && !picked && inLine && 'peer',
        highlightSameDigit && !picked && selected >= 0 && value !== 0 && value === values[selected] && 'same',
        fault && 'wrong',
        missed.some(({ cells }) => cells[0] === cell) && 'missed',
        this.spotlit.has(cell) && 'spotlit',
      ]
        .filter(Boolean)
        .join(' ');
      node.tabIndex = picked || (selected < 0 && cell === 0) ? 0 : -1;
      node.setAttribute('aria-selected', String(picked));
      node.setAttribute('aria-label', labelFor(cell, size, cages[this.cageOf[cell]], value, marks[cell], fault));
      this.digits[cell].textContent = value ? String(value) : '';
      [...this.marks[cell].children].forEach((mark, i) => {
        mark.textContent = !value && marks[cell] & bit(i + 1) ? String(i + 1) : '';
      });
    });
  }
}

function labelFor(cell: number, size: number, cage: Cage, value: number, marks: number, fault: string): string {
  const what = value ? `${value}${fault && `, ${fault}`}` : marks ? `pencilled ${digitsOf(marks).join(' ')}` : 'empty';
  return `row ${Math.floor(cell / size) + 1}, column ${(cell % size) + 1}, cage ${cage.target} ${SPOKEN[cage.sign]} in ${many(cage.cells.length, 'cell')}, ${what}`;
}
