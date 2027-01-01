# Calcudoku

A number puzzle for [DanDoku](https://dandoku.com). Every row and every column
holds each digit once, and the digits of each cage make its number with its sign:
12× in two cells of a 6×6 board is 2 and 6, or 3 and 4.

It is being built. What there is so far: the puzzles, a main page to choose them
from, the page to play them on, hints, help, stats, and the way back to a game that was
left unfinished. Still missing are most of the settings and playing offline.
`npm install`, then `npm run dev`.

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

## Help

"How to play" is behind the question mark, on the main page and on the page of a puzzle:
the rules, a puzzle worked through in three pictures, and what the keys and the belts are.

Its words are in [src/ui/help-text.ts](src/ui/help-text.ts). The example is a real puzzle,
and [tests/help.test.ts](tests/help.test.ts) holds the words and the pictures against it.
The keys are listed in [src/ui/tools.ts](src/ui/tools.ts), for the help and for the page of
a puzzle alike.

## Stats

Behind the three bars on the main page: how many puzzles were solved on all boards, and
for each belt on each board how many, the best time and the average. A belt opens to show
its puzzles, and any of them can be played again.

Of two times for a puzzle the better one is kept, with the hints and checks it took. The
hints and checks of every time it was solved are added up as well. All of this stays on the
player's device. The sums are in [src/game/stats.ts](src/game/stats.ts).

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

Once the game is out, nothing in `src/core` may change which puzzle a number makes:
people will have solved them and passed their numbers on. One of the tests watches that.

MIT licensed.
