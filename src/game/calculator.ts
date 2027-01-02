/**
 * What a calculator holds: the sum as it was typed, and what it comes to. It knows nothing of
 * the page, and of the game only what a cage is asked to make.
 */

export const OPERATORS = ['+', '−', '×', '÷'] as const;

export type Operator = (typeof OPERATORS)[number];

/** Two whole rows of a 7×7 board multiply up to a number of eight digits. */
const MOST_DIGITS = 8;
/** More than the cells of two such rows. */
const MOST_NUMBERS = 20;
/** From here on a number is only noise. */
const TOO_LARGE = 1e12;

const isOperator = (part: string | undefined): part is Operator => OPERATORS.includes(part as Operator);

export class Calculator {
  /** Numbers and signs in turn, beginning with a number. */
  parts: string[] = [];
  /** After "=". A digit then begins a new sum, and a sign goes on from the result. */
  done = false;

  digit(digit: number): void {
    if (this.done) this.clear();
    const last = this.parts.at(-1);
    if (last === undefined || isOperator(last)) {
      if (this.parts.length < 2 * MOST_NUMBERS) this.parts.push(String(digit));
    } else if (last.length < MOST_DIGITS) this.parts.splice(-1, 1, last === '0' ? String(digit) : last + digit);
  }

  sign(sign: Operator): void {
    if (this.done) {
      const { value } = this;
      this.clear();
      if (value !== null) this.parts.push(String(value));
    }
    if (isOperator(this.parts.at(-1))) this.parts.pop();
    if (this.parts.length > 0) this.parts.push(sign);
  }

  /** Takes back the last thing that was typed. */
  back(): void {
    if (this.done) {
      this.done = false;
      return;
    }
    const last = this.parts.pop();
    // A result that the sum went on from was not typed, so it goes as a whole.
    if (last && /^\d{2,8}$/.test(last)) this.parts.push(last.slice(0, -1));
  }

  clear(): void {
    this.parts = [];
    this.done = false;
  }

  equals(): void {
    if (isOperator(this.parts.at(-1))) this.parts.pop();
    this.done = this.parts.length > 0;
  }

  /** It is put away. The sum can still be seen later, and the next digit begins a new one. */
  putAway(): void {
    this.equals();
    if (this.parts.length === 1) this.clear();
  }

  /**
   * What it comes to so far, with × and ÷ before + and −. A sign at the end waits for its
   * number. Null if there is nothing, or no such number.
   */
  get value(): number | null {
    let sum = 0;
    let term = this.parts.length > 0 ? Number(this.parts[0]) : NaN;
    for (let i = 2; i < this.parts.length; i += 2) {
      const number = Number(this.parts[i]);
      const sign = this.parts[i - 1];
      if (sign === '×') term *= number;
      else if (sign === '÷') term /= number;
      else {
        sum += term;
        term = sign === '+' ? number : -number;
      }
    }
    const value = sum + term;
    return Math.abs(value) < TOO_LARGE ? value : null;
  }

  /** Whether it makes the number of a cage, with the sign of the cage and no other. */
  makes({ sign, target }: { sign: Operator; target: number }): boolean {
    const { parts, value } = this;
    const whole = parts.length > 2 && parts.length % 2 === 1;
    return whole && parts.every((part, i) => i % 2 === 0 || part === sign) && value !== null && Math.abs(value - target) < 1e-9;
  }
}
