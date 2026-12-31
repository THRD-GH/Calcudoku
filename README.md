# Calcudoku

A number puzzle for [DanDoku](https://dandoku.com). Every row and every column
holds each digit once, and the digits of each cage make its number with its sign:
12× in two cells of a 6×6 board is 2 and 6, or 3 and 4.

It is being built. What there is so far: the puzzles, a main page to choose them
from, and the page to play them on. Hints are worked out, but the page does not
show them yet. Still missing are help, stats, settings and playing offline.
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

## How a puzzle is made

A number stands for the same puzzle on every device. The generator turns a seed
into digits, cages and signs, and [src/core/solver.ts](src/core/solver.ts) works
through the board the way a person does, always with the easiest deduction there
is. If that solves the board, it has exactly one solution, and the hardest
deduction gives the belt. Most seeds are no good, and for the rare belts it takes
thousands of them. So the search is done once, by `npm run fill`, and the game only
keeps which try it was, in `src/core/tries.ts`. Making a puzzle from that takes a
few milliseconds.

| Command | What it does |
|---|---|
| `npm test` | The tests. They count solutions with a second solver that shares no code with the first. |
| `npm run verify` | The same check for every puzzle there is, and what each belt is like. |
| `npm run fill 500` | Finds the puzzles again, 500 for each belt on each board. It takes about ten minutes. |

Once the game is out, `src/core/maker.ts`, `generator.ts`, `ladder.ts` and `solver.ts`
may no longer change what comes out of them: people will have saved those puzzles.

MIT licensed.
