import type { PuzzleId, Size } from '../core/types.ts';
import type { Game } from '../game/state.ts';
import type { HoldSettings, Pool, Settings } from '../game/storage.ts';
import type { Theme } from '../kit/theme.ts';

/** What the pages can ask of the app around them. */
export interface AppContext {
  readonly settings: Settings;
  /** The board that is chosen on the main page. */
  setSize(size: Size): void;
  setTheme(theme: Theme): void;
  /** How many puzzles each belt has. */
  setPoolSize(count: number): void;
  /** Whether the screen stays on while a puzzle is open. */
  setKeepAwake(on: boolean): void;
  /** Whether a tool has to be held. */
  setHold(tool: keyof HoldSettings, on: boolean): void;
  goMenu(): void;
  /** The stats. From a puzzle, Back leads to that puzzle again. */
  goStats(): void;
  readonly fromPuzzle: boolean;
  /** To the page before this one. */
  goBack(): void;
  openHelp(): void;
  openSettings(): void;
  /** A new puzzle of this belt on this board, whichever number comes up. */
  playNew(pool: Pool): void;
  /** One puzzle. If it was begun before, it goes on from there. */
  play(id: PuzzleId): void;
  /** The puzzle that was solved last, for as long as no other one has been opened. */
  readonly finishedBoard: PuzzleId | null;
  /** Its board again, to be looked at. */
  showFinished(): void;
  /** Something has changed in a puzzle: write down how it stands. */
  keep(game: Game): void;
  /** Only time has passed. A game that was played on in another tab is left as it is there. */
  keepTime(game: Game): void;
  /** It is solved. */
  finish(game: Game): void;
  /** What is stored has come from a backup. */
  beginAgain(): void;
}
