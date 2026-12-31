/**
 * The page with a puzzle on it: the bar, the board, and the keys under it, with the
 * numbers on one side and the tools on the other. In a window too low for that the keys
 * are beside the board. Nothing else is on it.
 */
import { possible } from '../core/possible.ts';
import { displayPuzzleId } from '../core/types.ts';
import type { Puzzle, PuzzleId } from '../core/types.ts';
import { Game } from '../game/state.ts';
import type { SavedGame } from '../game/state.ts';
import { el, formatTime, many } from '../kit/dom.ts';
import { fireworks } from '../kit/fireworks.ts';
import { backIcon, checkIcon, eraseIcon, hintIcon, marksIcon, pauseIcon, playIcon, redoIcon, undoIcon } from '../kit/icons.ts';
import { digitKey } from '../kit/keys.ts';
import { confirmDialog, openOverlay, overlaysOpen, toast } from '../kit/panels.ts';
import { bindTap } from '../kit/taps.ts';
import { themeToggle } from '../kit/theme.ts';
import type { AppContext } from './app-context.ts';
import { BELTS } from './belt.ts';
import { Board } from './board.ts';
import { tapsToTakeBack } from './double-tap.ts';
import type { DigitTap } from './double-tap.ts';
import { holdLight } from './hold-light.ts';
import { nextIcon, restartIcon } from './icons.ts';

/**
 * The full board can be seen for a moment before the box with the time comes up. A finger that
 * has written the last digit with two quick taps is off the screen by then as well.
 */
const WIN_BOX_MS = 480;

/** The four colours of the keys say what a key does before its drawing is read. */
type Group = 'edit' | 'aid' | 'session';

export class Play {
  readonly node: HTMLElement;
  readonly game: Game;
  private readonly app: AppContext;
  private readonly board: Board;
  private readonly clock = el('button', { class: 'clock', type: 'button', 'aria-label': 'Time' });
  private readonly undoKey = this.key('edit', 'Undo', undoIcon());
  private readonly redoKey = this.key('edit', 'Redo', redoIcon());
  private readonly pauseKey = this.key('session', 'Pause', pauseIcon());
  private ticker?: ReturnType<typeof setInterval>;
  private winBox?: ReturnType<typeof setTimeout>;
  private selected = -1;
  private paused = false;
  /** Solved: the board is only there to be looked at. */
  finished = false;
  private taps: DigitTap[] = [];

  constructor(app: AppContext, id: PuzzleId, puzzle: Puzzle, saved: SavedGame | null) {
    this.app = app;
    this.game = new Game(id, puzzle, saved);
    this.board = new Board(puzzle);
    bindTap(
      this.board.node,
      { onTap: (cell) => this.select(cell), tapOnDown: true, forgiveDrift: true, quick: true },
      (node) => this.board.cellAt(node),
    );
    this.clock.addEventListener('click', () => {
      this.clock.classList.toggle('hidden-time');
      this.tick();
    });
    this.node = el(
      'div',
      { class: 'play', style: `--n:${puzzle.size}` },
      this.bar(),
      el('div', { class: 'board-area' }, this.board.node),
      this.controls(),
    );
    this.select(this.game.emptyCells()[0] ?? 0);
    this.tick();
  }

  /** It is on the screen, for the first time or once more. */
  open(): void {
    this.seen(true);
    this.ticker = setInterval(() => this.tick(), 500);
  }

  /** It has gone from the screen. */
  close(): void {
    clearInterval(this.ticker);
    clearTimeout(this.winBox);
    this.game.pause();
    this.app.keep(this.game);
  }

  private bar(): HTMLElement {
    const { id, puzzle } = this.game;
    const back = el('button', { class: 'icon-button', type: 'button', 'aria-label': 'Back to the menu', title: 'Back to the menu' }, backIcon());
    back.addEventListener('click', () => this.app.goMenu());
    return el(
      'header',
      { class: 'play-bar' },
      back,
      el(
        'div',
        { class: 'play-id' },
        el('b', { text: displayPuzzleId(id) }),
        el('span', { text: `${'★'.repeat(id.level)}${'☆'.repeat(6 - id.level)} · ${puzzle.size}×${puzzle.size}` }),
      ),
      this.clock,
      themeToggle(() => this.app.settings, (theme) => this.app.setTheme(theme)),
    );
  }

