import { openSets } from '../core/open-sets.ts';
import type { OpenSet } from '../core/open-sets.ts';
import type { Cage } from '../core/types.ts';
import type { Game } from '../game/state.ts';
import { el } from '../kit/dom.ts';
import { foldIcon } from '../kit/icons.ts';
import { bindTap } from '../kit/taps.ts';
import { list } from '../kit/words.ts';
import { grouped, worth, written } from './hint-text.ts';

const upwards = (a: number, b: number): number => a - b;

/**
 * The table: which sets of digits still fit the cage of the picked cell. It goes with the
 * cell, and has a place of its own, so that it is read against the board and never lies on
 * it. A tap on a set writes it as marks, and a hold crosses it off.
 */
export class Table {
  readonly node: HTMLElement;
  private readonly name = el('b', { class: 'sets-cage' });
  private readonly list = el('div', { class: 'sets-list' });
  /** As much of the list as there is room for. */
  private readonly view = el('div', { class: 'sets-view' }, this.list);
  /** Leads to the sets that are out of sight, and from the last ones back to the first. */
  private readonly more = el('button', { class: 'sets-more', type: 'button', 'aria-label': 'More sets', title: 'More sets' }, foldIcon(true, 13));
  private readonly game: Game;
  private cage: Cage | undefined;
  private sets: OpenSet[] = [];
  /** What it shows, so that it is only built anew for something else. */
  private shown = '';
  /**
   * The sets that were crossed off, for each cage by its first cell. That was said of the
   * digits that were in the cage then, and is forgotten once there are others in it.
   */
  private readonly off = new Map<number, { digits: string; keys: Set<number> }>();

  constructor(game: Game, pencil: (cage: Cage, marks: readonly number[]) => void) {
    this.game = game;
    this.node = el('div', { class: 'sets', role: 'group', 'aria-label': 'Table' }, this.name, this.view, this.more);
    this.more.addEventListener('click', () => this.onwards());
    this.view.addEventListener('scroll', () => this.turn(), { passive: true });
    // Not at once, because what it does to the size would be told to it again.
    new ResizeObserver(() => requestAnimationFrame(() => this.fit())).observe(this.node);
    const chipOf = (node: Element): HTMLElement | null => node.closest<HTMLElement>('.set');
    bindTap(
      this.list,
      {
        onTap: (i) => {
          if (this.cage && this.sets[i]) pencil(this.cage, this.sets[i].keep);
        },
        onLong: (i) => this.crossOff(i),
        doubleTap: false,
        light: true,
      },
      (node) => Number(chipOf(node)?.dataset.set ?? -1),
    );
  }

  /** The cage of this cell. Without a cell it is empty, and only keeps its place. */
  show(cell: number): void {
    const { puzzle, values, marks } = this.game;
    const cage = puzzle.cages.find(({ cells }) => cells.includes(cell));
    this.cage = cage;
    this.node.classList.toggle('empty', !cage);
    if (!cage) return;
    const digits = cage.cells.map((at) => values[at]);
    const off = this.offIn(cage);
    this.sets = openSets(puzzle, cage, values, marks);
    const shown = [cage.cells[0], digits, this.sets.map(({ key }) => key)].join('|');
    if (shown === this.shown) return;
    this.shown = shown;
    this.view.scrollTop = 0;
    this.name.textContent = `${cage.target}${cage.sign}`;
    const note = (text: string, kind: string): HTMLElement => el('span', { class: `sets-note ${kind}`, text });
    if (digits.every(Boolean)) {
      const makes = worth(cage.sign, digits);
      this.list.replaceChildren(note(`${written(cage.sign, digits)} = ${grouped(makes)}`, makes === cage.target ? 'met' : 'missed'));
    } else if (this.sets.length === 0) {
      this.list.replaceChildren(note('Nothing fits', 'missed'));
    } else {
      const there = digits.filter(Boolean).sort(upwards);
      this.list.replaceChildren(...this.sets.map((set, i) => this.chip(set, i, there, off.has(set.key))));
    }
    this.fit();
  }

  private get atEnd(): boolean {
    const { scrollTop, clientHeight, scrollHeight } = this.view;
    return scrollTop + clientHeight >= scrollHeight - 1;
  }

  /** The first line that could not be seen whole comes to the top. */
  private onwards(): void {
    const { view, list, atEnd } = this;
    const foot = view.scrollTop + view.clientHeight + 1;
    const next = ([...list.children] as HTMLElement[]).find((set) => set.offsetTop + set.offsetHeight > foot);
    view.scrollTop = atEnd || !next ? 0 : next.offsetTop - list.offsetTop;
  }

  private turn(): void {
    this.more.classList.toggle('back', this.atEnd);
  }

  /** The way to the other sets is only there if there are some. */
  private fit(): void {
    this.more.hidden = true;
    this.more.hidden = this.view.scrollHeight <= this.view.clientHeight + 1;
    this.turn();
  }

  /** The puzzle begins again, with nothing crossed off. */
  restart(): void {
    this.off.clear();
    this.shown = '';
  }

  private chip({ rest }: OpenSet, i: number, there: readonly number[], off: boolean): HTMLElement {
    return el(
      'button',
      {
        class: off ? 'set off' : 'set',
        type: 'button',
        'data-set': i,
        'aria-label': list([...there, ...rest].map(String)),
        title: 'Tap to pencil in, hold to cross off',
      },
      ...there.map((digit) => el('b', { text: String(digit) })),
      ...rest.map((digit) => el('span', { text: String(digit) })),
    );
  }

  private offIn({ cells }: Cage): Set<number> {
    const digits = cells.map((cell) => this.game.values[cell]).join();
    const known = this.off.get(cells[0]);
    if (known?.digits === digits) return known.keys;
    const keys = new Set<number>();
    this.off.set(cells[0], { digits, keys });
    return keys;
  }

  private crossOff(i: number): void {
    const set = this.sets[i];
    if (!this.cage || !set) return;
    const off = this.offIn(this.cage);
    if (!off.delete(set.key)) off.add(set.key);
    // The finger is still on it, so it is changed and not built anew.
    this.list.children[i].classList.toggle('off', off.has(set.key));
  }
}
