import type { PuzzleId, Size } from '../core/types.ts';
import type { Game } from '../game/state.ts';
import type { Pool, Settings } from '../game/storage.ts';
import type { Theme } from '../kit/theme.ts';

/** What the pages can ask of the app around them. */
export interface AppContext {
  readonly settings: Settings;
  /** The board that is chosen on the main page. */
  setSize(size: Size): void;
  setTheme(theme: Theme): void;
  /** How many puzzles each belt has. */
  setPoolSize(count: number): void;
  goMenu(): void;
  goStats(): void;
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
  /** Write down how a puzzle stands. */
  keep(game: Game): void;
  /** It is solved. */
  finish(game: Game): void;
}