  // ----------------------------------------------------------------------- keys

  private key(group: Group, name: string, drawing: SVGSVGElement, hold = false): HTMLButtonElement {
    const title = hold ? `${name} (hold)` : name;
    return el('button', { class: `key ${group}`, type: 'button', 'aria-label': name, title }, drawing);
  }

  /** A key that goes off on a tap, or only when it is held. It is dead while the board is hidden. */
  private bind(key: HTMLButtonElement, act: () => void, hold: boolean, quick: boolean): HTMLButtonElement {
    const press = (): void => {
      if (!this.paused && !this.finished) act();
    };
    if (!hold) {
      bindTap(key, { onTap: press, quick });
      return key;
    }
    const light = holdLight(key);
    bindTap(key, {
      onLong: () => {
        light();
        press();
      },
      onTap: () => {
        light();
        if (!this.finished) toast(`Hold ${key.getAttribute('aria-label')} to use it.`);
      },
      doubleTap: false,
      quick,
    });
    return key;
  }

  private controls(): HTMLElement {
    const { size } = this.game.puzzle;
    const numbers = el('div', { class: 'keypad', 'data-count': size });
    for (let digit = 1; digit <= size; digit++) {
      numbers.append(el('button', { class: 'key digit', type: 'button', 'data-digit': digit, text: String(digit) }));
    }
    const keyOf = (node: Element): HTMLElement | null => node.closest<HTMLElement>('[data-digit]');
    const light = holdLight(numbers, keyOf);
    // Between two digits a finger is in a hurry, and slides as it lifts: hence `quick`.
    bindTap(
      numbers,
      {
        onTap: (digit) => this.tap(digit),
        onLong: (digit) => {
          light();
          this.answer(digit);
        },
        onDouble: (digit) => this.answerTwice(digit),
        quick: true,
      },
      (node) => Number(keyOf(node)?.dataset.digit ?? -1),
    );

    const marks = this.bind(this.key('aid', 'Marks', marksIcon(), true), () => this.fillMarks(), true, false);
    const check = this.bind(this.key('aid', 'Check', checkIcon(), true), () => this.check(), true, false);
    const hint = this.bind(this.key('aid', 'Hint', hintIcon()), () => toast('Hints are not built yet.'), false, false);
    const erase = this.bind(this.key('edit', 'Clear', eraseIcon(), true), () => this.erase(), true, true);
    this.bind(this.undoKey, () => this.move(this.game.undo()), false, true);
    this.bind(this.redoKey, () => this.move(this.game.redo()), false, true);
    this.pauseKey.addEventListener('click', () => this.setPaused(!this.paused));
    const next = this.key('session', 'New puzzle', nextIcon());
    next.addEventListener('click', () => this.next());
    const restart = this.key('session', 'Restart', restartIcon());
    restart.addEventListener('click', () => this.restart());

    // The tools have the places they have in Kakuro. New puzzle and Restart stand where it
    // has its table and its zoom, which this game does not need.
    return el(
      'div',
      { class: 'controls' },
      numbers,
      el('div', { class: 'tools' }, next, marks, check, restart, hint, this.pauseKey, this.undoKey, this.redoKey, erase),
    );
  }

  // -------------------------------------------------------------------- playing

  private select(cell: number): void {
    if (cell < 0 || this.paused) return;
    this.selected = cell;
    this.paint();
    this.board.focus(cell);
  }

  private paint(): void {
    const { values, marks, flagged } = this.game;
    this.board.paint({ values, marks, selected: this.finished ? -1 : this.selected, wrong: flagged });
    this.undoKey.disabled = this.finished || !this.game.canUndo;
    this.redoKey.disabled = this.finished || !this.game.canRedo;
  }

  private tap(digit: number): void {
    if (this.paused || this.finished || digit < 1) return;
    this.taps = [...this.taps.slice(-3), { digit, cell: this.selected, at: performance.now() }];
    this.game.tapDigit(this.selected, digit);
    this.changed();
  }

  private answer(digit: number): void {
    if (this.paused || this.finished || digit < 1) return;
    this.game.forceDigit(this.selected, digit);
    this.changed();
  }

  private answerTwice(digit: number): void {
    const back = tapsToTakeBack(this.taps, digit, this.selected, performance.now());
    if (back === 0) return;
    for (let i = 0; i < back; i++) this.game.undo();
    this.taps = [];
    this.answer(digit);
  }

