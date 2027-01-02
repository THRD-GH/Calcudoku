/**
 * The page with a puzzle on it: the bar, the board, and the keys under it, with the
 * numbers on one side and the tools on the other. In a window too low for that the keys
 * are beside the board. Nothing else is on it.
 */
import { geometryOf, hintTools } from '../core/hints.ts';
import { possible } from '../core/possible.ts';
import { displayPuzzleId } from '../core/types.ts';
import type { Puzzle, PuzzleId } from '../core/types.ts';
import { Calculator } from '../game/calculator.ts';
import { Game } from '../game/state.ts';
import type { SavedGame } from '../game/state.ts';
import { unfinishedGame } from '../game/storage.ts';
import { el, formatTime } from '../kit/dom.ts';
import { fireworks } from '../kit/fireworks.ts';
import { findHint } from '../kit/hint.ts';
import { holdKey, holdLetter } from '../kit/holds.ts';
import type { HoldKey } from '../kit/holds.ts';
import { backIcon, moreIcon, pauseIcon, playIcon } from '../kit/icons.ts';
import { keepClear } from '../kit/keep-clear.ts';
import { digitKey } from '../kit/keys.ts';
import { confirmDialog, openOverlay, overlaysOpen, toast } from '../kit/panels.ts';
import { bindTap, screenChanged } from '../kit/taps.ts';
import { themeToggle } from '../kit/theme.ts';
import { keepScreenAwake } from '../kit/wakelock.ts';
import { many, word } from '../kit/words.ts';
import type { AppContext } from './app-context.ts';
import { BELTS } from './belt.ts';
import { Board } from './board.ts';
import { openCalculator } from './calculator.ts';
import { tapsToTakeBack } from './double-tap.ts';
import type { DigitTap } from './double-tap.ts';
import { cellName, hintText } from './hint-text.ts';
import { iconButton } from './icons.ts';
import { openPuzzleMenu } from './puzzle-menu.ts';
import { Table } from './table.ts';
import { TOOLS, needsHold } from './tools.ts';
import type { Tool } from './tools.ts';

/**
 * The full board can be seen for a moment before the box with the time comes up. A finger that
 * has written the last digit with two quick taps is off the screen by then as well.
 */
const WIN_BOX_MS = 480;

