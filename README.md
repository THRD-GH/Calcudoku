# Calcudoku

A number puzzle for [DanDoku](https://dandoku.com). Every row and every column
holds each digit once, and the digits of each cage make its number with its sign:
12× in two cells of a 6×6 board is 2 and 6, or 3 and 4.

Play it at [dandoku.com/calcudoku](https://dandoku.com/calcudoku/). To work on it:
`npm install`, then `npm run dev`.

What the DanDoku games have in common comes from
[dandoku-kit](https://github.com/THRD-GH/dandoku-kit). The files in `src/kit` and `tools/kit`
are copies of one release of it, and are not changed here.

## The boards

- 4×4, 5×5, 6×6 and 7×7, with the digits from 1 to the size of the board.
- Cages of two, three or four cells. No cage of one cell.
- Subtraction and division only in cages of two, in either order.
- A digit may come twice in a cage that turns a corner.
- All four signs on every board.

## The belts

A belt is the hardest kind of deduction a board cannot do without, and it is the
same on every size. No board needs a guess.

| Belt | Hardest deduction |
|---|---|
| White | Only one set of digits fits a cage, or a digit has only one place left in a row or column. |
| Yellow | A cage has several possible sets. |
| Green | A whole row or column is added or multiplied up. |
| Blue | A cage rules digits out of the rest of its row or column. |
| Brown | A pair or a triple in a row or column. |
| Black | Two rows or two columns have to be worked together. |

This list is [src/core/ladder.ts](src/core/ladder.ts). The solver rates a board by it,
and a hint takes its steps from the same place, so no hint asks for more than the belt
of its puzzle.

The number of deductions belongs to a belt as well. It grows from belt to belt and
from size to size: `STEPS` in [src/core/generator.ts](src/core/generator.ts).

## Hints

A hint names the digit that comes next and the first thing to see on the way to it. It
goes by the digits on the board, not by the pencil marks, and it is counted only if the
player has it filled in. If a digit on the board is wrong, that is said first.

Its words are in [src/ui/hint-text.ts](src/ui/hint-text.ts).
[tests/hint-text.test.ts](tests/hint-text.test.ts) reads every sentence again and holds
it against the solution, because the right digit for a wrong reason would be worse than
no hint.

## Table and calculator

The table lists the sets of digits that still fit the cage of the picked cell, with what is
on the board and with the player's own marks. A tap pencils a set in, and a hold crosses it
off. It has a place of its own, so it never lies on the board. Which sets those are is worked
out in [src/core/open-sets.ts](src/core/open-sets.ts), and
[tests/table.test.ts](tests/table.test.ts) holds them against trying every digit in every cell.

The calculator opens over the keys, for checking a sum that was worked out in the head. The
number of the cage stands beside the result, and gets a tick when the sum makes it with the
sign of the cage. What it holds is in [src/game/calculator.ts](src/game/calculator.ts), and
knows nothing of the page.

## Help

"How to play" is behind the question mark on the main page, and in the menu of a puzzle:
the rules, a puzzle worked through in three pictures, and what the keys and the belts are.

Its words are in [src/ui/help-text.ts](src/ui/help-text.ts). The example is a real puzzle,
and [tests/help.test.ts](tests/help.test.ts) holds the words and the pictures against it.
The keys are listed in [src/ui/tools.ts](src/ui/tools.ts), for the help and for the page of
a puzzle alike.

## Stats

Behind the three bars on the main page, and in the menu of a puzzle: how many puzzles were
solved on all boards, and for each belt on each board how many, the best time and the
average. A belt opens to show its puzzles, and any of them can be played again.

Of two times for a puzzle the better one is kept, with the hints and checks it took. The
hints and checks of every time it was solved are added up as well. All of this stays on the
player's device. The sums are in [src/game/stats.ts](src/game/stats.ts).

## On the player's device

Once it has been opened, the game needs no connection. The build writes `sw.js`, and that
keeps all its files on the device. When there is a new version a notice offers to load it,
and "Check for updates" in Settings asks for it at once.

Settings, times and unfinished games are in the browser's storage, under `kc:v1:`. "Your
data" in Settings saves all of it as a file and reads such a file again. A damaged game in
there is left out, and the rest is taken. A photo that the player has put behind the game is
in the storage as well, but not in the file.

A puzzle can be open in two tabs. A game knows when its stored copy was written, and if
there is a later one, it goes on from that and does not write over it. All of this is in
[src/game/storage.ts](src/game/storage.ts).

## How a puzzle is made

There is no list of puzzles. The number makes the puzzle, on the player's own device,
and the same number makes the same puzzle everywhere. So a belt has as many as the
player wants: 500 on each board to begin with, and up to 5,000 in Settings.

From the number come random digits, cages and signs, one board after the other, and
[src/core/solver.ts](src/core/solver.ts) works through each of them the way a person
does, always with the easiest deduction there is. If that solves the board, it has
exactly one solution, and the hardest deduction gives the belt. The first board that
fits its belt is the puzzle. For a white belt that takes a few tries and a few
milliseconds, for a brown or black one hundreds of tries, sometimes thousands, and a good
part of a second. It is done in a worker, and the next puzzle is made while the one before
it is played.

A belt on 4×4 ends at 576 puzzles. That is how many ways there are to fill a 4×4 board with
digits, and it is as far as it is certain that no puzzle comes twice, turned and mirrored
ones included: for each way to cut the board into cages, every number of a belt takes
different digits.

| Command | What it does |
|---|---|
| `npm test` | The tests. They count solutions with a second solver that shares no code with the first. |
| `npm run verify` | Makes the first 100 puzzles of each belt on each board and checks them: one solution, the right belt, and none of them twice, not even turned or mirrored. `npm run verify 500` takes a few minutes. |
| `npm run icons` | Draws the app icons again, after a change to [tools/make-icons.ts](tools/make-icons.ts). |

After every push GitHub runs the tests, builds the game and plays it in Chrome, with the
script that all DanDoku games share. dandoku.com takes only what has passed.

Nothing in `src/core` may change which puzzle a number makes. People have solved them, have
them half done, and pass their numbers on. One of the tests watches that.

MIT licensed.