  private erase(): void {
    this.game.erase(this.selected);
    this.changed();
  }

  private fillMarks(): void {
    this.move(this.game.fillMarks(possible(this.game.puzzle, this.game.values)));
  }

  private move(done: boolean): void {
    if (done) this.changed();
  }

  private changed(): void {
    this.paint();
    if (this.game.solved) return this.win();
    this.app.keep(this.game);
    if (this.game.emptyCells().length === 0) toast('The board is full, but something is not right yet.');
  }

  private check(): void {
    const wrong = this.game.wrongCells();
    this.game.flagged = new Set(wrong);
    this.paint();
    const left = this.game.emptyCells().length;
    toast(wrong.length ? `${many(wrong.length, 'wrong digit')} marked.` : `Nothing wrong so far. ${many(left, 'cell')} to go.`);
  }

  private setPaused(on: boolean): void {
    if (this.finished) return;
    this.paused = on;
    this.node.classList.toggle('paused', on);
    this.pauseKey.classList.toggle('on', on);
    this.pauseKey.setAttribute('aria-label', on ? 'Resume' : 'Pause');
    this.pauseKey.replaceChildren(on ? playIcon() : pauseIcon());
    if (on) this.game.pause();
    else this.game.start();
    this.tick();
  }

  private next(): void {
    // What is on the board is kept, so leaving it asks nothing.
    this.app.playNew(this.game.id);
  }

  private restart(): void {
    const again = (): void => {
      this.game.restart();
      this.finished = false;
      this.setPaused(false);
      this.app.keep(this.game);
      this.select(0);
    };
    if (this.game.untouched) again();
    else confirmDialog('Clear the board and start this puzzle again?', again, 'Restart');
  }

  private win(): void {
    this.finished = true;
    this.game.pause();
    this.app.finish(this.game);
    this.paint();
    this.tick();
    this.winBox = setTimeout(() => this.showWin(), WIN_BOX_MS);
  }

  private showWin(): void {
    const { id, time } = this.game;
    const button = (label: string, act: () => void, more = ''): HTMLElement => {
      const node = el('button', { class: `btn ${more}`.trim(), type: 'button' }, label);
      node.addEventListener('click', () => {
        close();
        act();
      });
      return node;
    };
    const panel = el(
      'div',
      { class: 'panel' },
      el('h2', {}, 'Solved'),
      el('p', { class: 'won-time' }, formatTime(time)),
      el('p', {}, `${displayPuzzleId(id)} · ${BELTS[id.level].name}`),
      el('div', { class: 'actions' }, button('Main menu', () => this.app.goMenu()), button('New puzzle', () => this.next(), 'primary')),
    );
    // The board is not darkened behind it, and a tap beside the box leaves only the board.
    const close = openOverlay(() => panel, { readFirst: true, overlayClass: 'undimmed', onClosed: () => stop() });
    const stop = fireworks({ above: panel });
  }

  private tick(): void {
    this.clock.textContent = this.clock.classList.contains('hidden-time') ? '··:··' : formatTime(this.game.time);
  }

  // --------------------------------------------------------- the page around it

  onKey(e: KeyboardEvent): void {
    if (overlaysOpen() > 0 || this.paused || this.finished) return;
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      e.preventDefault();
      this.move(key === 'y' || e.shiftKey ? this.game.redo() : this.game.undo());
      return;
    }
    const { size } = this.game.puzzle;
    const pressed = digitKey(e);
    const steps: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (pressed && pressed.digit >= 1 && pressed.digit <= size) {
      e.preventDefault();
      if (pressed.shift) this.answer(pressed.digit);
      else this.tap(pressed.digit);
    } else if (e.key in steps) {
      e.preventDefault();
      const [down, right] = steps[e.key];
      const row = Math.floor(this.selected / size) + down;
      const col = (this.selected % size) + right;
      if (row >= 0 && row < size && col >= 0 && col < size) this.select(row * size + col);
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      this.erase();
    }
  }

  /** The page is hidden or seen again. Time passes only while it can be seen. */
  seen(visible: boolean): void {
    if (this.paused || this.finished) return;
    if (visible) this.game.start();
    else this.game.pause();
  }
}