export class Play {
  readonly node: HTMLElement;
  readonly game: Game;
  private readonly app: AppContext;
  private readonly board: Board;
  /** Its place, which is as large as the largest board. */
  private readonly area: HTMLElement;
  private readonly table: Table;
  private readonly keys: HTMLElement;
  private readonly clock = el('button', { class: 'clock', type: 'button', 'aria-label': 'Time' });
  private readonly tableKey: HTMLButtonElement;
  private readonly undoKey: HTMLButtonElement;
  private readonly redoKey: HTMLButtonElement;
  private readonly pauseKey: HTMLButtonElement;
  /** The last sum is still there when the calculator is opened again. */
  private readonly sum = new Calculator();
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
      app.settings.showTimer = !app.settings.showTimer;
      app.settingsChanged();
    });
    this.table = new Table(this.game, (cage, marks) => this.move(this.game.pencil(cage.cells, marks)));
    this.area = el('div', { class: 'board-area' }, this.board.node);
    this.tableKey = this.key(TOOLS.table, () => this.toggleTable());
    this.undoKey = this.key(TOOLS.undo, () => this.move(this.game.undo()));
    this.redoKey = this.key(TOOLS.redo, () => this.move(this.game.redo()));
    this.pauseKey = this.key(TOOLS.pause, () => this.setPaused(!this.paused));
    this.keys = this.controls();
    this.node = el(
      'div',
      { class: 'play', style: `--n:${puzzle.size}` },
      this.bar(),
      this.area,
      this.table.node,
      this.keys,
    );
    this.select(this.game.emptyCells()[0] ?? 0);
    this.tick();
  }

  /** It is on the screen, for the first time or once more. */
  open(): void {
    this.seen(!document.hidden);
    this.wearSettings();
    this.ticker = setInterval(() => this.tick(), 500);
  }

  /** It has gone from the screen. */
  close(): void {
    clearInterval(this.ticker);
    clearTimeout(this.winBox);
    keepScreenAwake(false);
    this.game.pause();
    this.app.keepTime(this.game);
  }

  private bar(): HTMLElement {
    const { id, puzzle } = this.game;
    return el(
      'header',
      { class: 'play-bar' },
      el(
        'div',
        {},
        iconButton('Back to the menu', backIcon(), () => this.app.goMenu()),
        el(
          'div',
          { class: 'play-id' },
          el('b', { text: displayPuzzleId(id) }),
          el('span', { text: `${'★'.repeat(id.level)}${'☆'.repeat(6 - id.level)} · ${puzzle.size}×${puzzle.size}` }),
        ),
      ),
      el(
        'div',
        {},
        this.clock,
        themeToggle(() => this.app.settings, (theme) => this.app.setTheme(theme)),
        iconButton('Puzzle menu', moreIcon(), () => openPuzzleMenu(this.app, () => this.next(), () => this.restart())),
      ),
    );
  }

  // ----------------------------------------------------------------------- keys

  /**
   * What the kit wants to know of a tool that goes off on a tap, or only when it is held, as the
   * player has set it. What it does to the board it cannot do while the board is hidden or full.
   */
  private holds(tool: Tool, act: () => void): HoldKey {
    return {
      name: tool.name,
      needsHold: () => needsHold(tool, this.app.settings),
      act,
      off: () => this.paused || this.finished,
      // Between two digits a finger is in a hurry, and slides as it lifts.
      quick: tool.group === 'edit' || !tool.hold,
    };
  }

  /** The button of a tool. What is about the puzzle as a whole always works. */
  private key(tool: Tool, act: () => void): HTMLButtonElement {
    const { name, group, drawing } = tool;
    const key = el('button', { class: `key ${group}`, type: 'button', 'aria-label': name, title: name }, drawing());
    if (group === 'session') key.addEventListener('click', act);
    else holdKey(key, this.holds(tool, act));
    return key;
  }

  /** As the settings want it: what is on the board, and the time. */
  wearSettings(): void {
    const { settings } = this.app;
    this.node.classList.toggle('tabled', settings.showTable);
    this.tableKey.classList.toggle('on', settings.showTable);
    this.tableKey.setAttribute('aria-pressed', String(settings.showTable));
    this.paint();
    this.tick();
    this.stayAwake();
  }

  private controls(): HTMLElement {
    const { size } = this.game.puzzle;
    const numbers = el('div', { class: 'keypad' });
    for (let digit = 1; digit <= size; digit++) {
      numbers.append(el('button', { class: 'key digit', type: 'button', 'data-digit': digit, text: String(digit) }));
    }
    const keyOf = (node: Element): HTMLElement | null => node.closest<HTMLElement>('[data-digit]');
    bindTap(
      numbers,
      {
        onTap: (digit) => this.tap(digit),
        onLong: (digit) => this.answer(digit),
        onDouble: (digit) => this.answerTwice(digit),
        quick: true,
        light: true,
      },
      (node) => Number(keyOf(node)?.dataset.digit ?? -1),
    );

    const keys: Record<keyof typeof TOOLS, HTMLButtonElement> = {
      table: this.tableKey,
      marks: this.key(TOOLS.marks, () => this.fillMarks()),
      check: this.key(TOOLS.check, () => this.check()),
      calculator: this.key(TOOLS.calculator, () => this.calculate()),
      hint: this.key(TOOLS.hint, () => this.hint()),
      pause: this.pauseKey,
      undo: this.undoKey,
      redo: this.redoKey,
      clear: this.key(TOOLS.clear, () => this.erase()),
    };
    return el('div', { class: 'controls' }, numbers, el('div', { class: 'tools' }, ...Object.values(keys)));
  }

  // -------------------------------------------------------------------- playing

  private select(cell: number): void {
    if (cell < 0 || this.paused) return;
    this.selected = cell;
    this.paint();
    this.board.focus(cell);
  }

  private paint(): void {
    const { game, finished } = this;
    const { settings } = this.app;
    this.board.paint({
      values: game.values,
      marks: game.marks,
      selected: finished ? -1 : this.selected,
      wrong: game.flagged,
      ...(settings.instantCheck && { clashing: game.clashes(), missed: game.missedCages() }),
      highlights: settings,
    });
    if (settings.showTable) this.table.show(finished ? -1 : this.selected);
    this.undoKey.disabled = finished || !game.canUndo;
    this.redoKey.disabled = finished || !game.canRedo;
  }

  private tap(digit: number): void {
    if (this.paused || this.finished || digit < 1) return;
    this.taps = [...this.taps.slice(-3), { digit, cell: this.selected, at: performance.now() }];
    this.game.tapDigit(this.selected, digit, this.app.settings.allowSingleMark);
    this.changed();
  }

  private answer(digit: number): void {
    if (this.paused || this.finished || digit < 1) return;
    this.game.forceDigit(this.selected, digit, this.app.settings.autoRemoveMarks);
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
    this.board.spotlight([]);
    this.paint();
    if (this.game.solved) return this.win();
    this.app.keep(this.game);
    if (this.game.emptyCells().length === 0) toast('The board is full, but something is not right yet.');
  }

  private check(): void {
    const wrong = this.game.wrongCells();
    this.game.checks++;
    this.game.flagged = new Set(wrong);
    this.paint();
    this.app.keep(this.game);
    const left = this.game.emptyCells().length;
    toast(wrong.length ? `${many(wrong.length, 'wrong digit')} marked.` : `Nothing wrong so far. ${many(left, 'cell')} to go.`);
  }

  /**
   * Which digit comes next, and why. It is only filled in if the player asks for that,
   * because a hint that is followed on the board teaches something.
   */
  private hint(): void {
    const { puzzle, values } = this.game;
    const wrong = this.game.wrongCells().length;
    if (wrong > 0) {
      // A hint is worked out from what is on the board, so that has to be right.
      toast(`${many(wrong, 'entry is', 'entries are')} wrong. Check shows which ${word(wrong, 'one')}.`);
      return;
    }
    const found = findHint(values, geometryOf(puzzle.size), { tools: hintTools(puzzle.size, puzzle.cages) });
    if (!found) return;
    const { title, answer, why, cells } = hintText(puzzle, values, found);
    this.board.spotlight(cells);
    // The cell that was picked before would look like a part of the hint.
    this.select(found.cell);

    const button = (label: string, act: () => void, more = ''): HTMLElement => {
      const node = el('button', { class: `btn ${more}`.trim(), type: 'button' }, label);
      node.addEventListener('click', () => {
        close();
        act();
      });
      return node;
    };
    const fill = (): void => {
      this.game.hints++;
      this.game.forceDigit(found.cell, found.digit, this.app.settings.autoRemoveMarks);
      this.changed();
    };
    const named = cells.slice(0, 12).map((cell) => cellName(puzzle.size, cell)).join(', ');
    const more = cells.length > 12 ? ` and ${cells.length - 12} more` : '';
    const panel = el(
      'div',
      { class: 'panel hint' },
      el('h2', {}, title),
      el('p', { class: 'summary' }, answer),
      el('p', {}, why),
      el('p', { class: 'summary' }, `Highlighted: ${named}${more}`),
      el('div', { class: 'panel-footer two' }, button('Just show me', () => {}), button('Fill it in', fill, 'primary')),
    );
    const close = openOverlay(() => panel, { overlayClass: 'hint-sheet', onClosed: () => letGo() });
    // Not on the cells it is about, whatever the window does while it is open.
    const letGo = keepClear(panel.parentElement!, panel, { board: this.area, buttons: this.keys, spots: this.board.nodesOf(cells), widest: 480 });
  }

  private toggleTable(): void {
    const { settings } = this.app;
    settings.showTable = !settings.showTable;
    this.app.settingsChanged();
    // It makes room for itself, so under the finger there is something else now.
    screenChanged();
  }

  private calculate(): void {
    const { cages } = this.game.puzzle;
    const cage = cages.find(({ cells }) => cells.includes(this.selected)) ?? cages[0];
    // With the table up, the keys begin under it.
    const buttons = this.app.settings.showTable ? this.table.node : this.keys;
    openCalculator(this.sum, cage, { board: this.area, buttons, spots: this.board.nodesOf(cage.cells) });
  }

  private setPaused(on: boolean): void {
    if (this.finished) return;
    this.paused = on;
    this.node.classList.toggle('paused', on);
    this.pauseKey.classList.toggle('on', on);
    this.pauseKey.title = on ? 'Resume' : TOOLS.pause.name;
    this.pauseKey.setAttribute('aria-label', this.pauseKey.title);
    this.pauseKey.replaceChildren(on ? playIcon() : pauseIcon());
    if (on) this.game.pause();
    else this.game.start();
    this.stayAwake();
    this.tick();
  }

  private next(): void {
    const leave = (): void => this.app.playNew(this.game.id);
    const kept = this.game.untouched ? '' : ' You can go on with this one later.';
    if (this.finished) leave();
    else confirmDialog(`Leave this puzzle and start a new one?${kept}`, leave, 'New puzzle');
  }

  private restart(): void {
    const again = (): void => {
      this.game.restart();
      this.table.restart();
      this.finished = false;
      this.board.spotlight([]);
      this.setPaused(false);
      this.app.keep(this.game);
      this.select(0);
    };
    confirmDialog('Clear the board and start this puzzle again?', again, 'Restart');
  }

  private win(): void {
    this.finished = true;
    this.game.pause();
    this.app.finish(this.game);
    this.stayAwake();
    this.paint();
    this.tick();
    this.winBox = setTimeout(() => this.showWin(), WIN_BOX_MS);
  }

  private showWin(): void {
    const { id, time, hints, checks } = this.game;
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
      { class: 'panel won' },
      el('h2', {}, 'Solved'),
      el('p', { class: 'won-time' }, formatTime(time)),
      el('p', {}, `${displayPuzzleId(id)} · ${BELTS[id.level].name}`),
      el('p', { class: 'summary' }, `${many(hints, 'hint')}, ${many(checks, 'check')}`),
      el('div', { class: 'actions' }, button('Main menu', () => this.app.goMenu()), button('New puzzle', () => this.next(), 'primary')),
    );
    // The board is not darkened behind it, and a tap beside the box leaves only the board.
    const close = openOverlay(() => panel, { readFirst: true, overlayClass: 'bottom-sheet', onClosed: () => stop() });
    // They stand on the box. The building is drawn in the middle of the window, so only if the box is there.
    const { left, right } = panel.getBoundingClientRect();
    const stop = fireworks({ above: panel, dojo: Math.abs(left + right - document.documentElement.clientWidth) < 2 });
  }

  private tick(): void {
    this.clock.textContent = this.app.settings.showTimer ? formatTime(this.game.time) : '··:··';
  }

  // --------------------------------------------------------- the page around it

  /** The letters are those of the other DanDoku games. */
  onKey(e: KeyboardEvent): void {
    if (overlaysOpen() > 0 || this.paused || this.finished) return;
    // In lower case, so that Caps Lock changes nothing.
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.ctrlKey || e.metaKey || e.altKey) {
      // Those belong to the browser. Only undo and redo are ours as well.
      if (e.altKey || (key !== 'z' && key !== 'y')) return;
      e.preventDefault();
      this.move(key === 'y' || e.shiftKey ? this.game.redo() : this.game.undo());
      return;
    }
    const { size } = this.game.puzzle;
    const pressed = digitKey(e);
    if (pressed) {
      e.preventDefault();
      // A key that is held down repeats itself, and that is not a second press.
      if (e.repeat || pressed.digit > size) return;
      if (pressed.shift) this.answer(pressed.digit);
      else this.tap(pressed.digit);
      return;
    }
    const step = (down: number, right: number): void => {
      const row = Math.floor(this.selected / size) + down;
      const col = (this.selected % size) + right;
      if (row >= 0 && row < size && col >= 0 && col < size) this.select(row * size + col);
    };
    const letter = (tool: Tool, act: () => void) => (): void => holdLetter(e, this.holds(tool, act));
    const does: Record<string, () => void> = {
      ArrowUp: () => step(-1, 0),
      ArrowDown: () => step(1, 0),
      ArrowLeft: () => step(0, -1),
      ArrowRight: () => step(0, 1),
      Backspace: () => this.erase(),
      Delete: () => this.erase(),
      0: () => this.erase(),
      z: () => this.move(e.shiftKey ? this.game.redo() : this.game.undo()),
      u: () => this.move(e.shiftKey ? this.game.redo() : this.game.undo()),
      y: () => this.move(this.game.redo()),
      m: () => this.fillMarks(),
      t: letter(TOOLS.table, () => this.toggleTable()),
      s: letter(TOOLS.calculator, () => this.calculate()),
      h: letter(TOOLS.hint, () => this.hint()),
      c: letter(TOOLS.check, () => this.check()),
    };
    const act: (() => void) | undefined = does[key];
    if (!act) return;
    e.preventDefault();
    act();
  }

  /** The page is hidden or seen again. Time passes only while it can be seen. */
  seen(visible: boolean): void {
    if (this.paused || this.finished) return;
    if (visible) this.game.start();
    else this.game.pause();
  }

  /** To a phone, a player who only thinks is not there, and it would go dark. */
  private stayAwake(): void {
    keepScreenAwake(this.app.settings.keepAwake && !this.paused && !this.finished);
  }

  /** If the puzzle was played on in another tab, go on from there. */
  takeIn(): void {
    const stored = unfinishedGame(this.game.id);
    if (!stored || this.finished || stored.savedAt === this.game.savedAt) return;
    this.game.goOnFrom(stored);
    this.board.spotlight([]);
    this.paint();
    this.tick();
  }
}
