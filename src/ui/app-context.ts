import type { Level, Size } from '../core/types.ts';
import type { Game } from '../game/state.ts';

/** What the pages can ask of the app around them. */
export interface AppContext {
  /** The board chosen on the main page. */
  size: Size;
  setSize(size: Size): void;
  goMenu(): void;
  /** The next puzzle on a board and belt that has not been solved: from the first one, or after the one given. */
  playNext(from: { size: Size; level: Level; number?: number }): void;
  /** How many on this board and belt have been solved. */
  solved(size: Size, level: Level): number;
  /** Write down how a puzzle stands. */
  keep(game: Game): void;
  /** The moon on the bar. */
  themeButton(): HTMLElement;
}
